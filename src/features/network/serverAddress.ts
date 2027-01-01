import axios, { isAxiosError } from 'axios';
import { createApiClient, normalizeBaseUrl } from '@shared/api/client';
import { getCurrentUser } from '@shared/api/komga';
import { ServerCredentials, ServerProfile } from '@shared/types/komga';
import { SERVER_PROBE_TIMEOUT_MS } from './serverStatus';

// Endpoint de salud de Spring Boot que Komga deja sin autenticación (lo
// comprueba SecurityConfiguration: `EndpointRequest.to(HealthEndpoint)` es
// `permitAll`). Sirve para saber que hay un Komga antes de mandar credenciales.
export const KOMGA_HEALTH_PATH = '/actuator/health';

export type ServerIdentityResult =
  | { status: 'ok'; userId: string }
  | { status: 'unauthorized' }
  | { status: 'mismatch' }
  | { status: 'notKomga' }
  | { status: 'unreachable' };

export interface ServerAddressDeps {
  health: (baseUrl: string) => Promise<boolean>;
  identity: (baseUrl: string) => Promise<ServerIdentityResult>;
}

export interface ServerAddressChoice {
  reachable: boolean;
  selectedUrl: string | null;
}

export function sameBaseUrl(a: string, b: string): boolean {
  return normalizeBaseUrl(a) === normalizeBaseUrl(b);
}

export function getServerAddresses(profile: ServerProfile): string[] {
  const primary = profile.baseUrl.trim();
  const alt = profile.altBaseUrl?.trim();
  if (!alt || sameBaseUrl(alt, primary)) {
    return [primary];
  }
  return [primary, alt];
}

// Comprobación sin credenciales: nunca lleva cabecera de autorización.
export async function checkKomgaHealth(
  baseUrl: string,
  timeoutMs = SERVER_PROBE_TIMEOUT_MS,
): Promise<boolean> {
  try {
    const response = await axios.get(`${normalizeBaseUrl(baseUrl)}${KOMGA_HEALTH_PATH}`, {
      timeout: timeoutMs,
      validateStatus: () => true,
      headers: { Accept: 'application/json' },
    });
    // Spring devuelve 503 con un JSON de salud cuando algo va mal (por
    // ejemplo, poco disco) aunque Komga siga siendo Komga.
    if (response.status !== 200 && response.status !== 503) {
      return false;
    }
    const data = response.data as { status?: unknown } | null;
    return (
      !!data &&
      typeof data === 'object' &&
      typeof data.status === 'string' &&
      data.status.length > 0
    );
  } catch {
    return false;
  }
}

// Segundo paso, ya con credenciales: Komga tiene que responder con el mismo
// usuario con el que se guardó el perfil. No usa el interceptor de 401, así
// que un aparato ajeno que rechace la sesión no la da por caducada.
export async function checkServerIdentity(
  credentials: ServerCredentials,
  baseUrl: string,
  expectedUserId?: string,
  timeoutMs = SERVER_PROBE_TIMEOUT_MS,
): Promise<ServerIdentityResult> {
  const api = createApiClient({ ...credentials, baseUrl });
  try {
    const user = await getCurrentUser(api, timeoutMs);
    if (!user || typeof user.id !== 'string' || !user.id) {
      return { status: 'notKomga' };
    }
    if (expectedUserId && user.id !== expectedUserId) {
      return { status: 'mismatch' };
    }
    return { status: 'ok', userId: user.id };
  } catch (error) {
    if (isAxiosError(error) && error.response) {
      const status = error.response.status;
      if (status === 401 || status === 403) {
        return { status: 'unauthorized' };
      }
    }
    return { status: 'unreachable' };
  }
}

/**
 * Decide qué dirección del perfil usar. Primero comprueba sin credenciales la
 * salud; solo manda credenciales a las que tienen un Komga. Si la principal
 * está sana y la identidad es correcta, devuelve sin esperar a la alternativa
 * (aunque su salud se haya lanzado en paralelo). Si ambas sirven, gana la
 * principal. Si la dirección actual responde 401 detrás de un Komga se
 * conserva (para que la sesión caducada la trate la API), pero nunca se cambia
 * a otra dirección por un 401.
 */
export async function chooseServerAddress(
  profile: ServerProfile,
  currentUrl: string,
  deps: Partial<ServerAddressDeps> = {},
): Promise<ServerAddressChoice> {
  const health =
    deps.health ?? ((url: string) => checkKomgaHealth(url));
  const identity =
    deps.identity ??
    ((url: string) =>
      checkServerIdentity(profile, url, profile.accountUserId));
  const addresses = getServerAddresses(profile);

  if (addresses.length === 1) {
    const ok = await health(addresses[0]).catch(() => false);
    if (!ok) {
      return { reachable: false, selectedUrl: null };
    }
    const result = await identity(addresses[0]).catch(
      (): ServerIdentityResult => ({ status: 'unreachable' }),
    );
    if (result.status === 'ok') {
      return { reachable: true, selectedUrl: addresses[0] };
    }
    return { reachable: result.status === 'unauthorized', selectedUrl: null };
  }

  const [primary, ...alternatives] = addresses;
  // La alternativa se pide en paralelo, pero no se espera si la principal ya
  // responde y es del mismo usuario (en casa la remota suele tardar o no
  // verse).
  const alternativeHealth = alternatives.map(url =>
    health(url).catch(() => false),
  );
  const primaryHealthy = await health(primary).catch(() => false);
  let currentUnauthorized = false;

  if (primaryHealthy) {
    const primaryIdentity = await identity(primary).catch(
      (): ServerIdentityResult => ({ status: 'unreachable' }),
    );
    if (primaryIdentity.status === 'ok') {
      return { reachable: true, selectedUrl: primary };
    }
    if (
      primaryIdentity.status === 'unauthorized' &&
      sameBaseUrl(primary, currentUrl)
    ) {
      currentUnauthorized = true;
    }
  }

  for (let index = 0; index < alternatives.length; index++) {
    const healthy = await alternativeHealth[index];
    if (!healthy) {
      continue;
    }
    const address = alternatives[index];
    const result = await identity(address).catch(
      (): ServerIdentityResult => ({ status: 'unreachable' }),
    );
    if (result.status === 'ok') {
      return { reachable: true, selectedUrl: address };
    }
    if (result.status === 'unauthorized' && sameBaseUrl(address, currentUrl)) {
      currentUnauthorized = true;
    }
  }
  if (currentUnauthorized) {
    return { reachable: true, selectedUrl: null };
  }
  return { reachable: false, selectedUrl: null };
}
