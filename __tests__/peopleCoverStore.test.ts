const mockStore = new Map<string, string>();
const mockFiles = new Set<string>();
let mockPickerResult: any = {
  didCancel: false,
  assets: [{ base64: 'abc', type: 'image/jpeg' }],
};

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (key: string) => (mockStore.has(key) ? mockStore.get(key)! : null)),
    setItem: jest.fn(async (key: string, value: string) => {
      mockStore.set(key, value);
    }),
    removeItem: jest.fn(async (key: string) => {
      mockStore.delete(key);
    }),
  },
}));

jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(async () => mockPickerResult),
}));

jest.mock('react-native-blob-util', () => ({
  __esModule: true,
  default: {
    fs: {
      dirs: { DocumentDir: '/docs' },
      exists: jest.fn(async (path: string) => mockFiles.has(path)),
      mkdir: jest.fn(async () => undefined),
      writeFile: jest.fn(async (path: string) => {
        mockFiles.add(path);
      }),
      unlink: jest.fn(async (path: string) => {
        mockFiles.delete(path);
      }),
    },
  },
}));

import { launchImageLibrary } from 'react-native-image-picker';
import RNBlobUtil from 'react-native-blob-util';
import {
  customPersonCoverUri,
  hasCustomPersonCover,
  loadCustomPersonCovers,
  PEOPLE_COVERS_KEY,
  personCoverKey,
  pickCustomPersonCover,
  removeCustomPersonCover,
} from '../src/features/people/peopleCoverStore';
import { BACKUP_KEYS } from '../src/features/settings/backup';

describe('imágenes de personajes y autores', () => {
  beforeEach(() => {
    mockStore.clear();
    mockFiles.clear();
    mockPickerResult = {
      didCancel: false,
      assets: [{ base64: 'abc', type: 'image/jpeg' }],
    };
    (launchImageLibrary as jest.Mock).mockClear();
    (RNBlobUtil.fs.writeFile as jest.Mock).mockClear();
    (RNBlobUtil.fs.unlink as jest.Mock).mockClear();
  });

  it('usa una clave nueva que entra en la copia de seguridad', async () => {
    expect(PEOPLE_COVERS_KEY).toBe('bunker616.customPeopleCovers');
    expect(BACKUP_KEYS).toContain(PEOPLE_COVERS_KEY);
    expect(PEOPLE_COVERS_KEY).not.toBe('bunker616.customCovers');
  });

  it('empieza vacío y tolera una clave corrupta o una imagen borrada', async () => {
    await loadCustomPersonCovers();
    expect(hasCustomPersonCover(personCoverKey('character', 'La Zarpa'))).toBe(false);
    expect(customPersonCoverUri(personCoverKey('character', 'La Zarpa'))).toBeUndefined();

    mockStore.set(PEOPLE_COVERS_KEY, '{roto');
    await loadCustomPersonCovers();
    expect(hasCustomPersonCover(personCoverKey('author', 'Ana Rius'))).toBe(false);

    mockStore.set(
      PEOPLE_COVERS_KEY,
      JSON.stringify({ 'character:la zarpa': '/docs/covers/perdida.jpg' }),
    );
    await loadCustomPersonCovers();
    expect(hasCustomPersonCover('character:la zarpa')).toBe(false);
  });

  it('guarda la imagen elegida en la clave nueva y la quita al pedirlo', async () => {
    await loadCustomPersonCovers();
    const key = personCoverKey('character', '  La Zarpa ');
    expect(key).toBe('character:la zarpa');

    expect(await pickCustomPersonCover(key)).toBe(true);
    expect(launchImageLibrary).toHaveBeenCalledTimes(1);
    expect(hasCustomPersonCover(key)).toBe(true);
    expect(customPersonCoverUri(key)).toMatch(/^file:\/\/\/docs\/covers\/person-character-la-zarpa-/);
    const stored = JSON.parse(mockStore.get(PEOPLE_COVERS_KEY)!);
    expect(Object.keys(stored)).toEqual([key]);
    expect(mockStore.has('bunker616.customCovers')).toBe(false);

    await loadCustomPersonCovers();
    expect(hasCustomPersonCover(key)).toBe(true);

    const previousPath = Object.values(stored)[0] as string;
    await removeCustomPersonCover(key);
    expect(hasCustomPersonCover(key)).toBe(false);
    expect(mockFiles.has(previousPath)).toBe(false);
    expect(JSON.parse(mockStore.get(PEOPLE_COVERS_KEY)!)).toEqual({});
  });

  it('devuelve false si se cancela el selector y no guarda nada', async () => {
    mockPickerResult = { didCancel: true };
    const key = personCoverKey('author', 'Ana Rius');
    expect(await pickCustomPersonCover(key)).toBe(false);
    expect(hasCustomPersonCover(key)).toBe(false);
    expect(mockStore.has(PEOPLE_COVERS_KEY)).toBe(false);
  });
});
