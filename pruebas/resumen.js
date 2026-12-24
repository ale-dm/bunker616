#!/usr/bin/env node
/* eslint-env node */
// Resume la ejecución de Maestro para el resumen de GitHub Actions y junta
// las capturas con nombre claro en `capturas/`. Funciona aunque Maestro haya
// fallado o ni siquiera haya llegado a ejecutarse.

const fs = require('fs');
const path = require('path');

function decodificarXml(texto) {
  return String(texto)
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&amp;/g, '&');
}

function atributo(cabecera, nombre) {
  const match = new RegExp(`(?:^|\\s)${nombre}="([^"]*)"`).exec(cabecera);
  return match ? decodificarXml(match[1]) : undefined;
}

function parsearJunit(xml) {
  if (!xml || !xml.trim()) {
    return [];
  }
  const casos = [];
  const regex = /<testcase\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g;
  let match;
  while ((match = regex.exec(xml)) !== null) {
    const cabecera = match[1] ?? '';
    const cuerpo = match[2] ?? '';
    const fallo = /<failure\b[^>]*>([\s\S]*?)<\/failure>/.exec(cuerpo);
    const status = atributo(cabecera, 'status');
    casos.push({
      name: atributo(cabecera, 'name') || 'desconocido',
      file: atributo(cabecera, 'file'),
      time: atributo(cabecera, 'time'),
      status: status || (fallo ? 'ERROR' : 'SUCCESS'),
      failure: fallo ? decodificarXml(fallo[1]).trim() : undefined,
    });
  }
  return casos;
}

function buscarEtiqueta(valor) {
  if (!valor || typeof valor !== 'object') {
    return undefined;
  }
  if (typeof valor.label === 'string' && valor.label.trim()) {
    return valor.label.trim();
  }
  for (const hijo of Object.values(valor)) {
    const etiqueta = buscarEtiqueta(hijo);
    if (etiqueta) {
      return etiqueta;
    }
  }
  return undefined;
}

function mensajeError(error) {
  if (!error) {
    return '';
  }
  if (typeof error === 'string') {
    return error;
  }
  return error.message || error.debugMessage || '';
}

function buscarFalloEnCommands(datos) {
  if (!Array.isArray(datos)) {
    return undefined;
  }
  for (const item of datos) {
    const metadata = item?.metadata ?? {};
    if (metadata.status === 'FAILED') {
      return {
        etiqueta: buscarEtiqueta(item.command),
        error: mensajeError(metadata.error),
      };
    }
  }
  return undefined;
}

function leerPasoFallido(rutaCommands) {
  if (!fs.existsSync(rutaCommands)) {
    return undefined;
  }
  try {
    const datos = JSON.parse(fs.readFileSync(rutaCommands, 'utf8'));
    return buscarFalloEnCommands(datos);
  } catch {
    return undefined;
  }
}

function buscarCarpetaFlujo(dirResultados, nombre) {
  if (!dirResultados || !fs.existsSync(dirResultados)) {
    return undefined;
  }
  const pendientes = [dirResultados];
  while (pendientes.length > 0) {
    const actual = pendientes.shift();
    const entradas = fs
      .readdirSync(actual, { withFileTypes: true })
      .filter(entrada => entrada.isDirectory());
    const directa = entradas.find(entrada => entrada.name === nombre);
    if (directa) {
      return path.join(actual, directa.name);
    }
    const conSufijo = entradas.find(entrada => entrada.name.startsWith(`${nombre}-`));
    if (conSufijo) {
      return path.join(actual, conSufijo.name);
    }
    for (const entrada of entradas) {
      pendientes.push(path.join(actual, entrada.name));
    }
  }
  return undefined;
}

function listarArchivos(dir) {
  if (!dir || !fs.existsSync(dir)) {
    return [];
  }
  const resultado = [];
  for (const entrada of fs.readdirSync(dir, { withFileTypes: true })) {
    const ruta = path.join(dir, entrada.name);
    if (entrada.isDirectory()) {
      resultado.push(...listarArchivos(ruta));
    } else if (entrada.isFile()) {
      resultado.push(ruta);
    }
  }
  return resultado;
}

function copiarCapturas(dirResultados, dirCapturas) {
  fs.mkdirSync(dirCapturas, { recursive: true });
  const archivos = listarArchivos(dirResultados).filter(ruta =>
    ruta.split(path.sep).includes('takeScreenshot'),
  );
  const usados = new Set();
  const copiadas = [];
  for (const archivo of archivos.sort()) {
    const extension = path.extname(archivo);
    const base = path.basename(archivo, extension);
    let nombre = `${base}${extension}`;
    let sufijo = 2;
    while (usados.has(nombre)) {
      nombre = `${base}-${sufijo}${extension}`;
      sufijo += 1;
    }
    usados.add(nombre);
    fs.copyFileSync(archivo, path.join(dirCapturas, nombre));
    copiadas.push(nombre);
  }
  return copiadas;
}

function limpiarCelda(texto) {
  return String(texto ?? '')
    .replace(/\s+/g, ' ')
    .replace(/\|/g, '\\|')
    .trim();
}

function formatoDuracion(segundos) {
  const valor = Number.parseFloat(segundos);
  if (!Number.isFinite(valor)) {
    return '—';
  }
  return `${valor.toFixed(1)} s`;
}

function recortar(texto, maximo = 600) {
  const limpio = String(texto ?? '').trim();
  return limpio.length > maximo ? `${limpio.slice(0, maximo)}…` : limpio;
}

function generarResumen({ casos = [], fallos = {}, capturas = [], hayLogcat = false } = {}) {
  const lineas = ['## Pruebas de la app', ''];
  const total = casos.length;
  const bien = casos.filter(caso => caso.status === 'SUCCESS').length;
  const fallidos = casos.filter(caso => caso.status !== 'SUCCESS');

  if (total === 0) {
    lineas.push('❌ **No hay resultados de Maestro.** Revisa `pruebas/salida/maestro.txt` y `pruebas/salida/logcat.txt` en el artefacto.');
  } else if (fallidos.length === 0) {
    lineas.push(`✅ **${bien} de ${total} recorridos bien.**`);
  } else {
    lineas.push(`❌ **${fallidos.length} de ${total} recorridos con fallo** (${bien} bien).`);
  }
  lineas.push('');

  if (total > 0) {
    lineas.push('| Recorrido | Resultado | Duración |');
    lineas.push('|---|---|---|');
    for (const caso of casos) {
      const estado = caso.status === 'SUCCESS' ? '✅ bien' : '❌ fallo';
      lineas.push(`| ${limpiarCelda(caso.name)} | ${estado} | ${formatoDuracion(caso.time)} |`);
    }
    lineas.push('');
  }

  if (fallidos.length > 0) {
    lineas.push('### Qué ha fallado');
    lineas.push('');
    for (const caso of fallidos) {
      const fallo = fallos[caso.name];
      const paso = fallo?.etiqueta ? ` en el paso «${limpiarCelda(fallo.etiqueta)}»` : '';
      const mensaje = recortar(fallo?.error || caso.failure || 'Sin detalle del error.');
      lineas.push(`- **${limpiarCelda(caso.name)}**${paso}: ${limpiarCelda(mensaje)}`);
    }
    lineas.push('');
  }

  lineas.push('### Artefactos');
  lineas.push('');
  if (capturas.length > 0) {
    lineas.push(`- Capturas: ${capturas.map(nombre => `\`${nombre}\``).join(', ')}`);
  } else {
    lineas.push('- Capturas: no se generó ninguna');
  }
  lineas.push('- Registro de Maestro: `pruebas/salida/maestro.txt`');
  lineas.push(`- Registro de Android: ${hayLogcat ? '`pruebas/salida/logcat.txt`' : 'no disponible'}`);
  lineas.push('- Resultado completo de Maestro: `pruebas/salida/junit.xml` y `pruebas/salida/resultados/`');
  lineas.push('');
  lineas.push('Todo va dentro del artefacto `pruebas-app` de la ejecución.');
  lineas.push('');
  return lineas.join('\n');
}

function ejecutarResumen({ raiz = process.cwd() } = {}) {
  const salida = path.join(raiz, 'pruebas', 'salida');
  const dirResultados = path.join(salida, 'resultados');
  const dirCapturas = path.join(raiz, 'capturas');
  const rutaJunit = path.join(salida, 'junit.xml');
  const junit = fs.existsSync(rutaJunit) ? fs.readFileSync(rutaJunit, 'utf8') : '';
  const casos = parsearJunit(junit);
  const fallos = {};
  for (const caso of casos) {
    if (caso.status === 'SUCCESS') {
      continue;
    }
    const carpeta = buscarCarpetaFlujo(dirResultados, caso.name);
    const paso = carpeta ? leerPasoFallido(path.join(carpeta, 'commands.json')) : undefined;
    fallos[caso.name] = {
      etiqueta: paso?.etiqueta,
      error: paso?.error || caso.failure,
    };
  }
  const capturas = copiarCapturas(dirResultados, dirCapturas);
  const hayLogcat = fs.existsSync(path.join(salida, 'logcat.txt'));
  const markdown = generarResumen({ casos, fallos, capturas, hayLogcat });
  fs.mkdirSync(salida, { recursive: true });
  fs.writeFileSync(path.join(salida, 'resumen.md'), markdown, 'utf8');
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${markdown}\n`, 'utf8');
  }
  console.log(markdown);
  return { markdown, casos, fallos, capturas };
}

if (require.main === module) {
  ejecutarResumen();
}

module.exports = {
  parsearJunit,
  buscarEtiqueta,
  buscarFalloEnCommands,
  leerPasoFallido,
  copiarCapturas,
  generarResumen,
  ejecutarResumen,
};
