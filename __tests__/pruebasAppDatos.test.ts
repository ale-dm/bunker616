const catalogoModulo = require('../pruebas/datos/catalogo');
const imagen = require('../pruebas/datos/imagen');
const zip = require('../pruebas/datos/zip');
const komga = require('../pruebas/datos/komga');
const resumen = require('../pruebas/resumen');
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const NodeBuffer = require('buffer').Buffer;

function leerZip(buffer: any) {
  const eocd = buffer.lastIndexOf(NodeBuffer.from([0x50, 0x4b, 0x05, 0x06]));
  const total = buffer.readUInt16LE(eocd + 10);
  const centralOffset = buffer.readUInt32LE(eocd + 16);
  const entradas = [];
  let offset = centralOffset;
  for (let i = 0; i < total; i += 1) {
    const nombreLen = buffer.readUInt16LE(offset + 28);
    const extraLen = buffer.readUInt16LE(offset + 30);
    const comentarioLen = buffer.readUInt16LE(offset + 32);
    const localOffset = buffer.readUInt32LE(offset + 42);
    const nombre = buffer.toString('utf8', offset + 46, offset + 46 + nombreLen);
    const localNombreLen = buffer.readUInt16LE(localOffset + 26);
    const localExtraLen = buffer.readUInt16LE(localOffset + 28);
    const tamano = buffer.readUInt32LE(localOffset + 18);
    const datos = buffer.subarray(
      localOffset + 30 + localNombreLen + localExtraLen,
      localOffset + 30 + localNombreLen + localExtraLen + tamano,
    );
    entradas.push({ nombre, datos });
    offset += 46 + nombreLen + extraLen + comentarioLen;
  }
  return entradas;
}

describe('catálogo inventado de pruebas', () => {
  const catalogo = catalogoModulo.crearCatalogo();

  it('cubre los casos de la issue con 110 cómics inventados', () => {
    expect(catalogo.series.map((serie: any) => serie.nombre)).toEqual([
      'El taller del relojero',
      'Los guardianes del faro',
      'Noche de faros',
      'Cronicas del confin',
      'El bosque de hierro',
    ]);
    expect(catalogoModulo.totalLibros(catalogo)).toBe(110);
    const larga = catalogo.series.find((serie: any) => serie.nombre === 'Cronicas del confin');
    expect(larga.libros.length).toBeGreaterThanOrEqual(100);
    expect(larga.libros[0].numero).toBe('1');
    expect(larga.libros[99].numero).toBe('100');
  });

  it('tiene un tomo y un número que se llaman como su serie, y un one-shot sin resumen ni autores', () => {
    const taller = catalogoModulo.buscarLibro(catalogo, 'El taller del relojero#1');
    expect(taller.serie.tipo).toBe('numero');
    expect(taller.libro.titulo).toBe(taller.serie.nombre);
    const guardianes = catalogoModulo.buscarLibro(catalogo, 'Los guardianes del faro#1');
    expect(guardianes.serie.tipo).toBe('tomo');
    expect(guardianes.libro.titulo).toBe(guardianes.serie.nombre);
    const bosque = catalogoModulo.buscarLibro(catalogo, 'oneshot#El bosque de hierro');
    expect(bosque.serie.carpeta).toBe('oneshots');
    expect(bosque.serie.tipo).toBe('oneshot');
    expect(bosque.libro.titulo).toBe('El bosque de hierro');
    expect(bosque.libro.sinopsis).toBeUndefined();
    expect(bosque.libro.guionista).toBeUndefined();
    expect(bosque.libro.dibujante).toBeUndefined();
  });

  it('tiene tres guías, una larga, y el progreso lee antes la primera y después la segunda', () => {
    expect(catalogo.readlists).toHaveLength(3);
    expect(catalogo.readlists[2].claves).toHaveLength(100);
    for (const guia of catalogo.readlists) {
      for (const clave of guia.claves) {
        expect(catalogoModulo.buscarLibro(catalogo, clave)).toBeDefined();
      }
    }
    expect(catalogo.progreso.map((entrada: any) => entrada.clave)).toEqual([
      'Noche de faros#1',
      'Los guardianes del faro#1',
      'Los guardianes del faro#2',
    ]);
    expect(catalogo.readlists[0].claves).toContain(catalogo.progreso[0].clave);
    expect(catalogo.readlists[1].claves).toContain(catalogo.progreso[2].clave);
    expect(catalogo.progreso[2].completed).toBe(false);
    expect(catalogo.progreso[2].page).toBe(4);
  });

  it('guarda personajes y números en notableEntities de un número y un tomo', () => {
    const numero = catalogoModulo.buscarLibro(catalogo, 'El taller del relojero#1');
    const tomo = catalogoModulo.buscarLibro(catalogo, 'Los guardianes del faro#1');
    for (const libro of [numero.libro, tomo.libro]) {
      const entidades = libro.notables;
      expect(entidades.some((entidad: any) => entidad.kind === 'character')).toBe(true);
      expect(entidades.some((entidad: any) => entidad.kind === 'issue')).toBe(true);
    }
    expect(catalogoModulo.notableEntities(numero.libro)).toEqual(numero.libro.notables);
  });
});

describe('generación de CBZ e imágenes', () => {
  const catalogo = catalogoModulo.crearCatalogo();

  it('construye un ComicInfo.xml con los datos inventados y escapa el XML', () => {
    const serie = catalogo.series[0];
    const libro = serie.libros[0];
    const xml = komga.construirComicInfo(serie, libro);
    expect(xml).toContain('<Series>El taller del relojero</Series>');
    expect(xml).toContain('<Title>El taller del relojero</Title>');
    expect(xml).toContain('<Number>1</Number>');
    expect(xml).toContain('<Writer>Marta Vela</Writer>');
    expect(xml).toContain('<Tags>grapa</Tags>');
    expect(xml).toContain('<Characters>Mara, Tomas</Characters>');
    expect(xml).toContain('<Teams>Gremio de relojeros</Teams>');
    expect(xml).toContain('<Locations>El taller</Locations>');

    const raro = komga.construirComicInfo(
      { nombre: 'Serie & <ejemplo>' },
      { titulo: 'Titulo "raro" & <otro>', numero: '2' },
    );
    expect(raro).toContain('<Series>Serie &amp; &lt;ejemplo&gt;</Series>');
    expect(raro).toContain('<Title>Titulo &quot;raro&quot; &amp; &lt;otro&gt;</Title>');
  });

  it('deja el one-shot sin sinopsis ni autores en el ComicInfo', () => {
    const serie = catalogo.series[4];
    const libro = serie.libros[0];
    const xml = komga.construirComicInfo(serie, libro);
    expect(xml).not.toContain('<Summary>');
    expect(xml).not.toContain('<Writer>');
    expect(xml).not.toContain('<Penciller>');
    expect(xml).not.toContain('<Number>');
  });

  it('crea un PNG válido y rechaza tamaños no positivos', () => {
    const png = imagen.crearPng({ ancho: 60, alto: 90, semilla: 3, numero: 7 });
    expect(Array.from(png.subarray(0, 8))).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(png.readUInt32BE(16)).toBe(60);
    expect(png.readUInt32BE(20)).toBe(90);
    const idatInicio = png.indexOf(NodeBuffer.from('IDAT'));
    const longitud = png.readUInt32BE(idatInicio - 4);
    const datos = zlib.inflateSync(png.subarray(idatInicio + 4, idatInicio + 4 + longitud));
    expect(datos.length).toBe((1 + 60 * 3) * 90);
    expect(() => imagen.crearPng({ ancho: 0, alto: 10 })).toThrow();
  });

  it('crea un ZIP con los ficheros esperados y se puede leer', () => {
    const contenido = zip.crearZip([
      { nombre: 'a.txt', datos: NodeBuffer.from('hola') },
      { nombre: 'carpeta/b.bin', datos: NodeBuffer.from([1, 2, 3]) },
    ]);
    const entradas = leerZip(contenido);
    expect(entradas.map((entrada: any) => entrada.nombre)).toEqual(['a.txt', 'carpeta/b.bin']);
    expect(entradas[0].datos.toString('utf8')).toBe('hola');
    expect(Array.from(entradas[1].datos)).toEqual([1, 2, 3]);
    expect(() => zip.crearZip([])).toThrow();
  });

  it('empaqueta el CBZ con ComicInfo.xml, las páginas y el número de páginas correcto', () => {
    const serie = catalogo.series[1];
    const libro = serie.libros[1];
    const cbz = komga.crearCbz(serie, libro);
    const entradas = leerZip(cbz);
    const nombres = entradas.map((entrada: any) => entrada.nombre);
    expect(nombres[0]).toBe('ComicInfo.xml');
    expect(nombres).toHaveLength(libro.paginas + 1);
    expect(nombres[1]).toBe('001.png');
    expect(nombres[libro.paginas]).toBe(`${String(libro.paginas).padStart(3, '0')}.png`);
    expect(entradas[0].datos.toString('utf8')).toContain('<Title>El faro de Mara</Title>');
    expect(Array.from(entradas[1].datos.subarray(0, 8))).toEqual([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);
  });
});

describe('poblar el Komga de prueba', () => {
  it('resuelve los ids por serie y número, incluidas las series con números duplicados y el one-shot', () => {
    const catalogo = catalogoModulo.crearCatalogo();
    const seriesApi = catalogo.series.map((serie: any, indice: number) => ({
      id: `serie-${indice}`,
      name: serie.carpeta,
      oneshot: serie.tipo === 'oneshot',
      metadata: { title: serie.nombre },
    }));
    const librosApi: any[] = [];
    catalogo.series.forEach((serie: any, indice: number) => {
      serie.libros.forEach((libro: any) => {
        librosApi.push({
          id: `${indice}-${libro.numero ?? 'unico'}`,
          seriesId: `serie-${indice}`,
          metadata: { number: libro.numero },
        });
      });
    });
    const ids = komga.resolverIds(catalogo, seriesApi, librosApi);
    expect(Object.keys(ids)).toHaveLength(110);
    expect(ids['El taller del relojero#2']).toBe('0-2');
    expect(ids['Los guardianes del faro#3']).toBe('1-3');
    expect(ids['Cronicas del confin#100']).toBe('3-100');
    expect(ids['oneshot#El bosque de hierro']).toBe('4-unico');
  });

  it('reclama, crea la biblioteca, escanea, crea guías y aplica el progreso en orden', async () => {
    const catalogo = catalogoModulo.crearCatalogo();
    let reclamado = false;
    const peticiones: any[] = [];
    const seriesApi = catalogo.series.map((serie: any, indice: number) => ({
      id: `serie-${indice}`,
      name: serie.carpeta,
      oneshot: serie.tipo === 'oneshot',
      metadata: { title: serie.nombre },
    }));
    const librosApi: any[] = [];
    catalogo.series.forEach((serie: any, indice: number) => {
      serie.libros.forEach((libro: any) => {
        librosApi.push({
          id: `${indice}-${libro.numero ?? 'unico'}`,
          seriesId: `serie-${indice}`,
          metadata: { number: libro.numero },
          media: { status: 'READY' },
        });
      });
    });
    const fetchImpl = async (url: string, init: any = {}) => {
      const ruta = url.replace('http://komga.test', '');
      const metodo = init.method || 'GET';
      const body = init.body ? JSON.parse(init.body) : undefined;
      peticiones.push({ ruta, metodo, body, headers: init.headers });
      const respuesta = (datos: any, status = 200) => ({
        ok: status >= 200 && status < 300,
        status,
        text: async () => (datos === undefined ? '' : JSON.stringify(datos)),
      });
      if (ruta === '/api/v1/claim' && metodo === 'GET') {
        return respuesta({ isClaimed: reclamado });
      }
      if (ruta === '/api/v1/claim' && metodo === 'POST') {
        reclamado = true;
        return respuesta({ email: init.headers['X-Komga-Email'] });
      }
      if (ruta === '/api/v1/libraries' && metodo === 'GET') {
        return respuesta([]);
      }
      if (ruta === '/api/v1/libraries' && metodo === 'POST') {
        return respuesta({ id: 'lib-1' });
      }
      if (ruta === '/api/v1/libraries/lib-1/scan' && metodo === 'POST') {
        return respuesta(undefined, 202);
      }
      if (ruta.startsWith('/api/v1/books?') && metodo === 'GET') {
        return respuesta({ content: librosApi, totalElements: librosApi.length });
      }
      if (ruta === '/api/v1/series?page=0&size=200' && metodo === 'GET') {
        return respuesta({ content: seriesApi });
      }
      if (ruta.endsWith('/metadata') && metodo === 'PATCH') {
        return respuesta(undefined, 204);
      }
      if (ruta === '/api/v1/readlists' && metodo === 'POST') {
        return respuesta({ id: `guia-${body.name}` });
      }
      if (ruta.includes('/read-progress') && metodo === 'PATCH') {
        return respuesta(undefined, 204);
      }
      throw new Error(`Peticion inesperada: ${metodo} ${ruta}`);
    };
    const pausas: number[] = [];
    const resultado = await komga.poblarKomga(
      'http://komga.test',
      catalogoModulo.USUARIO,
      catalogoModulo.BIBLIOTECA,
      catalogo,
      {
        fetchImpl,
        sleep: async (ms: number) => {
          pausas.push(ms);
        },
      },
    );

    expect(resultado.libraryId).toBe('lib-1');
    expect(resultado.series).toBe(5);
    expect(resultado.libros).toBe(110);
    expect(resultado.guias.map((guia: any) => guia.nombre)).toEqual([
      'Evento: La gran marea',
      'Personaje: El faro de Mara',
      'Etapa: La ruta del norte',
    ]);
    expect(resultado.guias[2].total).toBe(100);
    expect(resultado.progreso.map((entrada: any) => entrada.clave)).toEqual([
      'Noche de faros#1',
      'Los guardianes del faro#1',
      'Los guardianes del faro#2',
    ]);
    expect(pausas).toEqual([1200, 1200]);

    const reclamo = peticiones.find(p => p.ruta === '/api/v1/claim' && p.metodo === 'POST');
    expect(reclamo.headers['X-Komga-Email']).toBe('lector@bunker616.test');
    expect(reclamo.headers['X-Komga-Password']).toBe('clave-de-pruebas-616');
    const biblioteca = peticiones.find(p => p.ruta === '/api/v1/libraries' && p.metodo === 'POST');
    expect(biblioteca.body.oneshotsDirectory).toBe('oneshots');
    expect(biblioteca.body.root).toBe('/data/comics');
    const auth = peticiones.find(p => p.ruta.startsWith('/api/v1/books?'));
    expect(auth.headers.Authorization).toMatch(/^Basic /);
    expect(auth.headers.Authorization).not.toContain('clave-de-pruebas-616');

    const progresos = peticiones
      .filter(p => p.ruta.endsWith('/read-progress') && p.metodo === 'PATCH')
      .map(p => p.body);
    expect(progresos).toEqual([
      { page: 6, completed: true },
      { page: 10, completed: true },
      { page: 4, completed: false },
    ]);
    const notables = peticiones.filter(p => p.ruta.endsWith('/metadata'));
    expect(notables).toHaveLength(2);
    expect(notables[0].body.notableEntities.some((e: any) => e.kind === 'issue')).toBe(true);
  });
});

describe('resumen de la ejecución', () => {
  it('lee el JUnit de Maestro y escribe qué recorrido y paso fallaron', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
      <testsuites>
        <testsuite name="Pruebas" tests="2" failures="1">
          <testcase id="entrar" name="entrar" classname="entrar" time="12.34" status="SUCCESS"/>
          <testcase id="inicio" name="inicio" classname="inicio" time="8.5" status="ERROR">
            <failure>No visible element found: texto &amp; esperado</failure>
          </testcase>
        </testsuite>
      </testsuites>`;
    const casos = resumen.parsearJunit(xml);
    expect(casos).toEqual([
      expect.objectContaining({ name: 'entrar', status: 'SUCCESS', time: '12.34' }),
      expect.objectContaining({
        name: 'inicio',
        status: 'ERROR',
        failure: 'No visible element found: texto & esperado',
      }),
    ]);
    const falloPaso = resumen.buscarFalloEnCommands([
      {
        command: { assertConditionCommand: { label: 'Comprobar Guías de lectura' } },
        metadata: { status: 'FAILED', error: { message: 'No visible element found' } },
      },
    ]);
    expect(falloPaso).toEqual({
      etiqueta: 'Comprobar Guías de lectura',
      error: 'No visible element found',
    });
    const markdown = resumen.generarResumen({
      casos,
      fallos: { inicio: falloPaso },
      capturas: ['01-entrar-formulario.png'],
      hayLogcat: true,
    });
    expect(markdown).toContain('## Pruebas de la app');
    expect(markdown).toContain('1 de 2 recorridos con fallo');
    expect(markdown).toContain('| entrar | ✅ bien | 12.3 s |');
    expect(markdown).toContain('**inicio** en el paso «Comprobar Guías de lectura»');
    expect(markdown).toContain('`01-entrar-formulario.png`');
    expect(markdown).toContain('`pruebas/salida/logcat.txt`');
  });

  it('avisa cuando no hay resultados de Maestro', () => {
    expect(resumen.parsearJunit('')).toEqual([]);
    const markdown = resumen.generarResumen({ casos: [] });
    expect(markdown).toContain('No hay resultados de Maestro');
  });

  it('junta los JUnit de varias partes, sus capturas y sus registros', () => {
    const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'bunker-pruebas-'));
    try {
      const escribir = (ruta: string, contenido: string) => {
        const destino = path.join(raiz, ruta);
        fs.mkdirSync(path.dirname(destino), { recursive: true });
        fs.writeFileSync(destino, contenido, 'utf8');
      };
      escribir(
        'pruebas/partes/pruebas-parte-1/junit/entrar.xml',
        `<testsuites><testsuite tests="1"><testcase name="entrar" time="12.3" status="SUCCESS"/></testsuite></testsuites>`,
      );
      escribir(
        'pruebas/partes/pruebas-parte-1/resultados/2026-12-24_170000/entrar/takeScreenshot/01-entrar-formulario.png',
        'png-1',
      );
      escribir('pruebas/partes/pruebas-parte-1/maestro.txt', 'Parte uno ok');
      escribir('pruebas/partes/pruebas-parte-1/logcat.txt', 'logcat uno');
      escribir(
        'pruebas/partes/pruebas-parte-2/junit/inicio-guias.xml',
        `<testsuites><testsuite tests="1"><testcase name="inicio-guias" time="40" status="SUCCESS"/></testsuite></testsuites>`,
      );
      escribir(
        'pruebas/partes/pruebas-parte-2/resultados/2026-12-24_170000/inicio-guias/takeScreenshot/03-inicio-guias.png',
        'png-2',
      );
      escribir('pruebas/partes/pruebas-parte-2/maestro.txt', 'Parte dos ok');
      escribir('pruebas/partes/pruebas-parte-2/logcat.txt', 'logcat dos');

      const resultado = resumen.ejecutarResumen({
        raiz,
        partesEsperadas: [1, 2],
        resultadoCompilar: 'success',
        resultadoProbar: 'success',
      });

      expect(resultado.ok).toBe(true);
      expect(resultado.casos.map((caso: any) => caso.name)).toEqual(['entrar', 'inicio-guias']);
      expect(resultado.capturas).toEqual(['01-entrar-formulario.png', '03-inicio-guias.png']);
      expect(fs.readFileSync(path.join(raiz, 'capturas', '01-entrar-formulario.png'), 'utf8')).toBe('png-1');
      expect(fs.readFileSync(path.join(raiz, 'pruebas', 'salida', 'maestro.txt'), 'utf8')).toContain(
        'Parte uno ok',
      );
      expect(fs.readFileSync(path.join(raiz, 'pruebas', 'salida', 'logcat.txt'), 'utf8')).toContain(
        'logcat dos',
      );
      expect(resultado.markdown).toContain('✅ **2 de 2 recorridos bien.**');
      expect(resultado.markdown).toContain('- Parte 1: 1 de 1 recorridos, ✅ bien');
      expect(resultado.markdown).toContain('- Parte 2: 1 de 1 recorridos, ✅ bien');
      expect(resultado.markdown).toContain('`pruebas/partes/`');
    } finally {
      fs.rmSync(raiz, { recursive: true, force: true });
    }
  });

  it('apunta el paso fallido y se pone en rojo si falta una parte o no da resultados', () => {
    const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'bunker-pruebas-'));
    try {
      const escribir = (ruta: string, contenido: string) => {
        const destino = path.join(raiz, ruta);
        fs.mkdirSync(path.dirname(destino), { recursive: true });
        fs.writeFileSync(destino, contenido, 'utf8');
      };
      escribir(
        'pruebas/partes/pruebas-parte-1/junit/inicio-guias.xml',
        `<testsuites><testsuite tests="1"><testcase name="inicio-guias" time="40" status="ERROR"><failure>No visible element found</failure></testcase></testsuite></testsuites>`,
      );
      escribir(
        'pruebas/partes/pruebas-parte-1/resultados/2026-12-24_170000/inicio-guias/commands.json',
        JSON.stringify([
          {
            command: { assertConditionCommand: { label: 'Ver la segunda guía' } },
            metadata: { status: 'FAILED', error: { message: 'No visible element found' } },
          },
        ]),
      );

      const resultado = resumen.ejecutarResumen({
        raiz,
        partesEsperadas: [1, 3],
        resultadoCompilar: 'success',
        resultadoProbar: 'failure',
      });

      expect(resultado.ok).toBe(false);
      expect(resultado.partesSinResultados).toEqual([3]);
      expect(resultado.markdown).toContain('1 de 1 recorridos con fallo');
      expect(resultado.markdown).toContain('sin resultados de la parte 3');
      expect(resultado.markdown).toContain('**inicio-guias** en el paso «Ver la segunda guía»');
      expect(resultado.markdown).toContain('- Parte 3: ❌ sin resultados');
    } finally {
      fs.rmSync(raiz, { recursive: true, force: true });
    }
  });

  it('lee las partes esperadas del entorno con espacios o comas', () => {
    expect(resumen.parsearPartesEsperadas('1, 2')).toEqual([1, 2]);
    expect(resumen.parsearPartesEsperadas('1 2')).toEqual([1, 2]);
    expect(resumen.parsearPartesEsperadas('')).toBeUndefined();
    expect(resumen.parsearPartesEsperadas('uno')).toBeUndefined();
  });
});
