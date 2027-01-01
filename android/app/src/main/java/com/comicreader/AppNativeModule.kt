package com.comicreader

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.pm.ActivityInfo
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.Build
import android.view.WindowManager
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.facebook.imagepipeline.core.ImagePipelineFactory
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.util.concurrent.Executors

/**
 * Pequeño módulo nativo para lo que React Native no cubre: orientación de la
 * ventana, captura de las teclas de volumen y notificaciones locales.
 */
class AppNativeModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = NAME

  /** true = solo horizontal (en cualquiera de los dos sentidos); false = orientación libre. */
  @ReactMethod
  fun setOrientationLock(landscapeOnly: Boolean) {
    val activity = reactContext.currentActivity ?: return
    activity.runOnUiThread {
      activity.requestedOrientation =
          if (landscapeOnly) ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
          else ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
    }
  }

  /** Mientras está activo, MainActivity consume las teclas de volumen y las envía a JS. */
  @ReactMethod
  fun setVolumeKeysEnabled(enabled: Boolean) {
    volumeKeysEnabled = enabled
  }

  /** Evita que la pantalla se apague mientras se lee. */
  @ReactMethod
  fun setKeepScreenOn(enabled: Boolean) {
    val activity = reactContext.currentActivity ?: return
    activity.runOnUiThread {
      if (enabled) {
        activity.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      } else {
        activity.window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
      }
    }
  }

  /** Oculta las barras del sistema para que el lector ocupe toda la pantalla. */
  @ReactMethod
  fun setImmersive(enabled: Boolean) {
    val activity = reactContext.currentActivity ?: return
    activity.runOnUiThread {
      val controller = WindowCompat.getInsetsController(activity.window, activity.window.decorView)
      if (enabled) {
        controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.hide(WindowInsetsCompat.Type.systemBars())
      } else {
        controller.show(WindowInsetsCompat.Type.systemBars())
      }
    }
  }

  @ReactMethod
  fun showNotification(id: Int, title: String, body: String) {
    val manager = reactContext.getSystemService(NotificationManager::class.java) ?: return
    val launch = reactContext.packageManager.getLaunchIntentForPackage(reactContext.packageName)

    val builder =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          manager.createNotificationChannel(
              NotificationChannel(CHANNEL_ID, "Nuevos números", NotificationManager.IMPORTANCE_DEFAULT),
          )
          Notification.Builder(reactContext, CHANNEL_ID)
        } else {
          Notification.Builder(reactContext)
        }

    builder
        .setSmallIcon(reactContext.applicationInfo.icon)
        .setContentTitle(title)
        .setContentText(body)
        .setAutoCancel(true)

    if (launch != null) {
      builder.setContentIntent(
          PendingIntent.getActivity(
              reactContext,
              id,
              launch,
              PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
          ),
      )
    }
    manager.notify(id, builder.build())
  }

  /**
   * true si hay conexión por una red no medida (wifi, ethernet…). Requiere
   * ACCESS_NETWORK_STATE, que es un permiso normal. Ante cualquier error o si
   * no hay red, resuelve false: nunca debe dejar descargar por datos móviles.
   */
  @ReactMethod
  fun isUnmeteredNetwork(promise: Promise) {
    try {
      val manager = reactContext.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
      val network = manager?.activeNetwork
      val capabilities = if (network != null) manager.getNetworkCapabilities(network) else null
      val unmetered =
          capabilities != null &&
              capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) &&
              capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED)
      promise.resolve(unmetered)
    } catch (error: Exception) {
      promise.reject("network_check_failed", error)
    }
  }

  /**
   * Devuelve el color medio (#RRGGBB) de los bordes de una página (URL con
   * Authorization o fichero local), o cadena vacía si no se puede leer. El
   * bitmap se reduce con inSampleSize y todo corre fuera del hilo de UI.
   */
  @ReactMethod
  fun getPageEdgeColor(source: String, authorization: String, promise: Promise) {
    imageExecutor.execute {
      try {
        val bitmap = PageBitmap.loadReduced(source, authorization, 48, reactContext)
        if (bitmap == null) {
          promise.resolve("")
          return@execute
        }
        try {
          promise.resolve(PageBitmap.edgeColor(bitmap) ?: "")
        } finally {
          bitmap.recycle()
        }
      } catch (error: Exception) {
        promise.reject("edge_color_failed", "No se pudo analizar la imagen")
      }
    }
  }

  /**
   * Devuelve el rectángulo de contenido de una página en fracciones (0 a 1)
   * como { left, top, right, bottom }, o null si no se puede leer o no hay
   * márgenes uniformes que recortar. El bitmap se reduce y todo corre fuera
   * del hilo de UI; nunca registra la dirección ni la cabecera.
   */
  @ReactMethod
  fun getPageMargins(source: String, authorization: String, promise: Promise) {
    imageExecutor.execute {
      try {
        val bitmap =
            PageBitmap.loadReduced(
                source,
                authorization,
                PageBitmap.MARGIN_ANALYSIS_SIDE,
                reactContext,
            )
        if (bitmap == null) {
          promise.resolve(null)
          return@execute
        }
        try {
          val rect = PageBitmap.contentRect(bitmap)
          if (rect == null) {
            promise.resolve(null)
          } else {
            val map =
                Arguments.createMap().apply {
                  putDouble("left", rect.left)
                  putDouble("top", rect.top)
                  putDouble("right", rect.right)
                  putDouble("bottom", rect.bottom)
                }
            promise.resolve(map)
          }
        } finally {
          bitmap.recycle()
        }
      } catch (error: Exception) {
        promise.reject("margins_failed", "No se pudo analizar la imagen")
      }
    }
  }

  /**
   * Tamaño en bytes de la caché de disco de imágenes de Fresco, la que usa el
   * componente Image. Es la misma cifra que borra clearImageCache. Si Fresco
   * aún no está inicializado la caché está vacía; nunca devuelve una cifra
   * inventada.
   */
  @ReactMethod
  fun getImageCacheBytes(promise: Promise) {
    cacheExecutor.execute {
      try {
        val factory = ImagePipelineFactory.getInstanceOrNull()
        val bytes = factory?.getMainFileCache()?.getSize() ?: 0L
        promise.resolve(bytes.toDouble())
      } catch (error: Exception) {
        promise.reject("image_cache_size_failed", "No se pudo calcular la caché de imágenes")
      }
    }
  }

  /**
   * Borra la caché de disco y memoria de imágenes de Fresco y resuelve con los
   * bytes que quedan en disco. Las descargas, las portadas elegidas y el resto
   * de ficheros de la app no se tocan.
   */
  @ReactMethod
  fun clearImageCache(promise: Promise) {
    cacheExecutor.execute {
      try {
        val factory = ImagePipelineFactory.getInstanceOrNull()
        if (factory == null) {
          promise.resolve(0.0)
          return@execute
        }
        val cache = factory.getMainFileCache()
        // clearAll() borra de disco en este mismo hilo; clearCaches() de
        // ImagePipeline programa el borrado en otro hilo y getSize() aún
        // devolvería la cifra anterior.
        cache.clearAll()
        factory.getImagePipeline().clearMemoryCaches()
        promise.resolve(cache.getSize().toDouble())
      } catch (error: Exception) {
        promise.reject("image_cache_clear_failed", "No se pudo borrar la caché de imágenes")
      }
    }
  }

  companion object {
    const val NAME = "AppNative"
    private const val CHANNEL_ID = "new-issues"

    @Volatile
    var volumeKeysEnabled = false
  }

  private val imageExecutor = Executors.newFixedThreadPool(2)
  // Las operaciones de la caché de imágenes van en un solo hilo para que
  // medir y borrar no se pisen.
  private val cacheExecutor = Executors.newSingleThreadExecutor()
}
