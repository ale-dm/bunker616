/* eslint-env node */
// Genera los comics de prueba (CBZ con ComicInfo.xml) y deja el Komga de
// prueba con biblioteca, guias y progreso de lectura.

const fs = require('fs');
const path = require('path');
const { crearCatalogo, totalLibros, buscarLibro, notableEntities, USUARIO, BIBLIOTECA } = require('./catalogo');
const { crearPng } = require('./imagen');
const { crearZip } = require('./zip');

const COMIC_INFO = 'ComicInfo.xml';

function escaparXml(valor) {
  return String(valor)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function etiquetaXml(nombre, valor) {
  if (valor === undefined || valor === null || String(valor).trim() === '') {
    return '';
  }
  return `<${nombre}>${escaparXml(valor)}</${nombre}>`;
}

function construirComicInfo(serie, libro) {
  const campos = [
    etiquetaXml('Series', serie.nombre),
    etiquetaXml('Title', libro.titulo),
    etiquetaXml('Number', libro.numero),
    etiquetaXml('Summary', libro.sinopsis),
    etiquetaXml('Year', libro.anio),
    etiquetaXml('Month', libro.mes),
    etiquetaXml('Day', libro.dia),
    etiquetaXml('Writer', libro.guionista),
    etiquetaXml('Penciller', libro.dibujante),
    etiquetaXml('Genre', libro.genero),
    etiquetaXml('Characters', (libro.personajes ?? []).join(', ')),
    etiquetaXml('Teams', (libro.equipos ?? []).join(', ')),
    etiquetaXml('Locations', (libro.lugares ?? []).join(', ')),
    etiquetaXml('Tags', serie.etiqueta),
  ].filter(Boolean);

  return `<?xml version="1.0" encoding="utf-8"?>\n<ComicInfo>\n${campos
    .map(campo => `  ${campo}`)
    .join('\n')}\n</ComicInfo>\n`;
}

function crearCbz(serie, libro) {
  const entradas = [
    {
      nombre: COMIC_INFO,
      datos: Buffer.from(construirComicInfo(serie, libro), 'utf8'),
    },
  ];
  const semilla = serie.nombre
    .split('')
    .reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  for (let pagina = 1; pagina <= libro.paginas; pagina += 1) {
    entradas.push({
      nombre: `${String(pagina).padStart(3, '0')}.png`,
      datos: crearPng({ semilla, numero: pagina }),
    });
  }
  return crearZip(entradas);
}

function escribirComics(dirDatos, catalogo) {
  const raiz = path.join(dirDatos, 'comics');
  fs.mkdirSync(raiz, { recursive: true });
  let total = 0;
  for (const serie of catalogo.series) {
    const carpetaSerie = path.join(raiz, serie.carpeta);
    fs.mkdirSync(carpetaSerie, { recursive: true });
    for (const libro of serie.libros) {
      const destino = path.join(carpetaSerie, `${libro.archivo}.cbz`);
      fs.writeFileSync(destino, crearCbz(serie, libro));
      total += 1;
    }
  }
  return { raiz, total };
}

function cabeceraBasica(usuario) {
  return `Basic ${Buffer.from(`${usuario.email}:${usuario.password}`, 'utf8').toString('base64')}`;
}

async function peticion(baseUrl, ruta, opciones = {}) {
  const { fetchImpl = fetch, method = 'GET', auth, headers = {}, body } = opciones;
  const finalHeaders = { Accept: 'application/json', ...headers };
  if (auth) {
    finalHeaders.Authorization = cabeceraBasica(auth);
  }
  if (body !== undefined) {
    finalHeaders['Content-Type'] = 'application/json';
  }
  const respuesta = await fetchImpl(`${baseUrl}${ruta}`, {
    method,
    headers: finalHeaders,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const texto = await respuesta.text();
  let datos = null;
  if (texto) {
    try {
      datos = JSON.parse(texto);
    } catch {
      datos = texto;
    }
  }
  if (!respuesta.ok) {
    throw new Error(`${method} ${ruta} respondio ${respuesta.status}: ${texto.slice(0, 300)}`);
  }
  return datos;
}

async function esperarKomga(baseUrl, opciones = {}) {
  const { fetchImpl = fetch, sleep = ms => new Promise(resolve => setTimeout(resolve, ms)), timeoutMs = 180000 } = opciones;
  const limite = Date.now() + timeoutMs;
  let ultimoError;
  while (Date.now() < limite) {
    try {
      const estado = await peticion(baseUrl, '/api/v1/claim', { fetchImpl });
      if (estado && typeof estado.isClaimed === 'boolean') {
        return;
      }
    } catch (error) {
      ultimoError = error;
    }
    await sleep(2000);
  }
  throw new Error(`Komga no respondio a tiempo: ${ultimoError?.message ?? 'sin respuesta'}`);
}

async function reclamar(baseUrl, usuario, opciones = {}) {
  const estado = await peticion(baseUrl, '/api/v1/claim', opciones);
  if (estado.isClaimed) {
    return;
  }
  await peticion(baseUrl, '/api/v1/claim', {
    ...opciones,
    method: 'POST',
    headers: {
      'X-Komga-Email': usuario.email,
      'X-Komga-Password': usuario.password,
    },
  });
}

async function crearBiblioteca(baseUrl, biblioteca, auth, opciones = {}) {
  const existentes = await peticion(baseUrl, '/api/v1/libraries', { ...opciones, auth });
  const previa = Array.isArray(existentes) ? existentes.find(item => item.name === biblioteca.nombre) : undefined;
  if (previa) {
    return previa;
  }
  const { fetchImpl = fetch } = opciones;
  const creada = await peticion(baseUrl, '/api/v1/libraries', {
    fetchImpl,
    auth,
    method: 'POST',
    body: {
      name: biblioteca.nombre,
      root: biblioteca.raiz,
      importComicInfoBook: true,
      importComicInfoSeries: true,
      importComicInfoCollection: false,
      importComicInfoReadList: false,
      importComicInfoSeriesAppendVolume: false,
      importLocalArtwork: false,
      importBarcodeIsbn: false,
      importMylarSeries: false,
      scanOnStartup: false,
      scanCbx: true,
      scanPdf: false,
      scanEpub: false,
      oneshotsDirectory: biblioteca.carpetaOneshots,
      analyzeDimensions: false,
      hashFiles: false,
    },
  });
  return creada;
}

async function lanzarEscaneo(baseUrl, libraryId, auth, opciones = {}) {
  await peticion(baseUrl, `/api/v1/libraries/${libraryId}/scan`, {
    ...opciones,
    auth,
    method: 'POST',
  });
}

async function esperarBiblioteca(baseUrl, libraryId, totalEsperado, auth, opciones = {}) {
  const { fetchImpl = fetch, sleep = ms => new Promise(resolve => setTimeout(resolve, ms)), timeoutMs = 180000 } = opciones;
  const limite = Date.now() + timeoutMs;
  let ultimo = 'sin libros';
  while (Date.now() < limite) {
    const libros = await peticion(
      baseUrl,
      `/api/v1/books?library_id=${encodeURIComponent(libraryId)}&page=0&size=500`,
      { fetchImpl, auth },
    );
    const content = Array.isArray(libros?.content) ? libros.content : [];
    const total = typeof libros?.totalElements === 'number' ? libros.totalElements : content.length;
    const listos = content.filter(libro => libro.media?.status === 'READY').length;
    ultimo = `${content.length}/${totalEsperado} libros, ${listos} listos`;
    if (total === totalEsperado && content.length === totalEsperado && listos === totalEsperado) {
      return content;
    }
    await sleep(2000);
  }
  throw new Error(`La biblioteca no termino de escanearse (${ultimo})`);
}

async function listarSeries(baseUrl, auth, opciones = {}) {
  const pagina = await peticion(baseUrl, '/api/v1/series?page=0&size=200', {
    ...opciones,
    auth,
  });
  return Array.isArray(pagina?.content) ? pagina.content : [];
}

function resolverIds(catalogo, seriesApi, librosApi) {
  const ids = {};
  for (const serie of catalogo.series) {
    let seriesEncontradas;
    if (serie.tipo === 'oneshot') {
      seriesEncontradas = seriesApi.filter(item => {
        const libro = serie.libros[0];
        const nombres = [item.name, item.metadata?.title].filter(Boolean);
        return item.oneshot === true && nombres.some(nombre => nombre === libro.titulo || nombre === libro.archivo);
      });
    } else {
      seriesEncontradas = seriesApi.filter(item => {
        const nombres = [item.name, item.metadata?.title].filter(Boolean);
        return nombres.some(nombre => nombre === serie.nombre);
      });
    }
    if (seriesEncontradas.length === 0) {
      throw new Error(`No se encontro la serie "${serie.nombre}" en Komga`);
    }
    const seriesId = seriesEncontradas[0].id;
    const librosSerie = librosApi.filter(libro => libro.seriesId === seriesId);
    for (const libro of serie.libros) {
      let encontrado;
      if (serie.tipo === 'oneshot') {
        encontrado = librosSerie[0];
      } else {
        encontrado = librosSerie.find(candidato => {
          const numero = candidato.metadata?.number ?? candidato.number;
          return String(numero) === String(libro.numero);
        });
      }
      if (!encontrado) {
        throw new Error(`No se encontro el comic "${libro.clave}" en Komga`);
      }
      ids[libro.clave] = encontrado.id;
    }
  }
  return ids;
}

async function aplicarNotables(baseUrl, auth, catalogo, ids, opciones = {}) {
  for (const serie of catalogo.series) {
    for (const libro of serie.libros) {
      if (!libro.notables) {
        continue;
      }
      const entidades = notableEntities(libro);
      if (entidades.length === 0) {
        continue;
      }
      const bookId = ids[libro.clave];
      await peticion(baseUrl, `/api/v1/books/${bookId}/metadata`, {
        ...opciones,
        auth,
        method: 'PATCH',
        body: { notableEntities: entidades },
      });
    }
  }
}

async function crearGuias(baseUrl, auth, catalogo, ids, opciones = {}) {
  const creadas = [];
  for (const guia of catalogo.readlists) {
    const bookIds = guia.claves.map(clave => {
      const id = ids[clave];
      if (!id) {
        throw new Error(`Falta el id de "${clave}" para la guia "${guia.nombre}"`);
      }
      return id;
    });
    const respuesta = await peticion(baseUrl, '/api/v1/readlists', {
      ...opciones,
      auth,
      method: 'POST',
      body: {
        name: guia.nombre,
        summary: guia.resumen ?? '',
        ordered: true,
        bookIds,
      },
    });
    creadas.push({ nombre: guia.nombre, id: respuesta.id, total: bookIds.length });
  }
  return creadas;
}

async function aplicarProgreso(baseUrl, auth, catalogo, ids, opciones = {}) {
  const { sleep = ms => new Promise(resolve => setTimeout(resolve, ms)) } = opciones;
  const aplicados = [];
  for (const entrada of catalogo.progreso) {
    const encontrado = buscarLibro(catalogo, entrada.clave);
    if (!encontrado) {
      throw new Error(`No existe el comic "${entrada.clave}" para el progreso`);
    }
    const comic = encontrado.libro;
    const bookId = ids[entrada.clave];
    const body = entrada.completed
      ? { page: comic.paginas, completed: true }
      : { page: entrada.page, completed: false };
    await peticion(baseUrl, `/api/v1/books/${bookId}/read-progress`, {
      ...opciones,
      auth,
      method: 'PATCH',
      body,
    });
    aplicados.push({ ...entrada, bookId });
    if (entrada.pausaMs > 0) {
      await sleep(entrada.pausaMs);
    }
  }
  return aplicados;
}

async function poblarKomga(baseUrl, usuario, biblioteca, catalogo, opciones = {}) {
  await esperarKomga(baseUrl, opciones);
  await reclamar(baseUrl, usuario, opciones);
  const library = await crearBiblioteca(baseUrl, biblioteca, usuario, opciones);
  await lanzarEscaneo(baseUrl, library.id, usuario, opciones);
  const libros = await esperarBiblioteca(baseUrl, library.id, totalLibros(catalogo), usuario, opciones);
  const series = await listarSeries(baseUrl, usuario, opciones);
  const ids = resolverIds(catalogo, series, libros);
  await aplicarNotables(baseUrl, usuario, catalogo, ids, opciones);
  const guias = await crearGuias(baseUrl, usuario, catalogo, ids, opciones);
  const progreso = await aplicarProgreso(baseUrl, usuario, catalogo, ids, opciones);
  return { libraryId: library.id, series: series.length, libros: libros.length, ids, guias, progreso };
}

async function ejecutar({ dirDatos, baseUrl, fetchImpl = fetch, sleep, log = console.log } = {}) {
  if (!dirDatos) {
    throw new Error('Falta el directorio de datos de prueba');
  }
  const catalogo = crearCatalogo();
  const escritos = escribirComics(dirDatos, catalogo);
  log(`Generados ${escritos.total} CBZ en ${escritos.raiz}`);
  const resultado = await poblarKomga(baseUrl, USUARIO, BIBLIOTECA, catalogo, {
    fetchImpl,
    sleep,
    log,
  });
  fs.mkdirSync(dirDatos, { recursive: true });
  fs.writeFileSync(
    path.join(dirDatos, 'resumen.json'),
    `${JSON.stringify(
      {
        biblioteca: resultado.libraryId,
        series: resultado.series,
        libros: resultado.libros,
        guias: resultado.guias,
        progreso: resultado.progreso.map(item => ({
          clave: item.clave,
          bookId: item.bookId,
          page: item.page,
          completed: item.completed,
        })),
      },
      null,
      2,
    )}\n`,
  );
  log(`Komga listo: ${resultado.series} series, ${resultado.libros} libros, ${resultado.guias.length} guias`);
  return resultado;
}

async function main() {
  const dirDatos = process.argv[2] || path.join('pruebas', 'salida', 'komga', 'data');
  const baseUrl = process.argv[3] || process.env.KOMGA_URL || 'http://127.0.0.1:25600';
  await ejecutar({ dirDatos, baseUrl });
}

if (require.main === module) {
  main().catch(error => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = {
  construirComicInfo,
  crearCbz,
  escribirComics,
  peticion,
  esperarKomga,
  reclamar,
  crearBiblioteca,
  lanzarEscaneo,
  esperarBiblioteca,
  resolverIds,
  aplicarNotables,
  crearGuias,
  aplicarProgreso,
  poblarKomga,
  ejecutar,
};
