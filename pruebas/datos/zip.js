/* eslint-env node */
/* eslint-disable no-bitwise */
// ZIP mínimo sin compresión (método store) para generar los CBZ de prueba sin
// añadir dependencias a la app.

const { crc32 } = require('./imagen');

const LOCAL_HEADER = 0x04034b50;
const CENTRAL_HEADER = 0x02014b50;
const END_OF_CENTRAL = 0x06054b50;

// 1 de enero de 2025 a las 00:00, en formato DOS. Fijo para que el CBZ sea
// reproducible entre ejecuciones.
const DOS_TIME = 0;
const DOS_DATE = ((2025 - 1980) << 9) | (1 << 5) | 1;

function crearZip(entradas) {
  if (!Array.isArray(entradas) || entradas.length === 0) {
    throw new Error('El ZIP necesita al menos una entrada');
  }
  if (entradas.length > 0xffff) {
    throw new Error('Demasiadas entradas para un ZIP sin ZIP64');
  }

  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entrada of entradas) {
    const nombre = Buffer.from(entrada.nombre, 'utf8');
    const datos = Buffer.isBuffer(entrada.datos) ? entrada.datos : Buffer.from(entrada.datos);
    const checksum = crc32(datos);
    if (datos.length > 0xffffffff || offset > 0xffffffff) {
      throw new Error('El ZIP supera el límite sin ZIP64');
    }

    const local = Buffer.alloc(30);
    local.writeUInt32LE(LOCAL_HEADER, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // nombres en UTF-8
    local.writeUInt16LE(0, 8); // sin compresión
    local.writeUInt16LE(DOS_TIME, 10);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(datos.length, 18);
    local.writeUInt32LE(datos.length, 22);
    local.writeUInt16LE(nombre.length, 26);
    local.writeUInt16LE(0, 28);

    localParts.push(local, nombre, datos);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(CENTRAL_HEADER, 0);
    central.writeUInt16LE(20, 4); // versión que lo creó
    central.writeUInt16LE(20, 6); // versión necesaria
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(DOS_TIME, 12);
    central.writeUInt16LE(DOS_DATE, 14);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(datos.length, 20);
    central.writeUInt32LE(datos.length, 24);
    central.writeUInt16LE(nombre.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);

    centralParts.push(central, nombre);
    offset += local.length + nombre.length + datos.length;
  }

  const centralDirectory = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(END_OF_CENTRAL, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(entradas.length, 8);
  end.writeUInt16LE(entradas.length, 10);
  end.writeUInt32LE(centralDirectory.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDirectory, end]);
}

module.exports = { crearZip };
