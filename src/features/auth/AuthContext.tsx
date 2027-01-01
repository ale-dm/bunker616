import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AxiosInstance } from 'axios';
import { ServerCredentials, ServerProfile } from '@shared/types/komga';
import { createApiClient } from '@shared/api/client';
import { getCurrentUser } from '@shared/api/komga';
import { readStoredServers, writeStoredServers } from './serverStorage';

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
  addServer: (credentials: ServerCredentials) => Promise<void>;
  updateServer: (id: string, credentials: ServerCredentials) => Promise<void>;
  switchServer: (id: string) => Promise<void>;
  removeServer: (id: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [servers, setServers] = useState<ServerProfile[]>([]);
  const [activeServerId, setActiveServerId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);

  const acknowledgeSessionExpired = useCallback(() => setSessionExpired(false), []);
  const handleUnauthorized = useCallback(() => setSessionExpired(true), []);

  useEffect(() => {
    (async () => {
      try {
        const storedServers = await readStoredServers();
        const storedActiveId = await AsyncStorage.getItem(ACTIVE_SERVER_KEY);
        setServers(storedServers);
        if (storedServers.length > 0) {
          const active = storedServers.find(s => s.id === storedActiveId) ?? storedServers[0];
          setActiveServerId(active.id);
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
    const api = createApiClient(creds);
    // Validar contra el servidor antes de guardar nada.
    const user = await getCurrentUser(api);
    const profile: ServerProfile = {
      ...creds,
      accountEmail: user?.email?.trim() || undefined,
      id: `${Date.now()}`,
    };
    setServers(prev => {
      const next = [...prev, profile];
      writeStoredServers(next);
      return next;
    });
    setActiveServerId(profile.id);
    await AsyncStorage.setItem(ACTIVE_SERVER_KEY, profile.id);
    setSessionExpired(false);
    setStatus('signedIn');
  }, []);

  const updateServer = useCallback(async (id: string, creds: ServerCredentials) => {
    setError(null);
    // Validar la nueva configuración antes de tocar lo guardado.
    const user = await getCurrentUser(createApiClient(creds));
    setServers(prev => {
      const next = prev.map(s =>
        s.id === id
          ? ({ ...creds, accountEmail: user?.email?.trim() || undefined, id } as ServerProfile)
          : s,
      );
      writeStoredServers(next);
      return next;
    });
    setSessionExpired(false);
  }, []);

  const switchServer = useCallback(async (id: string) => {
    setActiveServerId(id);
    setSessionExpired(false);
    await AsyncStorage.setItem(ACTIVE_SERVER_KEY, id);
  }, []);

  const removeServer = useCallback(
    async (id: string) => {
      const next = servers.filter(s => s.id !== id);
      setServers(next);
      await writeStoredServers(next);

      if (id === activeServerId) {
        const fallback = next[0] ?? null;
        setActiveServerId(fallback?.id ?? null);
        if (fallback) {
          await AsyncStorage.setItem(ACTIVE_SERVER_KEY, fallback.id);
        } else {
          await AsyncStorage.removeItem(ACTIVE_SERVER_KEY);
          setStatus('signedOut');
        }
      }
    },
    [servers, activeServerId],
  );

  const activeServer = useMemo(
    () => servers.find(s => s.id === activeServerId) ?? null,
    [servers, activeServerId],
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
