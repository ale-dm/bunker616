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
import kotlin.math.abs

/**
 * Carga reducida de páginas y análisis de sus bordes. Se usa en segundo plano
 * (nunca en el hilo de UI) y la deja separada para que #96 pueda reutilizar la
 * carga/reducción del bitmap al analizar los márgenes de la página.
 */
internal object PageBitmap {
  /** Lado mayor al que se reduce la imagen para analizar sus márgenes. */
  const val MARGIN_ANALYSIS_SIDE = 300

  private const val TIMEOUT_MS = 8_000
  private const val MAX_DOWNLOAD_BYTES = 8 * 1024 * 1024
  private const val MARGIN_COLOR_TOLERANCE = 40
  private const val MARGIN_EDGE_RATIO = 0.9
  private const val MARGIN_NOISE_RATIO = 0.015
  private const val MAX_MARGIN_FRACTION = 0.25
  private const val MIN_CONTENT_FRACTION = 0.5
  private const val MIN_TRIM_FRACTION = 0.004
  private const val CONTENT_PADDING_PX = 1

  /**
   * Carga la imagen de un fichero local, content:// o http(s):// reduciéndola
   * con inSampleSize para que el lado mayor no supere maxSide. Devuelve null si
   * no se puede leer o decodificar.
   */
  fun loadReduced(
      source: String,
      headerName: String,
      headerValue: String,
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
              trimmed.startsWith("https://", ignoreCase = true) ->
              download(trimmed, headerName, headerValue)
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

  data class ContentRect(
      val left: Double,
      val top: Double,
      val right: Double,
      val bottom: Double,
  )

  /**
   * Rectángulo de contenido de una página en fracciones (0 a 1). Quita solo
   * bordes lisos y uniformes del mismo color (blanco o negro, con algo de
   * ruido de escaneo); si el margen no es uniforme, la página está casi en
   * blanco o negra o el recorte sería excesivo devuelve null para dejar la
   * página entera.
   */
  fun contentRect(bitmap: Bitmap): ContentRect? {
    val width = bitmap.width
    val height = bitmap.height
    if (width < 8 || height < 8) {
      return null
    }
    val pixels = IntArray(width * height)
    bitmap.getPixels(pixels, 0, width, 0, 0, width, height)

    // Color de fondo: mediana por canal de los píxeles opacos del perímetro.
    val histR = IntArray(256)
    val histG = IntArray(256)
    val histB = IntArray(256)
    var perimeterCount = 0
    fun addBorderPixel(x: Int, y: Int) {
      val pixel = pixels[y * width + x]
      if (((pixel ushr 24) and 0xFF) < 128) {
        return
      }
      histR[(pixel shr 16) and 0xFF]++
      histG[(pixel shr 8) and 0xFF]++
      histB[pixel and 0xFF]++
      perimeterCount++
    }
    for (x in 0 until width) {
      addBorderPixel(x, 0)
      addBorderPixel(x, height - 1)
    }
    for (y in 1 until height - 1) {
      addBorderPixel(0, y)
      addBorderPixel(width - 1, y)
    }
    if (perimeterCount == 0) {
      return null
    }
    val bgR = median(histR, perimeterCount)
    val bgG = median(histG, perimeterCount)
    val bgB = median(histB, perimeterCount)
    fun isBackground(pixel: Int): Boolean {
      if (((pixel ushr 24) and 0xFF) < 128) {
        return false
      }
      val r = (pixel shr 16) and 0xFF
      val g = (pixel shr 8) and 0xFF
      val b = pixel and 0xFF
      return abs(r - bgR) <= MARGIN_COLOR_TOLERANCE &&
          abs(g - bgG) <= MARGIN_COLOR_TOLERANCE &&
          abs(b - bgB) <= MARGIN_COLOR_TOLERANCE
    }

    // Los cuatro bordes tienen que ser del mismo color de margen.
    var topMatches = 0
    var bottomMatches = 0
    for (x in 0 until width) {
      if (isBackground(pixels[x])) {
        topMatches++
      }
      if (isBackground(pixels[(height - 1) * width + x])) {
        bottomMatches++
      }
    }
    var leftMatches = 0
    var rightMatches = 0
    for (y in 0 until height) {
      if (isBackground(pixels[y * width])) {
        leftMatches++
      }
      if (isBackground(pixels[y * width + width - 1])) {
        rightMatches++
      }
    }
    val minEdgeMatches = MARGIN_EDGE_RATIO
    if (topMatches.toDouble() / width < minEdgeMatches ||
        bottomMatches.toDouble() / width < minEdgeMatches ||
        leftMatches.toDouble() / height < minEdgeMatches ||
        rightMatches.toDouble() / height < minEdgeMatches) {
      return null
    }

    val maxRowNoise = (width * MARGIN_NOISE_RATIO).toInt()
    val maxColNoise = (height * MARGIN_NOISE_RATIO).toInt()
    val rowNonBackground = IntArray(height)
    val colNonBackground = IntArray(width)
    for (y in 0 until height) {
      val rowOffset = y * width
      for (x in 0 until width) {
        if (!isBackground(pixels[rowOffset + x])) {
          rowNonBackground[y]++
          colNonBackground[x]++
        }
      }
    }

    var top = -1
    for (y in 0 until height) {
      if (rowNonBackground[y] > maxRowNoise) {
        top = y
        break
      }
    }
    if (top < 0) {
      return null
    }
    var bottom = -1
    for (y in height - 1 downTo 0) {
      if (rowNonBackground[y] > maxRowNoise) {
        bottom = y
        break
      }
    }
    var left = -1
    for (x in 0 until width) {
      if (colNonBackground[x] > maxColNoise) {
        left = x
        break
      }
    }
    var right = -1
    for (x in width - 1 downTo 0) {
      if (colNonBackground[x] > maxColNoise) {
        right = x
        break
      }
    }
    if (top < 0 || bottom < top || left < 0 || right < left) {
      return null
    }

    // Un píxel de holgura evita cortar el borde suavizado del contenido.
    val leftFraction = maxOf(0.0, (left - CONTENT_PADDING_PX).toDouble() / width)
    val topFraction = maxOf(0.0, (top - CONTENT_PADDING_PX).toDouble() / height)
    val rightFraction = minOf(1.0, (right + 1 + CONTENT_PADDING_PX).toDouble() / width)
    val bottomFraction = minOf(1.0, (bottom + 1 + CONTENT_PADDING_PX).toDouble() / height)
    val margin = maxOf(
        leftFraction,
        1.0 - rightFraction,
        topFraction,
        1.0 - bottomFraction,
    )
    if (margin > MAX_MARGIN_FRACTION || margin < MIN_TRIM_FRACTION) {
      return null
    }
    if (rightFraction - leftFraction < MIN_CONTENT_FRACTION ||
        bottomFraction - topFraction < MIN_CONTENT_FRACTION) {
      return null
    }
    return ContentRect(leftFraction, topFraction, rightFraction, bottomFraction)
  }

  private fun median(histogram: IntArray, total: Int): Int {
    val target = (total + 1) / 2
    var seen = 0
    for (value in 0..255) {
      seen += histogram[value]
      if (seen >= target) {
        return value
      }
    }
    return 0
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

  private fun download(source: String, headerName: String, headerValue: String): ByteArray {
    val connection = URL(source).openConnection() as HttpURLConnection
    try {
      connection.connectTimeout = TIMEOUT_MS
      connection.readTimeout = TIMEOUT_MS
      connection.requestMethod = "GET"
      if (headerName.isNotEmpty() && headerValue.isNotEmpty()) {
        connection.setRequestProperty(headerName, headerValue)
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
