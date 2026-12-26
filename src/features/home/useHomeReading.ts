import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@features/auth/AuthContext';
import { getBooksInProgress, getBooksRead, getOnDeck } from '@shared/api/komga';

// 50 leídos recientes: una sola petición y espacio para no perder una guía a
// medias cuando se terminan cómics de otras cosas.
export const HOME_RECENT_READ_LIMIT = 50;

// Las consultas de «Seguir leyendo» las comparten la tarjeta, la fila y
// «Más de»: la misma queryKey hace que React Query pida una sola vez.
export function useHomeReading() {
  const { api } = useAuth();

  const inProgressQuery = useQuery({
    queryKey: ['home', 'in-progress'],
    queryFn: () => getBooksInProgress(api!, 10),
    enabled: !!api,
    retry: false,
  });

  const onDeckQuery = useQuery({
    queryKey: ['home', 'on-deck'],
    queryFn: () => getOnDeck(api!, 10),
    enabled: !!api,
    retry: false,
  });

  const readQuery = useQuery({
    queryKey: ['home', 'read'],
    queryFn: () => getBooksRead(api!, HOME_RECENT_READ_LIMIT),
    enabled: !!api,
    retry: false,
  });

  return {
    inProgressQuery,
    onDeckQuery,
    readQuery,
    inProgress: inProgressQuery.data?.content ?? [],
    onDeck: onDeckQuery.data?.content ?? [],
    readBooks: readQuery.data?.content ?? [],
    // La tarjeta no se elige hasta que ambas consultas han terminado (bien o
    // mal), para no enseñar On Deck y saltar después a En curso.
    ready: !inProgressQuery.isLoading && !onDeckQuery.isLoading,
  };
}
