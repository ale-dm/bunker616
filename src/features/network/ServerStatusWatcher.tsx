import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@features/auth/AuthContext';
import { flushPendingProgress } from '@features/sync/progressQueue';
import {
  SERVER_RECHECK_INTERVAL_MS,
  checkServerReachable,
  recheckServer,
  reportServerReachable,
  setActiveServer,
  useServerDown,
} from './serverStatus';

/**
 * Mantiene el estado del servidor activo: mientras está caído lo comprueba
 * cada poco en primer plano y al volver a primer plano, y al recuperarse envía
 * el progreso pendiente y refresca las consultas con error. Con dos
 * direcciones, también vuelve a mirar cuál responde al pasar a primer plano
 * para volver a la principal si ya se ve.
 */
export function ServerStatusWatcher() {
  const { api, activeServer, probeServer } = useAuth();
  const probe = typeof probeServer === 'function' ? probeServer : null;
  const serverDown = useServerDown();
  const queryClient = useQueryClient();
  const previous = useRef({
    api,
    serverId: activeServer?.id ?? null,
    down: serverDown,
  });
  const address = useRef({
    serverId: activeServer?.id ?? null,
    baseUrl: activeServer?.baseUrl ?? null,
  });

  useEffect(() => {
    setActiveServer(api, probe);
  }, [api, probe]);

  useEffect(
    () => () => {
      setActiveServer(null);
    },
    [],
  );

  useEffect(() => {
    const prev = previous.current;
    const serverId = activeServer?.id ?? null;
    // Si no hay id (por ejemplo, en pruebas que solo pasan la API), se
    // distingue el servidor por la instancia de la API.
    const sameServer =
      serverId !== null && prev.serverId !== null
        ? prev.serverId === serverId
        : prev.api === api;
    // Al cambiar de servidor el estado se reinicia: no es una recuperación.
    previous.current = { api, serverId, down: sameServer ? serverDown : false };
    if (!api || !sameServer || !prev.down || serverDown) {
      return;
    }
    flushPendingProgress(api)
      .catch(() => undefined)
      .finally(() => {
        queryClient.invalidateQueries();
      });
  }, [api, activeServer?.id, serverDown, queryClient]);

  useEffect(() => {
    const serverId = activeServer?.id ?? null;
    const baseUrl = activeServer?.baseUrl ?? null;
    const prev = address.current;
    address.current = { serverId, baseUrl };
    if (!api || serverId === null || prev.serverId !== serverId || prev.baseUrl === baseUrl) {
      return;
    }
    // Cambió la dirección del mismo servidor: las consultas y el progreso
    // pendiente van por la nueva sin tocar los datos guardados.
    flushPendingProgress(api)
      .catch(() => undefined)
      .finally(() => {
        queryClient.invalidateQueries();
      });
  }, [api, activeServer?.id, activeServer?.baseUrl, queryClient]);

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
      const reachable = probe ? await probe() : await checkServerReachable(api);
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
  }, [serverDown, api, probe]);

  useEffect(() => {
    if (!api || !probe || !activeServer?.altBaseUrl || serverDown) {
      return;
    }
    const subscription = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') {
        recheckServer();
      }
    });
    return () => subscription.remove();
  }, [api, probe, serverDown, activeServer?.altBaseUrl]);

  return null;
}
