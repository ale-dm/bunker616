/* eslint-env node */
/* eslint-disable no-bitwise */
// Generador PNG mínimo (sin dependencias) para las páginas inventadas del
// cómic de prueba. Pinta un fondo de color y el número de página.

const zlib = require('zlib');

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuffer = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crcBuffer = Buffer.alloc(4);
  crcBuffer.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crcBuffer]);
}

const DIGITS = {
  0: ['111', '101', '101', '101', '111'],
  1: ['010', '110', '010', '010', '111'],
  2: ['111', '001', '111', '100', '111'],
  3: ['111', '001', '111', '001', '111'],
  4: ['101', '101', '111', '001', '001'],
  5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'],
  7: ['111', '001', '010', '010', '010'],
  8: ['111', '101', '111', '101', '111'],
  9: ['111', '101', '111', '001', '111'],
};

const PALETA = [
  [28, 55, 120],
  [126, 42, 78],
  [24, 102, 88],
  [122, 82, 28],
  [82, 44, 132],
  [20, 88, 124],
  [122, 48, 42],
  [48, 92, 52],
];

function colorDeFondo(semilla, numero) {
  const palette = PALETA[(Math.abs(Number(semilla) || 0) + numero) % PALETA.length];
  return palette;
}

function pintarRectangulo(bitmap, ancho, alto, x, y, w, h, color) {
  const x0 = Math.max(0, Math.min(ancho, Math.floor(x)));
  const y0 = Math.max(0, Math.min(alto, Math.floor(y)));
  const x1 = Math.max(0, Math.min(ancho, Math.floor(x + w)));
  const y1 = Math.max(0, Math.min(alto, Math.floor(y + h)));
  for (let py = y0; py < y1; py += 1) {
    for (let px = x0; px < x1; px += 1) {
      const offset = py * (1 + ancho * 3) + 1 + px * 3;
      bitmap[offset] = color[0];
      bitmap[offset + 1] = color[1];
      bitmap[offset + 2] = color[2];
    }
  }
}

function pintarNumero(bitmap, ancho, alto, texto) {
  const digitos = String(texto).split('');
  const escala = Math.max(4, Math.round(Math.min(ancho, alto) / 18));
  const anchoGlifo = 3 * escala;
  const altoGlifo = 5 * escala;
  const hueco = escala;
  const anchoTotal = digitos.length * anchoGlifo + (digitos.length - 1) * hueco;
  let x = Math.round((ancho - anchoTotal) / 2);
  const y = Math.round((alto - altoGlifo) / 2);
  const blanco = [255, 255, 255];
  for (const digito of digitos) {
    const glifo = DIGITS[digito];
    if (!glifo) {
      x += anchoGlifo + hueco;
      continue;
    }
    glifo.forEach((fila, fy) => {
      for (let fx = 0; fx < 3; fx += 1) {
        if (fila[fx] === '1') {
          pintarRectangulo(bitmap, ancho, alto, x + fx * escala, y + fy * escala, escala, escala, blanco);
        }
      }
    });
    x += anchoGlifo + hueco;
  }
}

function crearPng({ ancho = 360, alto = 540, semilla = 0, numero = 1 } = {}) {
  if (!Number.isInteger(ancho) || ancho <= 0 || !Number.isInteger(alto) || alto <= 0) {
    throw new Error('El tamaño de la imagen debe ser positivo');
  }
  const fondo = colorDeFondo(semilla, numero);
  const bitmap = Buffer.alloc((1 + ancho * 3) * alto);
  for (let y = 0; y < alto; y += 1) {
    const rowStart = y * (1 + ancho * 3);
    bitmap[rowStart] = 0;
    for (let x = 0; x < ancho; x += 1) {
      const offset = rowStart + 1 + x * 3;
      const sombra = Math.round((y / alto) * 32);
      bitmap[offset] = Math.max(0, fondo[0] - sombra);
      bitmap[offset + 1] = Math.max(0, fondo[1] - sombra);
      bitmap[offset + 2] = Math.max(0, fondo[2] - sombra);
    }
  }
  pintarNumero(bitmap, ancho, alto, numero);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(ancho, 0);
  ihdr.writeUInt32BE(alto, 4);
  ihdr[8] = 8; // bits por canal
  ihdr[9] = 2; // RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(bitmap, { level: 9 });
  return Buffer.concat([
    SIGNATURE,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

module.exports = { crearPng, crc32, colorDeFondo };
