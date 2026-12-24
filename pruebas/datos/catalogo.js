/* eslint-env node */
// Catálogo inventado para el Komga de prueba del flujo `pruebas-app.yml`.
// Nada de datos reales: ni portadas, ni editoriales, ni autores de verdad.

const USUARIO = {
  email: 'lector@bunker616.test',
  password: 'clave-de-pruebas-616',
};

const BIBLIOTECA = {
  nombre: 'Pruebas',
  raiz: '/data/comics',
  carpetaOneshots: 'oneshots',
};

const LONG_SERIES_COUNT = 100;

function numero(n) {
  return String(n);
}

function crearSerieNumeros(carpeta, etiqueta, cantidad, generador) {
  const libros = [];
  for (let i = 1; i <= cantidad; i += 1) {
    const datos = generador(i);
    libros.push({
      ...datos,
      clave: `${carpeta}#${i}`,
      archivo: `${carpeta} ${String(i).padStart(cantidad >= 100 ? 3 : 1, '0')}`,
      numero: numero(i),
    });
  }
  return {
    carpeta,
    nombre: carpeta,
    tipo: etiqueta === 'tomo' ? 'tomo' : 'numero',
    etiqueta,
    libros,
  };
}

function crearCatalogo() {
  const taller = crearSerieNumeros(
    'El taller del relojero',
    'grapa',
    3,
    i => ({
      titulo: i === 1 ? 'El taller del relojero' : i === 2 ? 'El reloj de bolsillo' : 'La cuerda del tiempo',
      paginas: 6,
      anio: 2024,
      mes: i + 1,
      dia: 10,
      guionista: 'Marta Vela',
      dibujante: 'Leo Prado',
      genero: 'Intriga',
      sinopsis:
        i === 1
          ? 'Una relojera inventada encuentra un mecanismo que nadie recuerda haber construido.'
          : 'Las piezas del reloj llevan a un taller que no aparece en los mapas.',
      personajes: i === 1 ? ['Mara', 'Tomas'] : ['Mara'],
      equipos: i === 1 ? ['Gremio de relojeros'] : undefined,
      lugares: i === 1 ? ['El taller'] : undefined,
      notables:
        i === 1
          ? [
              { kind: 'character', name: 'Mara' },
              { kind: 'character', name: 'Tomas' },
              { kind: 'team', name: 'Gremio de relojeros' },
              { kind: 'location', name: 'El taller' },
              { kind: 'issue', name: 'El taller del relojero 1' },
            ]
          : undefined,
    }),
  );

  const guardianes = crearSerieNumeros(
    'Los guardianes del faro',
    'tomo',
    3,
    i => ({
      titulo: i === 1 ? 'Los guardianes del faro' : i === 2 ? 'El faro de Mara' : 'La marea baja',
      paginas: 10,
      anio: 2025,
      mes: i + 2,
      dia: 15,
      guionista: 'Marta Vela',
      dibujante: 'Leo Prado',
      genero: 'Aventura',
      sinopsis:
        i === 1
          ? 'Tres guardianes inventados cuidan un faro que marca mareas imposibles.'
          : 'Mara descubre una señal en el faro que solo se ve cuando baja la marea.',
      personajes: i === 1 ? ['Mara', 'Tomas'] : ['Mara'],
      equipos: i === 1 ? ['Guardianes del faro'] : undefined,
      lugares: ['El faro'],
      notables:
        i === 1
          ? [
              { kind: 'character', name: 'Mara' },
              { kind: 'character', name: 'Tomas' },
              { kind: 'team', name: 'Guardianes del faro' },
              { kind: 'location', name: 'El faro' },
              { kind: 'issue', name: 'Los guardianes del faro 2' },
            ]
          : undefined,
    }),
  );

  const noche = crearSerieNumeros(
    'Noche de faros',
    'grapa',
    3,
    i => ({
      titulo: i === 1 ? 'El primer faro' : i === 2 ? 'Luces en la niebla' : 'El sello del puerto',
      paginas: 6,
      anio: 2023,
      mes: 6,
      dia: i + 1,
      guionista: 'Nuria Sal',
      dibujante: 'Leo Prado',
      genero: 'Misterio',
      sinopsis: 'Una guardacostas inventada sigue luces que aparecen en la niebla.',
    }),
  );

  const confin = crearSerieNumeros(
    'Cronicas del confin',
    'grapa',
    LONG_SERIES_COUNT,
    i => ({
      titulo: `Cronica ${i}`,
      paginas: 2,
      anio: 2022,
      mes: 1,
      dia: 1,
      guionista: 'Iker Mena',
      dibujante: 'Leo Prado',
      genero: 'Ciencia ficcion',
      sinopsis: `Capitulo inventado ${i} de una serie larga de prueba.`,
    }),
  );

  const bosque = {
    carpeta: BIBLIOTECA.carpetaOneshots,
    nombre: 'El bosque de hierro',
    tipo: 'oneshot',
    etiqueta: undefined,
    libros: [
      {
        clave: 'oneshot#El bosque de hierro',
        archivo: 'El bosque de hierro',
        titulo: 'El bosque de hierro',
        numero: undefined,
        paginas: 5,
        // Sin sinopsis ni autores a propósito: cubre ese caso del punto 2.
      },
    ],
  };

  const readlists = [
    {
      nombre: 'Evento: La gran marea',
      resumen: 'Guia inventada con un comic leido antiguo y el resto sin leer.',
      claves: ['Noche de faros#1', 'Noche de faros#2', 'Noche de faros#3'],
    },
    {
      nombre: 'Personaje: El faro de Mara',
      resumen: 'Guia inventada a medias: lo ultimo leido esta aqui.',
      claves: ['Los guardianes del faro#1', 'Los guardianes del faro#2', 'Los guardianes del faro#3'],
    },
    {
      nombre: 'Etapa: La ruta del norte',
      resumen: 'Guia larga inventada de cien comics.',
      claves: confin.libros.map(libro => libro.clave),
    },
  ];

  // El orden importa: las fechas de lectura de Komga se fijan al marcar el
  // progreso. La primera guia se lee antes y la segunda despues, para que
  // «Sigue con...» elija la de lo ultimo leido.
  const progreso = [
    { clave: 'Noche de faros#1', page: 6, completed: true, pausaMs: 1200 },
    { clave: 'Los guardianes del faro#1', page: 10, completed: true, pausaMs: 1200 },
    { clave: 'Los guardianes del faro#2', page: 4, completed: false, pausaMs: 0 },
  ];

  return {
    series: [taller, guardianes, noche, confin, bosque],
    readlists,
    progreso,
  };
}

function totalLibros(catalogo) {
  return catalogo.series.reduce((sum, serie) => sum + serie.libros.length, 0);
}

function buscarLibro(catalogo, clave) {
  for (const serie of catalogo.series) {
    const libro = serie.libros.find(candidato => candidato.clave === clave);
    if (libro) {
      return { serie, libro };
    }
  }
  return undefined;
}

function notableEntities(libro) {
  if (Array.isArray(libro.notables) && libro.notables.length > 0) {
    return libro.notables;
  }
  const entities = [];
  for (const name of libro.personajes ?? []) {
    entities.push({ kind: 'character', name });
  }
  for (const name of libro.equipos ?? []) {
    entities.push({ kind: 'team', name });
  }
  for (const name of libro.lugares ?? []) {
    entities.push({ kind: 'location', name });
  }
  return entities;
}

module.exports = {
  USUARIO,
  BIBLIOTECA,
  LONG_SERIES_COUNT,
  crearCatalogo,
  totalLibros,
  buscarLibro,
  notableEntities,
};
