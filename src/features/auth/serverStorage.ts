import * as Keychain from 'react-native-keychain';
import { ServerProfile } from '@shared/types/komga';

// Los perfiles (incluidas las contraseñas y las claves de API) se guardan
// todos juntos como un único valor JSON en el Keychain; cuál es el activo es
// un dato no sensible y vive en AsyncStorage.
export const SERVERS_KEYCHAIN_SERVICE = 'bunker616.servers';

export function parseStoredServers(raw: string): ServerProfile[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ServerProfile[]) : [];
  } catch {
    return [];
  }
}

export async function readStoredServers(): Promise<ServerProfile[]> {
  const stored = await Keychain.getGenericPassword({ service: SERVERS_KEYCHAIN_SERVICE });
  if (!stored) {
    return [];
  }
  return parseStoredServers(stored.password);
}

export async function writeStoredServers(servers: ServerProfile[]): Promise<void> {
  if (servers.length === 0) {
    await Keychain.resetGenericPassword({ service: SERVERS_KEYCHAIN_SERVICE });
    return;
  }
  await Keychain.setGenericPassword('bunker616', JSON.stringify(servers), {
    service: SERVERS_KEYCHAIN_SERVICE,
  });
}
