#!/usr/bin/env node
/* eslint-env node */
// Restablece el progreso de lectura a los valores iniciales para que cada
// recorrido de Maestro empiece igual, sea cual sea el orden en que se ejecute.

const fs = require('fs');
const path = require('path');
const { crearCatalogo, USUARIO } = require('./catalogo');
const { aplicarProgreso } = require('./komga');

async function restablecer({
  rutaResumen = path.join('pruebas', 'salida', 'komga', 'data', 'resumen.json'),
  baseUrl = process.env.KOMGA_URL || 'http://127.0.0.1:25600',
} = {}) {
  const resumen = JSON.parse(fs.readFileSync(rutaResumen, 'utf8'));
  const ids = {};
  for (const entrada of resumen.progreso ?? []) {
    if (entrada.clave && entrada.bookId) {
      ids[entrada.clave] = entrada.bookId;
    }
  }
  await aplicarProgreso(baseUrl, USUARIO, crearCatalogo(), ids);
}

if (require.main === module) {
  restablecer({ baseUrl: process.argv[2] || process.env.KOMGA_URL || 'http://127.0.0.1:25600' }).catch(
    error => {
      console.error(error);
      process.exit(1);
    },
  );
}

module.exports = { restablecer };
