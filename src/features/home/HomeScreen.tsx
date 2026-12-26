import React, { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HomeScreenProps } from '@navigation/types';
import { useAuth } from '@features/auth/AuthContext';
import { CoverRow, CoverRowItem, EmptyState, ScreenBackground } from '@shared/components';
import { useTheme } from '@shared/theme';
import { checkNewIssueAlerts } from '@features/notifications/newIssueAlerts';
import { refreshHomeOnFocus } from './homeRefresh';
import { HOME_SECTIONS } from './homeSections';
import { HomeHeader } from './components/HomeHeader';
import { useOfflineState } from '@features/offline/offlineMode';
import { useOfflineRecords } from '@features/offline/useOfflineBook';
import { localPageUri } from '@features/offline/offlineStore';
import { getOfflineRecordText } from '@features/offline/offlineNaming';

function OnlineHome({ navigation }: HomeScreenProps) {
  const { api } = useAuth();
  const { colors, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      refreshHomeOnFocus(api, queryClient);
      if (api) {
        checkNewIssueAlerts(api).catch(() => undefined);
      }
    }, [queryClient, api]),
  );

  return (
    <ScreenBackground>
      <HomeHeader />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.textHighlight}
            onRefresh={async () => {
              setRefreshing(true);
              await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['home'] }),
                queryClient.invalidateQueries({ queryKey: ['readlists'] }),
              ]);
              setRefreshing(false);
            }}
          />
        }>
        {HOME_SECTIONS.map(({ id, Component }) => (
          <Component key={id} navigation={navigation} />
        ))}
      </ScrollView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
});

export function HomeScreen(props: HomeScreenProps) {
  const { offline, manual } = useOfflineState();
  return offline ? <OfflineHome {...props} manual={manual} /> : <OnlineHome {...props} />;
}

function OfflineHome({ navigation, manual }: HomeScreenProps & { manual: boolean }) {
  const { colors, layout, spacing, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const records = useOfflineRecords();

  const items: CoverRowItem[] = records.map(record => {
    const text = getOfflineRecordText(record);
    return {
      id: record.bookId,
      title: text.title,
      meta: text.subtitle,
      coverUri: record.pages[0] ? localPageUri(record.bookId, record.pages[0]) : '',
      onPress: () =>
        navigation.navigate('Comic', {
          bookId: record.bookId,
          title: record.title,
        }),
    };
  });

  return (
    <ScreenBackground>
      <HomeHeader />
      <Text
        style={[
          typography.footnote,
          { color: colors.secondaryLabel, paddingHorizontal: layout.screenPadding },
        ]}>
        {manual
          ? 'Modo sin conexión: solo se muestran los números descargados.'
          : 'Sin conexión con el servidor: solo se muestran los números descargados.'}
      </Text>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl }}>
        {items.length > 0 ? (
          <CoverRow title="Descargados" items={items} />
        ) : (
          <View style={{ paddingHorizontal: layout.screenPadding }}>
            <EmptyState
              message={
                manual
                  ? 'No tienes números descargados. Desactiva el modo sin conexión en Ajustes para explorar.'
                  : 'No tienes números descargados. Podrás explorar cuando vuelva la conexión con el servidor.'
              }
            />
          </View>
        )}
      </ScrollView>
    </ScreenBackground>
  );
}
