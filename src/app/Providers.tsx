import React, { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@features/auth/AuthContext';
import { AutoDownloadWatcher } from '@features/offline/AutoDownloadWatcher';
import { ThemeProvider } from '@shared/theme';
import { loadCustomCovers } from '@features/library/coverStore';
import { isServerDownError, reportQueryResult } from '@features/network/serverStatus';
import { ServerStatusWatcher } from '@features/network/ServerStatusWatcher';
import { OfflineBanner } from '@shared/components';
import { ErrorBoundary } from '@shared/components';

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: error => reportQueryResult(error),
    onSuccess: () => reportQueryResult(null),
  }),
  defaultOptions: {
    // Sin respuesta del servidor no se reintenta: así lo descargado aparece
    // pronto y la comprobación confirma el fallo sin alargarlo.
    queries: {
      retry: (failureCount, error) => failureCount < 1 && !isServerDownError(error),
      staleTime: 60_000,
    },
  },
});

export function Providers({ children }: { children: React.ReactNode }) {
  const [coversReady, setCoversReady] = useState(false);
  useEffect(() => {
    loadCustomCovers().finally(() => setCoversReady(true));
  }, []);

  if (!coversReady) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <ErrorBoundary>{children}</ErrorBoundary>
              <AutoDownloadWatcher />
              <ServerStatusWatcher />
            </AuthProvider>
            <OfflineBanner />
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
