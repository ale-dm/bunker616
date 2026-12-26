import { useEffect, useRef, useState } from 'react';

export const AUTO_NEXT_COUNTDOWN_SECONDS = 5;

interface Options {
  enabled: boolean;
  atEnd: boolean;
  nextId?: string;
  focused: boolean;
  onDone: () => void;
}

// Cuenta atrás del siguiente cómic: si el lector pierde el foco mientras
// corre, se cancela y no vuelve a arrancar sola al regresar.
export function useEndCountdown({ enabled, atEnd, nextId, focused, onDone }: Options) {
  const [countdown, setCountdown] = useState<number | null>(null);
  const [cancelled, setCancelled] = useState(false);
  const shouldCountdown = enabled && focused && atEnd && !cancelled;
  const countdownRef = useRef<number | null>(countdown);
  countdownRef.current = countdown;
  const wasFocusedRef = useRef(focused);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    const wasFocused = wasFocusedRef.current;
    wasFocusedRef.current = focused;
    if (wasFocused && !focused && countdownRef.current !== null) {
      setCancelled(true);
      setCountdown(null);
    }
  }, [focused]);

  useEffect(() => {
    if (!shouldCountdown) {
      setCountdown(null);
      return;
    }
    setCountdown(AUTO_NEXT_COUNTDOWN_SECONDS);
    const timer = setInterval(() => {
      setCountdown(value => (value === null || value <= 0 ? value : value - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [shouldCountdown, nextId]);

  useEffect(() => {
    if (countdown === 0 && shouldCountdown) {
      setCancelled(true);
      onDoneRef.current();
    }
  }, [countdown, shouldCountdown]);

  const cancel = () => {
    setCancelled(true);
    setCountdown(null);
  };

  return { countdown, cancel };
}
