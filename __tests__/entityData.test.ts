import { Book } from '../src/shared/types/komga';
import {
  collectNotableCharacters,
  getEntityBooksTitle,
  getEntityMetaLine,
  uniqueById,
} from '../src/shared/utils/entityData';

function makeBook(id: string, entities: Book['metadata']['notableEntities'] = []): Book {
  return {
    id,
    seriesId: 's1',
    libraryId: 'lib1',
    name: `Cómic ${id}`,
    number: 1,
    media: { status: 'READY', pagesCount: 24 },
    metadata: { title: `Cómic ${id}`, number: '1', notableEntities: entities },
  };
}

describe('datos de personajes y autores', () => {
  it('escribe la cuenta de cómics y leídos en singular y plural', () => {
    expect(getEntityMetaLine('character', 214, 32)).toBe('Sale en 214 cómics · 32 leídos');
    expect(getEntityMetaLine('character', 1, 1)).toBe('Sale en 1 cómic · 1 leído');
    expect(getEntityMetaLine('author', 12, 1)).toBe('Ha hecho 12 cómics · 1 leído');
    expect(getEntityMetaLine('author', 0, 0)).toBe('Ha hecho 0 cómics · 0 leídos');
    expect(getEntityMetaLine('character', 4)).toBe('Sale en 4 cómics');
  });

  it('junta personajes, equipos y lugares sin repetir y deja fuera los números', () => {
    const books = [
      makeBook('b1', [
        { kind: 'character', name: 'La Zarpa' },
        { kind: 'character', name: 'Niebla 9' },
        { kind: 'issue', name: '#1' },
      ]),
      makeBook('b2', [
        { kind: 'character', name: 'la zarpa' },
        { kind: 'team', name: 'La Zarpa' },
        { kind: 'location', name: 'El faro' },
      ]),
    ];
    expect(collectNotableCharacters(books)).toEqual([
      { kind: 'location', name: 'El faro' },
      { kind: 'character', name: 'La Zarpa' },
      { kind: 'team', name: 'La Zarpa' },
      { kind: 'character', name: 'Niebla 9' },
    ]);
  });

  it('quita libros repetidos entre páginas conservando el orden', () => {
    const books = [makeBook('b1'), makeBook('b2'), makeBook('b1')];
    expect(uniqueById(books).map(b => b.id)).toEqual(['b1', 'b2']);
  });

  it('nombra la sección de cómics según sea personaje o autor', () => {
    expect(getEntityBooksTitle('character')).toBe('También sale en');
    expect(getEntityBooksTitle('author')).toBe('Sus cómics');
  });
});
