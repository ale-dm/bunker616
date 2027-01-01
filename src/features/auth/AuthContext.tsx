import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AxiosInstance } from 'axios';
import { ServerCredentials, ServerProfile } from '@shared/types/komga';
import { createApiClient } from '@shared/api/client';
import {
  checkServerReachable,
  reportServerUnreachable,
} from '@features/network/serverStatus';
import {
  checkKomgaHealth,
  chooseServerAddress,
  sameBaseUrl,
} from '@features/network/serverAddress';
import { readStoredServers, writeStoredServers } from './serverStorage';
import { validateServerForSave } from './serverValidation';

// Los perfiles (incluidas las contraseñas y las claves de API) se guardan
// todos juntos como un único valor JSON en el Keychain; cuál es el activo es
// un dato no sensible y vive en AsyncStorage.
const ACTIVE_SERVER_KEY = 'bunker616.activeServerId';

type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

interface AuthContextValue {
  status: AuthStatus;
  servers: ServerProfile[];
  activeServer: ServerProfile | null;
  credentials: ServerProfile | null;
  api: AxiosInstance | null;
  error: string | null;
  sessionExpired: boolean;
  acknowledgeSessionExpired: () => void;
  probeServer: () => Promise<boolean>;
  addServer: (credentials: ServerCredentials) => Promise<void>;
  updateServer: (id: string, credentials: ServerCredentials) => Promise<void>;
  switchServer: (id: string) => Promise<void>;
  removeServer: (id: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function resolveActiveUrl(server: ServerProfile, candidate: string | null): string {
  if (candidate) {
    if (sameBaseUrl(candidate, server.baseUrl)) {
      return server.baseUrl;
    }
    if (server.altBaseUrl && sameBaseUrl(candidate, server.altBaseUrl)) {
      return server.altBaseUrl;
    }
  }
  return server.baseUrl;
}

// Al arrancar o cambiar de servidor con dos direcciones se elige la que
// responde antes de crear la API, para no mandar credenciales a una dirección
// sin saber antes que ahí hay un Komga. Sin alternativa se queda la principal.
async function initialUrlFor(server: ServerProfile): Promise<string> {
  if (!server.altBaseUrl) {
    return server.baseUrl;
  }
  try {
    const choice = await chooseServerAddress(server, server.baseUrl);
    if (choice.reachable && choice.selectedUrl) {
      return choice.selectedUrl;
    }
  } catch {
    // Si falla la comprobación se intenta la principal como siempre.
  }
  return server.baseUrl;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [servers, setServers] = useState<ServerProfile[]>([]);
  const [activeServerId, setActiveServerId] = useState<string | null>(null);
  const [activeUrl, setActiveUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);

  const serversRef = useRef<ServerProfile[]>([]);
  const activeServerIdRef = useRef<string | null>(null);
  const activeUrlRef = useRef<string | null>(null);
  const probeTokenRef = useRef(0);
  const epochRef = useRef(0);

  const acknowledgeSessionExpired = useCallback(() => setSessionExpired(false), []);

  const storedActiveServer = useMemo(
    () => servers.find(s => s.id === activeServerId) ?? null,
    [servers, activeServerId],
  );

  // Las pantallas, portadas, páginas, descargas y la API usan la dirección
  // que está respondiendo; el perfil guardado conserva siempre las dos
  // direcciones originales para editarlo sin intercambiarlas.
  const activeServer = useMemo(() => {
    if (!storedActiveServer) {
      return null;
    }
    return {
      ...storedActiveServer,
      baseUrl: resolveActiveUrl(storedActiveServer, activeUrl),
    };
  }, [storedActiveServer, activeUrl]);

  serversRef.current = servers;
  activeServerIdRef.current = activeServerId;
  activeUrlRef.current = activeServer ? activeServer.baseUrl : null;

  const probeServer = useCallback(async (): Promise<boolean> => {
    const profile =
      serversRef.current.find(s => s.id === activeServerIdRef.current) ?? null;
    if (!profile) {
      return false;
    }
    const token = ++probeTokenRef.current;
    const currentUrl = activeUrlRef.current ?? profile.baseUrl;

    if (!profile.altBaseUrl) {
      return checkServerReachable(createApiClient({ ...profile, baseUrl: currentUrl }));
    }

    const choice = await chooseServerAddress(profile, currentUrl);
    if (token !== probeTokenRef.current || activeServerIdRef.current !== profile.id) {
      // Una respuesta tardía no pisa el servidor activo.
      return true;
    }
    if (choice.selectedUrl && !sameBaseUrl(choice.selectedUrl, currentUrl)) {
      activeUrlRef.current = choice.selectedUrl;
      setActiveUrl(choice.selectedUrl);
    }
    return choice.reachable;
  }, []);

  const handleUnauthorized = useCallback(() => {
    const profile =
      serversRef.current.find(s => s.id === activeServerIdRef.current) ?? null;
    if (!profile) {
      return;
    }
    if (!profile.altBaseUrl) {
      setSessionExpired(true);
      return;
    }
    // Con dos direcciones, un 401 puede ser de otro aparato que ocupa la
    // misma IP al cambiar de red: antes de caducar la sesión se comprueba
    // sin credenciales que ahí sigue habiendo un Komga.
    const epoch = epochRef.current;
    const currentUrl = activeUrlRef.current ?? profile.baseUrl;
    checkKomgaHealth(currentUrl)
      .catch(() => false)
      .then(isKomga => {
        if (epoch !== epochRef.current || activeServerIdRef.current !== profile.id) {
          return;
        }
        if (isKomga) {
          setSessionExpired(true);
        } else {
          probeServer()
            .then(reachable => {
              if (!reachable && epoch === epochRef.current) {
                reportServerUnreachable();
              }
            })
            .catch(() => undefined);
        }
      });
  }, [probeServer]);

  useEffect(() => {
    (async () => {
      try {
        const storedServers = await readStoredServers();
        const storedActiveId = await AsyncStorage.getItem(ACTIVE_SERVER_KEY);
        setServers(storedServers);
        serversRef.current = storedServers;
        if (storedServers.length > 0) {
          const active = storedServers.find(s => s.id === storedActiveId) ?? storedServers[0];
          const selected = await initialUrlFor(active);
          setActiveServerId(active.id);
          activeServerIdRef.current = active.id;
          setActiveUrl(selected);
          activeUrlRef.current = selected;
          setStatus('signedIn');
        } else {
          setStatus('signedOut');
        }
      } catch {
        setStatus('signedOut');
      }
    })();
  }, []);

  const addServer = useCallback(async (creds: ServerCredentials) => {
    setError(null);
    // Validar contra el servidor antes de guardar nada.
    const validated = await validateServerForSave(creds);
    const profile: ServerProfile = {
      ...validated.credentials,
      accountEmail: validated.accountEmail,
      ...(validated.accountUserId ? { accountUserId: validated.accountUserId } : {}),
      id: `${Date.now()}`,
    };
    epochRef.current += 1;
    probeTokenRef.current += 1;
    setServers(prev => {
      const next = [...prev, profile];
      serversRef.current = next;
      writeStoredServers(next);
      return next;
    });
    setActiveServerId(profile.id);
    activeServerIdRef.current = profile.id;
    setActiveUrl(profile.baseUrl);
    activeUrlRef.current = profile.baseUrl;
    await AsyncStorage.setItem(ACTIVE_SERVER_KEY, profile.id);
    setSessionExpired(false);
    setStatus('signedIn');
  }, []);

  const updateServer = useCallback(async (id: string, creds: ServerCredentials) => {
    setError(null);
    // Validar la nueva configuración antes de tocar lo guardado.
    const validated = await validateServerForSave(creds);
    const updated: ServerProfile = {
      ...validated.credentials,
      accountEmail: validated.accountEmail,
      ...(validated.accountUserId ? { accountUserId: validated.accountUserId } : {}),
      id,
    };
    probeTokenRef.current += 1;
    if (activeServerIdRef.current === id) {
      epochRef.current += 1;
      setActiveUrl(updated.baseUrl);
      activeUrlRef.current = updated.baseUrl;
    }
    setServers(prev => {
      const next = prev.map(s => (s.id === id ? updated : s));
      serversRef.current = next;
      writeStoredServers(next);
      return next;
    });
    setSessionExpired(false);
  }, []);

  const switchServer = useCallback(async (id: string) => {
    const profile = serversRef.current.find(s => s.id === id) ?? null;
    const epoch = ++epochRef.current;
    probeTokenRef.current += 1;
    const selected = profile ? await initialUrlFor(profile) : null;
    if (epoch !== epochRef.current) {
      return;
    }
    setActiveServerId(id);
    activeServerIdRef.current = id;
    setActiveUrl(selected);
    activeUrlRef.current = selected;
    setSessionExpired(false);
    await AsyncStorage.setItem(ACTIVE_SERVER_KEY, id);
  }, []);

  const removeServer = useCallback(
    async (id: string) => {
      const previous = serversRef.current;
      const next = previous.filter(s => s.id !== id);
      serversRef.current = next;
      setServers(next);
      await writeStoredServers(next);

      if (id !== activeServerIdRef.current) {
        if (activeServerIdRef.current === null && next.length === 0) {
          setStatus('signedOut');
        }
        return;
      }

      const epoch = ++epochRef.current;
      probeTokenRef.current += 1;
      const fallback = next[0] ?? null;
      setActiveServerId(null);
      activeServerIdRef.current = null;
      setActiveUrl(null);
      activeUrlRef.current = null;
      if (!fallback) {
        await AsyncStorage.removeItem(ACTIVE_SERVER_KEY);
        setStatus('signedOut');
        return;
      }

      const selected = await initialUrlFor(fallback);
      if (epoch !== epochRef.current || activeServerIdRef.current !== null) {
        // Otra operación ha elegido servidor mientras se comprobaba la
        // dirección de reserva: su respuesta llega tarde y no se aplica.
        return;
      }
      if (!serversRef.current.some(s => s.id === fallback.id)) {
        if (!serversRef.current[0]) {
          await AsyncStorage.removeItem(ACTIVE_SERVER_KEY);
          setStatus('signedOut');
        }
        return;
      }
      setActiveServerId(fallback.id);
      activeServerIdRef.current = fallback.id;
      setActiveUrl(selected);
      activeUrlRef.current = selected;
      setSessionExpired(false);
      await AsyncStorage.setItem(ACTIVE_SERVER_KEY, fallback.id);
    },
    [],
  );

  const api = useMemo(
    () => (activeServer ? createApiClient(activeServer, handleUnauthorized) : null),
    [activeServer, handleUnauthorized],
  );

  const value: AuthContextValue = {
    status,
    servers,
    activeServer,
    credentials: activeServer,
    api,
    error,
    sessionExpired,
    acknowledgeSessionExpired,
    probeServer,
    addServer,
    updateServer,
    switchServer,
    removeServer,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
