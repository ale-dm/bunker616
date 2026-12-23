import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useAuth } from '@features/auth/AuthContext';
import { useServerDown } from '@features/network/serverStatus';
import { syncAllAutoDownloads } from './autoDownload';

/**
 * Dispara las descargas automáticas mientras la app está en uso: al abrirla o
 * volver a primer plano y cuando el servidor vuelve a responder. No hay
 * servicio en segundo plano ni escucha de cambios de red.
 */
export function AutoDownloadWatcher() {
  const { api, credentials } = useAuth();
  const serverDown = useServerDown();
  const appState = useRef(AppState.currentState);

  useEffect(() => {
    if (!api || !credentials || serverDown) {
      return;
    }
    syncAllAutoDownloads({ api, credentials }).catch(() => undefined);
  }, [api, credentials, serverDown]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextState => {
      const previous = appState.current;
      appState.current = nextState;
      if (nextState === 'active' && previous !== 'active' && api && credentials) {
        syncAllAutoDownloads({ api, credentials }).catch(() => undefined);
      }
    });
    return () => subscription.remove();
  }, [api, credentials]);

  return null;
}
