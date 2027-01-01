import type { ServerAuthType } from '@shared/types/komga';

export interface AccountLabelSource {
  authType?: ServerAuthType;
  email?: string;
  accountEmail?: string;
}

// Komga no admite espacios ni saltos de línea en las claves de API; al pegar
// desde el portapapeles suelen venir con espacios o un salto al final.
export function normalizeApiKey(value: string): string {
  return value.replace(/\s+/g, '');
}

export function getServerAccountLabel(server: AccountLabelSource): string {
  if (server.authType === 'apiKey') {
    const email = server.accountEmail?.trim();
    return email ? `${email} · Clave de API` : 'Clave de API';
  }
  return server.email ?? '';
}

// Error de validación de las direcciones del servidor con un mensaje ya
// preparado para la persona; nunca lleva credenciales ni detalles del cliente.
export class ServerAddressError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ServerAddressError';
  }
}

// Mensajes fijos: nunca se incluye la clave, las cabeceras ni el error crudo
// del cliente HTTP.
export function getLoginErrorMessage(error: unknown, authType: ServerAuthType): string {
  if (error instanceof ServerAddressError) {
    return error.message;
  }
  const candidate = error as {
    response?: { status?: unknown };
    message?: unknown;
  } | null;
  const status = candidate?.response?.status;
  if (authType === 'apiKey') {
    if (status === 401 || status === 403) {
      return 'Clave de API rechazada. Revisa la clave o actualiza Komga a la 1.20 o posterior.';
    }
  } else if (status === 401) {
    return 'Usuario o contraseña incorrectos.';
  }
  if (status === undefined) {
    return 'No se pudo conectar con el servidor. Revisa la URL y la conexión.';
  }
  if (status === 404) {
    return 'La dirección no parece un servidor Komga. Revisa la URL.';
  }
  return 'El servidor respondió con un error. Inténtalo de nuevo.';
}
