import { useEffect, useState } from 'react';
import { isAxiosError, AxiosInstance } from 'axios';

// Tiempo límite para saber si un servidor responde, con margen para un móvil
// lento o un servidor que despierta, sin esperar al tiempo límite de la API.
export const SERVER_PROBE_TIMEOUT_MS = 5000;

// Mientras el servidor está caído se vuelve a probar cada poco en primer plano.
export const SERVER_RECHECK_INTERVAL_MS = 10_000;

// Un proxy delante de Komga puede responder 502/503/504 cuando Komga está
// apagado: para la app eso es servidor caído, no un servidor disponible.
const DOWN_HTTP_STATUSES = new Set([502, 503, 504]);

type ServerProbe = () => Promise<boolean>;

let serverDown = false;
let activeApi: AxiosInstance | null = null;
let activeProbe: ServerProbe | null = null;
let verifyToken = 0;
let verifying = false;
const listeners = new Set<(down: boolean) => void>();

function setServerDown(value: boolean) {
  if (serverDown === value) {
    return;
  }
  serverDown = value;
  listeners.forEach(listener => listener(value));
}

function invalidateVerification() {
  verifyToken += 1;
  verifying = false;
}

function startProbe() {
  const api = activeApi;
  const probe = activeProbe;
  if ((!api && !probe) || verifying) {
    return;
  }
  verifying = true;
  const token = ++verifyToken;
  const check = probe ? probe() : checkServerReachable(api as AxiosInstance);
  check
    .catch(() => false)
    .then(reachable => {
      if (token !== verifyToken) {
        return;
      }
      verifying = false;
      setServerDown(!reachable);
    });
}

// El estado es del servidor activo: al cambiar o editar el servidor se
// descarta el anterior y se comprueba la nueva dirección sin esperar a que
// una consulta agote su tiempo límite. `probe` permite que quien conoce las
// dos direcciones del perfil elija la que responde (#93); sin él se comprueba
// la dirección de `api` como hasta ahora.
export function setActiveServer(api: AxiosInstance | null, probe: ServerProbe | null = null) {
  if (api === activeApi && probe === activeProbe) {
    return;
  }
  activeApi = api;
  activeProbe = probe;
  invalidateVerification();
  setServerDown(false);
  startProbe();
}

// Vuelve a comprobar el servidor activo (por ejemplo, al volver a primer
// plano con dos direcciones para recuperar la principal si ya responde).
export function recheckServer() {
  startProbe();
}

// ¿Responde esta dirección? Sirve para confirmar un fallo suelto antes de dar
// el servidor por caído y se puede reutilizar con una dirección alternativa
// (#93). Cualquier respuesta HTTP salvo 502/503/504 significa que el servidor
// responde, aunque sea un 401 o un error de la API; un fallo de red o el
// tiempo agotado, no.
export async function checkServerReachable(
  api: AxiosInstance,
  timeoutMs = SERVER_PROBE_TIMEOUT_MS,
): Promise<boolean> {
  try {
    const response = await api.get('/api/v2/users/me', {
      timeout: timeoutMs,
      validateStatus: () => true,
    });
    return !DOWN_HTTP_STATUSES.has(response.status);
  } catch (error) {
    if (isAxiosError(error) && error.response) {
      return !DOWN_HTTP_STATUSES.has(error.response.status);
    }
    return false;
  }
}

// Un error sin respuesta del servidor o un 502/503/504 es un fallo de red o
// de proxy, no un error de la API.
export function isServerDownError(error: unknown): boolean {
  if (!isAxiosError(error)) {
    return false;
  }
  if (!error.response) {
    return true;
  }
  return DOWN_HTTP_STATUSES.has(error.response.status);
}

function confirmServerDown() {
  if (!activeApi || serverDown) {
    return;
  }
  startProbe();
}

export function reportQueryResult(error: unknown | null) {
  if (error === null) {
    invalidateVerification();
    setServerDown(false);
    return;
  }
  if (isServerDownError(error)) {
    confirmServerDown();
    return;
  }
  if (isAxiosError(error) && error.response) {
    // Cualquier otra respuesta (401, 404, 500…) significa que el servidor responde.
    invalidateVerification();
    setServerDown(false);
  }
}

export function reportServerReachable() {
  invalidateVerification();
  setServerDown(false);
}

export function reportServerUnreachable() {
  invalidateVerification();
  setServerDown(true);
}

export function useServerDown(): boolean {
  const [down, setDown] = useState(serverDown);
  useEffect(() => {
    listeners.add(setDown);
    return () => {
      listeners.delete(setDown);
    };
  }, []);
  return down;
}
