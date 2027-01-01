import { createApiClient, normalizeBaseUrl } from '@shared/api/client';
import { getCurrentUser } from '@shared/api/komga';
import { checkKomgaHealth } from '@features/network/serverAddress';
import { ServerCredentials, UserInfo } from '@shared/types/komga';
import { getLoginErrorMessage, ServerAddressError } from './credentials';

export interface ValidatedServer {
  credentials: ServerCredentials;
  accountEmail?: string;
  accountUserId?: string;
}

export type UserFetcher = (
  credentials: ServerCredentials,
  baseUrl: string,
) => Promise<UserInfo>;

async function defaultFetchUser(
  credentials: ServerCredentials,
  baseUrl: string,
): Promise<UserInfo> {
  return getCurrentUser(createApiClient({ ...credentials, baseUrl }));
}

export function prepareAlternativeUrl(baseUrl: string, altBaseUrl?: string): string | undefined {
  const alt = altBaseUrl?.trim();
  if (!alt) {
    return undefined;
  }
  if (normalizeBaseUrl(alt) === normalizeBaseUrl(baseUrl)) {
    throw new ServerAddressError('La dirección alternativa es igual a la principal.');
  }
  return alt;
}

function cleanCredentials(credentials: ServerCredentials, alt?: string): ServerCredentials {
  const clean: ServerCredentials = { ...credentials, baseUrl: credentials.baseUrl.trim() };
  if (alt) {
    clean.altBaseUrl = alt;
  } else {
    delete clean.altBaseUrl;
  }
  return clean;
}

function authTypeOf(credentials: ServerCredentials): 'basic' | 'apiKey' {
  return credentials.authType === 'apiKey' ? 'apiKey' : 'basic';
}

function hasUserId(user: UserInfo | null | undefined): user is UserInfo {
  return !!user && typeof user.id === 'string' && user.id.length > 0;
}

/**
 * Valida las credenciales contra Komga antes de guardar. Sin dirección
 * alternativa se comporta como siempre (un solo `getCurrentUser`). Con ella,
 * comprueba primero la salud de las dos sin credenciales (la misma ruta que
 * se exige en marcha), inicia sesión en las dos y exige el mismo usuario; si
 * una falla, el error dice cuál y por qué, sin incluir credenciales.
 */
export async function validateServerForSave(
  credentials: ServerCredentials,
  fetchUser: UserFetcher = defaultFetchUser,
  healthCheck: (baseUrl: string) => Promise<boolean> = checkKomgaHealth,
): Promise<ValidatedServer> {
  const baseUrl = credentials.baseUrl.trim();
  const alt = prepareAlternativeUrl(baseUrl, credentials.altBaseUrl);
  const clean = cleanCredentials(credentials, alt);
  const authType = authTypeOf(credentials);

  if (!alt) {
    const user = await fetchUser(clean, baseUrl);
    return {
      credentials: clean,
      accountEmail: user?.email?.trim() || undefined,
      accountUserId: hasUserId(user) ? user.id : undefined,
    };
  }

  // Las dos comprobaciones de salud se lanzan a la vez, pero si la principal
  // falla no se espera a la alternativa.
  const primaryHealth = healthCheck(baseUrl).catch(() => false);
  const altHealth = healthCheck(alt).catch(() => false);
  if (!(await primaryHealth)) {
    throw new ServerAddressError(
      'La dirección principal no responde o no parece un servidor Komga (no se pudo comprobar su salud). Revisa la URL.',
    );
  }
  if (!(await altHealth)) {
    throw new ServerAddressError(
      'La dirección alternativa no responde o no parece un servidor Komga (no se pudo comprobar su salud). Revisa la URL.',
    );
  }

  let primaryUser: UserInfo;
  try {
    primaryUser = await fetchUser(clean, baseUrl);
  } catch (error) {
    throw new ServerAddressError(
      `Dirección principal: ${getLoginErrorMessage(error, authType)}`,
    );
  }
  if (!hasUserId(primaryUser)) {
    throw new ServerAddressError(
      'La dirección principal no parece un servidor Komga. Revisa la URL.',
    );
  }

  let altUser: UserInfo;
  try {
    altUser = await fetchUser(clean, alt);
  } catch (error) {
    throw new ServerAddressError(
      `Dirección alternativa: ${getLoginErrorMessage(error, authType)}`,
    );
  }
  if (!hasUserId(altUser)) {
    throw new ServerAddressError(
      'La dirección alternativa no parece un servidor Komga. Revisa la URL.',
    );
  }

  if (altUser.id !== primaryUser.id) {
    throw new ServerAddressError(
      'La dirección alternativa no es del mismo servidor o usuario que la principal.',
    );
  }

  return {
    credentials: clean,
    accountEmail: primaryUser.email?.trim() || undefined,
    accountUserId: primaryUser.id,
  };
}
