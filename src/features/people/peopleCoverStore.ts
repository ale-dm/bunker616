import AsyncStorage from '@react-native-async-storage/async-storage';
import { launchImageLibrary } from 'react-native-image-picker';
import RNBlobUtil from 'react-native-blob-util';

// Clave nueva de #121: imágenes elegidas para personajes y autores. No se
// mezcla con `bunker616.customCovers`, que guarda las de las series.
export const PEOPLE_COVERS_KEY = 'bunker616.customPeopleCovers';
const COVER_DIR = `${RNBlobUtil.fs.dirs.DocumentDir}/covers`;

const covers = new Map<string, string>();

export function personCoverKey(kind: 'character' | 'author', name: string): string {
  return `${kind}:${name.trim().toLocaleLowerCase()}`;
}

async function persist() {
  await AsyncStorage.setItem(PEOPLE_COVERS_KEY, JSON.stringify(Object.fromEntries(covers)));
}

export async function loadCustomPersonCovers(): Promise<void> {
  const raw = await AsyncStorage.getItem(PEOPLE_COVERS_KEY);
  let saved: Record<string, string> = {};
  try {
    saved = raw ? JSON.parse(raw) : {};
  } catch {
    saved = {};
  }
  covers.clear();
  for (const [key, path] of Object.entries(saved)) {
    if (typeof path === 'string' && (await RNBlobUtil.fs.exists(path))) {
      covers.set(key, path);
    }
  }
}

export function hasCustomPersonCover(key: string): boolean {
  return covers.has(key);
}

export function customPersonCoverUri(key: string): string | undefined {
  const path = covers.get(key);
  return path ? `file://${path}` : undefined;
}

function safeFileName(key: string): string {
  const slug = key
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return slug || 'persona';
}

// Devuelve false si el usuario canceló el selector.
export async function pickCustomPersonCover(key: string): Promise<boolean> {
  const result = await launchImageLibrary({
    mediaType: 'photo',
    selectionLimit: 1,
    includeBase64: true,
    maxWidth: 800,
    maxHeight: 1200,
    quality: 0.8,
  });
  if (result.didCancel) {
    return false;
  }
  if (result.errorCode) {
    throw new Error(result.errorMessage ?? 'No se pudo abrir la galería');
  }
  const asset = result.assets?.[0];
  if (!asset?.base64) {
    throw new Error('No se pudo leer la imagen seleccionada');
  }
  const extension = asset.type === 'image/png' ? 'png' : 'jpg';
  await RNBlobUtil.fs.mkdir(COVER_DIR).catch(() => undefined);
  const path = `${COVER_DIR}/person-${safeFileName(key)}-${Date.now()}.${extension}`;
  await RNBlobUtil.fs.writeFile(path, asset.base64, 'base64');

  const previous = covers.get(key);
  covers.set(key, path);
  await persist();
  if (previous) {
    await RNBlobUtil.fs.unlink(previous).catch(() => undefined);
  }
  return true;
}

export async function removeCustomPersonCover(key: string): Promise<void> {
  const path = covers.get(key);
  if (!path) {
    return;
  }
  covers.delete(key);
  await persist();
  await RNBlobUtil.fs.unlink(path).catch(() => undefined);
}
