import axios, { AxiosInstance } from 'axios';
import { ServerCredentials } from '../types/komga';
import { encodeBase64 } from '../utils/base64';

export function getAuthHeader(credentials: ServerCredentials): string {
  return `Basic ${encodeBase64(`${credentials.email}:${credentials.password}`)}`;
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
      Authorization: getAuthHeader(credentials),
      Accept: 'application/json',
    },
    // Las descargas de páginas tienen su propio tiempo límite más largo; la
    // API no debe tardar tanto en dar el servidor por caído.
    timeout: 5000,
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
