#!/usr/bin/env node
/* eslint-env node */
// Punto de entrada: node pruebas/datos/generar.js <dir_datos> [url_komga]
const path = require('path');
const { ejecutar } = require('./komga');

const dirDatos = process.argv[2] || path.join('pruebas', 'salida', 'komga', 'data');
const baseUrl = process.argv[3] || process.env.KOMGA_URL || 'http://127.0.0.1:25600';

ejecutar({ dirDatos, baseUrl }).catch(error => {
  console.error(error);
  process.exit(1);
});
