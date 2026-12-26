import { QueryClient } from '@tanstack/react-query';
import { AxiosInstance } from 'axios';
import { flushPendingProgress } from '@features/sync/progressQueue';

// Al volver a Inicio hay que enviar antes el progreso pendiente para que el
// refresco no pida a Komga datos anteriores al último número leído.
export async function refreshHomeOnFocus(api: AxiosInstance | null, queryClient: QueryClient): Promise<void> {
  if (api) {
    await flushPendingProgress(api);
  }
  queryClient.invalidateQueries({ queryKey: ['home', 'in-progress'] });
  queryClient.invalidateQueries({ queryKey: ['home', 'on-deck'] });
  queryClient.invalidateQueries({ queryKey: ['home', 'following'] });
  queryClient.invalidateQueries({ queryKey: ['home', 'read'] });
  queryClient.invalidateQueries({ queryKey: ['readlists'] });
  queryClient.invalidateQueries({ queryKey: ['readlist'] });
  queryClient.invalidateQueries({ queryKey: ['reader', 'next'] });
}
