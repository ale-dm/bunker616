import type { Book, NotableEntity, ReadList } from '../src/shared/types/komga';
import type { OfflineBookRecord } from '../src/features/offline/offlineStore';
import {
  buildGuideTypeGroups,
  collectDiscoveryPeople,
  dedupeAuthorNames,
  filterBooksByDownloaded,
  filterNotableCharacters,
  filterOfflineRecordsByTerm,
  filterSeriesByDownloaded,
  getDownloadedIds,
  getGuideCountLabel,
  getReadStatusForFilter,
  matchesOfflineTerm,
  toggleQuickFilter,
} from '../src/features/search/exploreData';

function book(
  id: string,
  entities: { kind: string; name: string }[] = [],
  authors: { name: string; role: string }[] = [],
): Book {
  return {
    id,
    seriesId: 's1',
    libraryId: 'lib1',
    name: id,
    number: 1,
    media: { status: 'READY', pagesCount: 24 },
    metadata: {
      title: id,
      number: '1',
      notableEntities: entities,
      authors,
    },
  };
}

function guide(id: string, name: string, bookIds: string[] = []): ReadList {
  return { id, name, ordered: false, bookIds };
}

function record(bookId: string, overrides: Partial<OfflineBookRecord> = {}): OfflineBookRecord {
  return {
    bookId,
    title: `Título ${bookId}`,
    pages: [],
    bytes: 10,
    downloadedAt: 1,
    ...overrides,
  };
}

describe('filtros rápidos de Explorar', () => {
  it('alterna el filtro y traduce el estado de lectura', () => {
    expect(toggleQuickFilter('', 'unread')).toBe('unread');
    expect(toggleQuickFilter('unread', 'unread')).toBe('');
    expect(toggleQuickFilter('unread', 'inprogress')).toBe('inprogress');
    expect(getReadStatusForFilter('unread')).toBe('UNREAD');
    expect(getReadStatusForFilter('inprogress')).toBe('IN_PROGRESS');
    expect(getReadStatusForFilter('downloaded')).toBeUndefined();
    expect(getReadStatusForFilter('')).toBeUndefined();
  });
});

describe('personajes y autores del descubrimiento', () => {
  it('cuenta cómics distintos por personaje permitido y por autor sin repetir papeles', () => {
    const books = [
      book(
        'b1',
        [
          { kind: 'character', name: 'La Zarpa' },
          { kind: 'character', name: 'La Zarpa' },
          { kind: 'team', name: 'Los Faros' },
          { kind: 'location', name: 'El Puerto' },
          { kind: 'issue', name: 'Serie Vol 1 #1' },
        ],
        [
          { name: 'Ana Rius', role: 'writer' },
          { name: 'Ana Rius', role: 'penciller' },
          { name: 'Leo Sanz', role: 'colorist' },
        ],
      ),
      book(
        'b2',
        [
          { kind: 'character', name: 'la zarpa' },
          { kind: 'character', name: 'Niebla 9' },
        ],
        [{ name: 'Leo Sanz', role: 'writer' }],
      ),
      book(
        'b3',
        [
          { kind: 'character', name: 'La Zarpa' },
          { kind: 'character', name: 'Niebla 9' },
        ],
        [
          { name: 'Ana Rius', role: 'writer' },
          { name: 'Leo Sanz', role: 'writer' },
        ],
      ),
    ];

    const result = collectDiscoveryPeople(books, 2);
    expect(result.characters.map(person => [person.name, person.kind, person.count])).toEqual([
      ['La Zarpa', 'character', 3],
      ['Niebla 9', 'character', 2],
    ]);
    expect(result.characters[0].coverBookId).toBe('b1');
    expect(result.authors.map(person => [person.name, person.count])).toEqual([
      ['Leo Sanz', 3],
      ['Ana Rius', 2],
    ]);
  });

  it('no devuelve nada con libros sin personajes ni autores', () => {
    expect(collectDiscoveryPeople([book('b1'), book('b2')])).toEqual({
      characters: [],
      authors: [],
    });
  });
});

describe('resultados de búsqueda de personajes y autores', () => {
  it('solo deja personajes, equipos y lugares, sin repetir y con límite', () => {
    const entities: NotableEntity[] = [
      { kind: 'character', name: 'La Zarpa' },
      { kind: 'character', name: 'la zarpa' },
      { kind: 'issue', name: 'Serie Vol 1 #1' },
      { kind: 'team', name: 'Los Faros' },
      { kind: 'location', name: 'El Puerto' },
      { kind: 'character', name: 'Niebla 9' },
    ];
    expect(filterNotableCharacters(entities, 2)).toEqual([
      { name: 'La Zarpa', kind: 'character' },
      { name: 'Los Faros', kind: 'team' },
    ]);
  });

  it('quita autores repetidos aunque cambie mayúsculas y recorta espacios', () => {
    expect(
      dedupeAuthorNames(
        [
          { name: ' Ana Rius ' },
          { name: 'ana rius' },
          { name: '' },
          { name: 'Leo Sanz' },
        ],
        12,
      ),
    ).toEqual(['Ana Rius', 'Leo Sanz']);
  });
});

describe('guías por tipo', () => {
  it('agrupa por tipo en orden, cuenta y toma hasta tres portadas', () => {
    const groups = buildGuideTypeGroups([
      guide('g1', 'Evento: La noche sin luz', ['b1', 'b2']),
      guide('g2', 'Época - Los ochenta', ['b3']),
      guide('g3', 'evento La caída', ['b2', 'b4', 'b5', 'b6']),
      guide('g4', 'Guía sin tipo', ['b7']),
      guide('g5', 'Personaje: del barrio', ['b8']),
    ]);
    expect(groups.map(group => [group.type, group.label, group.count, group.countLabel])).toEqual([
      ['Evento', 'Eventos', 2, '2 guías'],
      ['Personaje', 'Personajes', 1, '1 guía'],
      ['Época', 'Épocas', 1, '1 guía'],
    ]);
    expect(groups[0].coverBookIds).toEqual(['b1', 'b2', 'b4']);
    expect(getGuideCountLabel(0)).toBe('0 guías');
  });

  it('sin guías con tipo no devuelve grupos', () => {
    expect(buildGuideTypeGroups([guide('g1', 'Mi lista', ['b1'])])).toEqual([]);
    expect(buildGuideTypeGroups([])).toEqual([]);
  });
});

describe('descargas en Explorar', () => {
  it('filtra series y cómics por lo descargado y respeta el límite', () => {
    const records = [
      record('b1', { seriesId: 's1' }),
      record('b2', { seriesId: 's2' }),
    ];
    const ids = getDownloadedIds(records);
    expect(Array.from(ids.bookIds)).toEqual(['b1', 'b2']);
    expect(Array.from(ids.seriesIds)).toEqual(['s1', 's2']);
    expect(
      filterBooksByDownloaded(
        [{ id: 'b1' }, { id: 'b3' }, { id: 'b2' }],
        ids,
        1,
      ).map(item => item.id),
    ).toEqual(['b1']);
    expect(
      filterSeriesByDownloaded(
        [{ id: 's1' }, { id: 's3' }, { id: 's2' }],
        ids,
      ).map(item => item.id),
    ).toEqual(['s1', 's2']);
  });

  it('busca en las descargas sin mayúsculas ni tildes y por serie o número', () => {
    const records = [
      record('b1', { title: 'La Zarpa', seriesTitle: 'La Zarpa', number: '2' }),
      record('b2', { title: 'Faro Negro', seriesTitle: 'Faro Negro', number: '1' }),
    ];
    expect(matchesOfflineTerm(records[0], 'zarpa')).toBe(true);
    expect(matchesOfflineTerm(records[0], 'ZÁRPA')).toBe(true);
    expect(matchesOfflineTerm(records[1], 'faro')).toBe(true);
    expect(matchesOfflineTerm(records[1], '2')).toBe(false);
    expect(filterOfflineRecordsByTerm(records, 'faro').map(item => item.bookId)).toEqual(['b2']);
    expect(filterOfflineRecordsByTerm(records, '   ')).toHaveLength(2);
  });
});
