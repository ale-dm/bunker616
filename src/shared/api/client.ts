import axios, { AxiosInstance } from 'axios';
import { ServerCredentials } from '../types/komga';
import { encodeBase64 } from '../utils/base64';

/**
 * Cabeceras de autenticación de Komga. Único sitio que sabe si el perfil usa
 * usuario y contraseña (Basic) o una clave de API (`X-API-Key`, desde Komga
 * 1.20). No registrar nunca el resultado ni sus valores.
 */
export function getAuthHeaders(credentials: ServerCredentials): Record<string, string> {
  if (credentials.authType === 'apiKey') {
    return { 'X-API-Key': credentials.apiKey };
  }
  return {
    Authorization: `Basic ${encodeBase64(`${credentials.email}:${credentials.password}`)}`,
  };
}

export function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

export function createApiClient(
  credentials: ServerCredentials,
  onUnauthorized?: () => void,
): AxiosInstance {
  const api = axios.create({
    baseURL: normalizeBaseUrl(credentials.baseUrl),
    headers: {
      ...getAuthHeaders(credentials),
      Accept: 'application/json',
    },
    timeout: 15000,
  });

  if (onUnauthorized) {
    api.interceptors.response.use(
      response => response,
      error => {
        if (error?.response?.status === 401) {
          onUnauthorized();
        }
        return Promise.reject(error);
      },
    );
  }

  return api;
}
