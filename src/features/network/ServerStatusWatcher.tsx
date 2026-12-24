import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@features/auth/AuthContext';
import { flushPendingProgress } from '@features/sync/progressQueue';
import {
  SERVER_RECHECK_INTERVAL_MS,
  checkServerReachable,
  reportServerReachable,
  setActiveServer,
  useServerDown,
} from './serverStatus';

/**
 * Mantiene el estado del servidor activo: mientras está caído lo comprueba
 * cada poco en primer plano y al volver a primer plano, y al recuperarse envía
 * el progreso pendiente y refresca las consultas con error.
 */
export function ServerStatusWatcher() {
  const { api } = useAuth();
  const serverDown = useServerDown();
  const queryClient = useQueryClient();
  const previous = useRef({ api, down: serverDown });

  useEffect(() => {
    setActiveServer(api);
  }, [api]);

  useEffect(
    () => () => {
      setActiveServer(null);
    },
    [],
  );

  useEffect(() => {
    const prev = previous.current;
    const sameServer = prev.api === api;
    // Al cambiar de servidor el estado se reinicia: no es una recuperación.
    previous.current = { api, down: sameServer ? serverDown : false };
    if (!api || !sameServer || !prev.down || serverDown) {
      return;
    }
    flushPendingProgress(api)
      .catch(() => undefined)
      .finally(() => {
        queryClient.invalidateQueries();
      });
  }, [api, serverDown, queryClient]);

  useEffect(() => {
    if (!serverDown || !api) {
      return;
    }
    let cancelled = false;
    let checking = false;
    let timer: ReturnType<typeof setInterval> | undefined;

    const check = async () => {
      if (cancelled || checking || AppState.currentState !== 'active') {
        return;
      }
      checking = true;
      const reachable = await checkServerReachable(api);
      checking = false;
      if (!cancelled && reachable) {
        reportServerReachable();
      }
    };
    const stop = () => {
      if (timer) {
        clearInterval(timer);
        timer = undefined;
      }
    };
    const start = (checkNow: boolean) => {
      if (cancelled || AppState.currentState !== 'active') {
        return;
      }
      if (checkNow) {
        check();
      }
      if (!timer) {
        timer = setInterval(check, SERVER_RECHECK_INTERVAL_MS);
      }
    };

    start(false);
    const subscription = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') {
        start(true);
      } else {
        stop();
      }
    });
    return () => {
      cancelled = true;
      stop();
      subscription.remove();
    };
  }, [serverDown, api]);

  return null;
}
