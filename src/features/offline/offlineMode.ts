import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useServerDown } from '@features/network/serverStatus';

const KEY = 'bunker616.offlineMode';
export const AUTO_OFFLINE_MODE_KEY = 'bunker616.autoOfflineMode';

const listeners = new Set<() => void>();

function notify() {
  listeners.forEach(listener => listener());
}

export async function getOfflineMode(): Promise<boolean> {
  return (await AsyncStorage.getItem(KEY)) === 'true';
}

export async function setOfflineMode(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(KEY, enabled ? 'true' : 'false');
  notify();
}

// Activado por defecto: pasar solo a lo descargado si el servidor no responde.
export async function getAutoOfflineMode(): Promise<boolean> {
  return (await AsyncStorage.getItem(AUTO_OFFLINE_MODE_KEY)) !== 'false';
}

export async function setAutoOfflineMode(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(AUTO_OFFLINE_MODE_KEY, enabled ? 'true' : 'false');
  notify();
}

export interface OfflineState {
  offline: boolean;
  manual: boolean;
  auto: boolean;
}

// El modo activado a mano manda y nunca se desactiva solo; el automático solo
// se aplica mientras el servidor está caído y el ajuste está encendido.
export function useOfflineState(): OfflineState {
  const serverDown = useServerDown();
  const [manual, setManual] = useState(false);
  const [auto, setAuto] = useState(true);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      Promise.all([getOfflineMode(), getAutoOfflineMode()])
        .then(([nextManual, nextAuto]) => {
          if (active) {
            setManual(nextManual);
            setAuto(nextAuto);
            setLoaded(true);
          }
        })
        .catch(() => undefined);
    };
    refresh();
    listeners.add(refresh);
    return () => {
      active = false;
      listeners.delete(refresh);
    };
  }, []);

  return {
    offline: loaded && (manual || (auto && serverDown)),
    manual,
    auto,
  };
}

export function useOfflineMode(): boolean {
  return useOfflineState().offline;
}
