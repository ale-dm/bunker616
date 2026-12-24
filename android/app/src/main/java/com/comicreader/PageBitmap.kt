package com.comicreader

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.Locale

/**
 * Carga reducida de páginas y análisis de sus bordes. Se usa en segundo plano
 * (nunca en el hilo de UI) y la deja separada para que #96 pueda reutilizar la
 * carga/reducción del bitmap al analizar los márgenes de la página.
 */
internal object PageBitmap {
  private const val TIMEOUT_MS = 8_000
  private const val MAX_DOWNLOAD_BYTES = 8 * 1024 * 1024

  /**
   * Carga la imagen de un fichero local, content:// o http(s):// reduciéndola
   * con inSampleSize para que el lado mayor no supere maxSide. Devuelve null si
   * no se puede leer o decodificar.
   */
  fun loadReduced(
      source: String,
      authorization: String,
      maxSide: Int,
      context: Context?,
  ): Bitmap? {
    val trimmed = source.trim()
    if (trimmed.isEmpty()) {
      return null
    }

    val bytes =
        when {
          trimmed.startsWith("http://", ignoreCase = true) ||
              trimmed.startsWith("https://", ignoreCase = true) -> download(trimmed, authorization)
          trimmed.startsWith("content://") -> {
            val resolver = context?.contentResolver ?: return null
            resolver.openInputStream(Uri.parse(trimmed))?.use { input -> readLimited(input) }
                ?: return null
          }
          else -> null
        }

    if (bytes != null) {
      val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
      BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
      if (bounds.outWidth <= 0 || bounds.outHeight <= 0) {
        return null
      }
      val options =
          BitmapFactory.Options().apply {
            inSampleSize = sampleSize(bounds.outWidth, bounds.outHeight, maxSide)
          }
      return BitmapFactory.decodeByteArray(bytes, 0, bytes.size, options)
    }

    val path =
        if (trimmed.startsWith("file://")) {
          Uri.parse(trimmed).path ?: trimmed.removePrefix("file://")
        } else {
          trimmed
        }
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(path, bounds)
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) {
      return null
    }
    val options =
        BitmapFactory.Options().apply {
          inSampleSize = sampleSize(bounds.outWidth, bounds.outHeight, maxSide)
        }
    return BitmapFactory.decodeFile(path, options)
  }

  /** Color medio (#RRGGBB) de los bordes del bitmap, o null si no hay píxeles opacos. */
  fun edgeColor(bitmap: Bitmap): String? {
    val width = bitmap.width
    val height = bitmap.height
    if (width <= 0 || height <= 0) {
      return null
    }
    val pixels = IntArray(width * height)
    bitmap.getPixels(pixels, 0, width, 0, 0, width, height)
    val band = maxOf(1, minOf(width, height) / 16)
    var red = 0L
    var green = 0L
    var blue = 0L
    var count = 0L
    for (y in 0 until height) {
      for (x in 0 until width) {
        if (x >= band && x < width - band && y >= band && y < height - band) {
          continue
        }
        val pixel = pixels[y * width + x]
        val alpha = (pixel ushr 24) and 0xFF
        if (alpha < 128) {
          continue
        }
        red += (pixel shr 16) and 0xFF
        green += (pixel shr 8) and 0xFF
        blue += pixel and 0xFF
        count += 1
      }
    }
    if (count == 0L) {
      return null
    }
    val r = (red / count).toInt()
    val g = (green / count).toInt()
    val b = (blue / count).toInt()
    return String.format(Locale.US, "#%02X%02X%02X", r, g, b)
  }

  private fun sampleSize(width: Int, height: Int, maxSide: Int): Int {
    val target = if (maxSide > 0) maxSide else 1
    val longest = maxOf(width, height)
    var sample = 1
    while (longest / sample > target) {
      sample *= 2
    }
    return sample
  }

  private fun download(source: String, authorization: String): ByteArray {
    val connection = URL(source).openConnection() as HttpURLConnection
    try {
      connection.connectTimeout = TIMEOUT_MS
      connection.readTimeout = TIMEOUT_MS
      connection.requestMethod = "GET"
      if (authorization.isNotEmpty()) {
        connection.setRequestProperty("Authorization", authorization)
      }
      val code = connection.responseCode
      if (code !in 200..299) {
        throw IllegalStateException("http")
      }
      val input = connection.inputStream
      return input.use { readLimited(it) }
    } finally {
      connection.disconnect()
    }
  }

  private fun readLimited(input: InputStream): ByteArray {
    val output = ByteArrayOutputStream()
    val buffer = ByteArray(16 * 1024)
    var total = 0
    while (true) {
      val read = input.read(buffer)
      if (read < 0) {
        break
      }
      total += read
      if (total > MAX_DOWNLOAD_BYTES) {
        throw IllegalStateException("too large")
      }
      output.write(buffer, 0, read)
    }
    return output.toByteArray()
  }
}
