#!/usr/bin/env node
/* eslint-env node */
// Resume la ejecución de Maestro para el resumen de GitHub Actions y junta
// las capturas con nombre claro en `capturas/`. Funciona aunque Maestro haya
// fallado o ni siquiera haya llegado a ejecutarse, y con una o varias partes
// de la matrix (cada una con su JUnit, resultados y registros).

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

function listarArchivosJunit(dirSalida) {
  if (!dirSalida || !fs.existsSync(dirSalida)) {
    return [];
  }
  const dirJunit = path.join(dirSalida, 'junit');
  if (fs.existsSync(dirJunit)) {
    const archivos = fs
      .readdirSync(dirJunit, { withFileTypes: true })
      .filter(entrada => entrada.isFile() && entrada.name.endsWith('.xml'))
      .map(entrada => path.join(dirJunit, entrada.name))
      .sort();
    if (archivos.length > 0) {
      return archivos;
    }
  }
  const unico = path.join(dirSalida, 'junit.xml');
  return fs.existsSync(unico) ? [unico] : [];
}

function leerCasosDeSalida(dirSalida) {
  const casos = [];
  for (const archivo of listarArchivosJunit(dirSalida)) {
    casos.push(...parsearJunit(fs.readFileSync(archivo, 'utf8')));
  }
  return casos;
}

function dirSalidaDeParte(dirParte) {
  if (
    fs.existsSync(path.join(dirParte, 'junit')) ||
    fs.existsSync(path.join(dirParte, 'junit.xml')) ||
    fs.existsSync(path.join(dirParte, 'resultados')) ||
    fs.existsSync(path.join(dirParte, 'maestro.txt'))
  ) {
    return dirParte;
  }
  const anidado = path.join(dirParte, 'pruebas', 'salida');
  return fs.existsSync(anidado) ? anidado : dirParte;
}

function parsearPartesEsperadas(valor) {
  if (Array.isArray(valor)) {
    const numeros = valor.map(Number);
    return numeros.every(Number.isInteger) ? numeros : undefined;
  }
  if (typeof valor !== 'string' || !valor.trim()) {
    return undefined;
  }
  const numeros = valor
    .split(/[,\s]+/)
    .filter(Boolean)
    .map(Number);
  return numeros.length > 0 && numeros.every(Number.isInteger) ? numeros : undefined;
}

function numeroDeParte(nombre) {
  const coincidencia = /(?:^|[-_])parte[-_](\d+)$/.exec(nombre) || /^(\d+)$/.exec(nombre);
  return coincidencia ? Number(coincidencia[1]) : undefined;
}

function leerPartes(dirPartes, partesEsperadas) {
  const encontradas = new Map();
  if (fs.existsSync(dirPartes)) {
    for (const entrada of fs.readdirSync(dirPartes, { withFileTypes: true })) {
      if (!entrada.isDirectory()) {
        continue;
      }
      const numero = numeroDeParte(entrada.name);
      if (numero !== undefined) {
        encontradas.set(numero, path.join(dirPartes, entrada.name));
      }
    }
  }
  const esperadas =
    partesEsperadas && partesEsperadas.length > 0
      ? [...partesEsperadas].sort((a, b) => a - b)
      : [...encontradas.keys()].sort((a, b) => a - b);
  const partes = [];
  const sinResultados = [];
  for (const numero of esperadas) {
    const dir = encontradas.get(numero);
    if (!dir) {
      sinResultados.push(numero);
      continue;
    }
    const dirSalida = dirSalidaDeParte(dir);
    const casos = leerCasosDeSalida(dirSalida);
    if (casos.length === 0) {
      sinResultados.push(numero);
      continue;
    }
    partes.push({ numero, dir, dirSalida, casos });
  }
  return { partes, sinResultados };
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

function copiarCapturas(dirsResultados, dirCapturas) {
  fs.mkdirSync(dirCapturas, { recursive: true });
  const dirs = (Array.isArray(dirsResultados) ? dirsResultados : [dirsResultados]).filter(
    dir => dir && fs.existsSync(dir),
  );
  const archivos = dirs
    .flatMap(dir => listarArchivos(dir))
    .filter(ruta => ruta.split(path.sep).includes('takeScreenshot'))
    .sort();
  const usados = new Set();
  const copiadas = [];
  for (const archivo of archivos) {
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

function combinarRegistros(partes, dirSalida) {
  fs.mkdirSync(dirSalida, { recursive: true });
  const presentes = {};
  for (const nombre of ['maestro.txt', 'logcat.txt']) {
    const bloques = [];
    for (const parte of partes) {
      const ruta = path.join(parte.dirSalida, nombre);
      if (!fs.existsSync(ruta)) {
        continue;
      }
      const contenido = fs.readFileSync(ruta, 'utf8');
      if (contenido.trim()) {
        bloques.push(`===== Parte ${parte.numero} =====\n${contenido.trimEnd()}\n`);
      }
    }
    const destino = path.join(dirSalida, nombre);
    if (bloques.length > 0) {
      fs.writeFileSync(destino, bloques.join('\n'), 'utf8');
      presentes[nombre] = true;
    } else {
      fs.rmSync(destino, { force: true });
      presentes[nombre] = false;
    }
  }
  return presentes;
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

function generarResumen({
  casos = [],
  fallos = {},
  capturas = [],
  hayLogcat = false,
  partes = [],
  partesSinResultados = [],
  resultadoCompilar,
  resultadoProbar,
} = {}) {
  const lineas = ['## Pruebas de la app', ''];
  const total = casos.length;
  const bien = casos.filter(caso => caso.status === 'SUCCESS').length;
  const fallidos = casos.filter(caso => caso.status !== 'SUCCESS');
  const problemas = [];
  if (fallidos.length > 0) {
    problemas.push(`${fallidos.length} de ${total} recorridos con fallo (${bien} bien)`);
  }
  if (partesSinResultados.length > 0) {
    problemas.push(`sin resultados de la parte ${partesSinResultados.join(', ')}`);
  }
  if (resultadoCompilar && resultadoCompilar !== 'success') {
    problemas.push(`la compilación terminó como «${resultadoCompilar}»`);
  }
  if (resultadoProbar && resultadoProbar !== 'success') {
    problemas.push(`las pruebas terminaron como «${resultadoProbar}»`);
  }

  if (total === 0) {
    lineas.push('❌ **No hay resultados de Maestro.** Revisa `pruebas/salida/maestro.txt` y `pruebas/salida/logcat.txt` en el artefacto.');
  } else if (problemas.length === 0) {
    lineas.push(`✅ **${bien} de ${total} recorridos bien.**`);
  } else {
    lineas.push(`❌ **${problemas.join('; ')}.**`);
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

  if (partes.length > 0 || partesSinResultados.length > 0) {
    lineas.push('### Partes');
    lineas.push('');
    for (const parte of partes) {
      const bienParte = parte.casos.filter(caso => caso.status === 'SUCCESS').length;
      const totalParte = parte.casos.length;
      const estadoParte = bienParte === totalParte ? '✅ bien' : `❌ ${totalParte - bienParte} con fallo`;
      lineas.push(`- Parte ${parte.numero}: ${bienParte} de ${totalParte} recorridos, ${estadoParte}`);
    }
    for (const numero of partesSinResultados) {
      lineas.push(`- Parte ${numero}: ❌ sin resultados`);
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
  if (partes.length > 0 || partesSinResultados.length > 0) {
    lineas.push('- Resultados completos por parte: `pruebas/partes/` (un JUnit y una carpeta de resultados por recorrido en cada parte)');
  } else {
    lineas.push('- Resultado completo de Maestro: `pruebas/salida/junit.xml` y `pruebas/salida/resultados/`');
  }
  lineas.push('');
  lineas.push('Todo va dentro del artefacto `pruebas-app` de la ejecución.');
  lineas.push('');
  return lineas.join('\n');
}

function ejecutarResumen({
  raiz = process.cwd(),
  partesEsperadas,
  resultadoCompilar = process.env.RESULTADO_COMPILAR,
  resultadoProbar = process.env.RESULTADO_PROBAR,
} = {}) {
  const salida = path.join(raiz, 'pruebas', 'salida');
  const dirCapturas = path.join(raiz, 'capturas');
  const esperadas = parsearPartesEsperadas(
    partesEsperadas !== undefined ? partesEsperadas : process.env.PARTES_ESPERADAS,
  );
  let casos = [];
  let fallos = {};
  let capturas = [];
  let partes = [];
  let sinResultados = [];
  let markdown;

  if (esperadas && esperadas.length > 0) {
    const dirPartes = path.join(raiz, 'pruebas', 'partes');
    const leidas = leerPartes(dirPartes, esperadas);
    sinResultados = leidas.sinResultados;
    partes = leidas.partes.map(parte => ({ numero: parte.numero, casos: parte.casos }));
    casos = leidas.partes.flatMap(parte => parte.casos);
    for (const parte of leidas.partes) {
      const dirResultados = path.join(parte.dirSalida, 'resultados');
      for (const caso of parte.casos) {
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
    }
    capturas = copiarCapturas(
      leidas.partes.map(parte => path.join(parte.dirSalida, 'resultados')),
      dirCapturas,
    );
    const registros = combinarRegistros(leidas.partes, salida);
    markdown = generarResumen({
      casos,
      fallos,
      capturas,
      hayLogcat: registros['logcat.txt'],
      partes,
      partesSinResultados: sinResultados,
      resultadoCompilar,
      resultadoProbar,
    });
  } else {
    const dirResultados = path.join(salida, 'resultados');
    casos = leerCasosDeSalida(salida);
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
    capturas = copiarCapturas(dirResultados, dirCapturas);
    const hayLogcat = fs.existsSync(path.join(salida, 'logcat.txt'));
    markdown = generarResumen({
      casos,
      fallos,
      capturas,
      hayLogcat,
      resultadoCompilar,
      resultadoProbar,
    });
  }

  fs.mkdirSync(salida, { recursive: true });
  fs.writeFileSync(path.join(salida, 'resumen.md'), markdown, 'utf8');
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${markdown}\n`, 'utf8');
  }
  console.log(markdown);
  const fallidos = casos.filter(caso => caso.status !== 'SUCCESS');
  const previosMalos =
    (resultadoCompilar && resultadoCompilar !== 'success') ||
    (resultadoProbar && resultadoProbar !== 'success');
  const ok = casos.length > 0 && fallidos.length === 0 && sinResultados.length === 0 && !previosMalos;
  return { markdown, casos, fallos, capturas, ok, partes, partesSinResultados: sinResultados };
}

if (require.main === module) {
  const resultado = ejecutarResumen();
  if (!resultado.ok) {
    process.exitCode = 1;
  }
}

module.exports = {
  parsearJunit,
  listarArchivosJunit,
  leerCasosDeSalida,
  parsearPartesEsperadas,
  leerPartes,
  buscarEtiqueta,
  buscarFalloEnCommands,
  leerPasoFallido,
  copiarCapturas,
  combinarRegistros,
  generarResumen,
  ejecutarResumen,
};
