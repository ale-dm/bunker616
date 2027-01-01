import React from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '@features/auth/AuthContext';
import { LoginScreen } from '@features/auth/LoginScreen';
import { SeriesScreen } from '@features/series/SeriesScreen';
import { ComicScreen } from '@features/comic/ComicScreen';
import { GuideScreen } from '@features/guides/GuideScreen';
import { CollectionScreen } from '@features/collections/CollectionScreen';
import { CharacterScreen } from '@features/people/CharacterScreen';
import { AuthorScreen } from '@features/people/AuthorScreen';
import { ReaderScreen } from '@features/reader/ReaderScreen';
import { ExploreScreen } from '@features/search/ExploreScreen';
import { ServersScreen } from '@features/settings/ServersScreen';
import { ReadingSettingsScreen } from '@features/settings/ReadingSettingsScreen';
import { AppearanceSettingsScreen } from '@features/settings/AppearanceSettingsScreen';
import { OfflineSettingsScreen } from '@features/settings/OfflineSettingsScreen';
import { DataSettingsScreen } from '@features/settings/DataSettingsScreen';
import { SecuritySettingsScreen } from '@features/settings/SecuritySettingsScreen';
import { AboutSettingsScreen } from '@features/settings/AboutSettingsScreen';
import { ScreenBackground } from '@shared/components';
import { useTheme } from '@shared/theme';
import { RootStackParamList } from './types';
import { Tabs } from './Tabs';

const Stack = createNativeStackNavigator<RootStackParamList>();

const styles = StyleSheet.create({
  loading: { alignItems: 'center', justifyContent: 'center' },
});

export function RootNavigator() {
  const { status, sessionExpired, servers, activeServer, acknowledgeSessionExpired } =
    useAuth();
  const { colors, isDark } = useTheme();

  const navTheme = {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDark ? DarkTheme.colors : DefaultTheme.colors),
      background: colors.background,
      card: colors.background,
      text: colors.text,
      border: colors.line,
      primary: colors.textHighlight,
    },
  };

  if (status === 'loading') {
    return (
      <ScreenBackground style={styles.loading}>
        <ActivityIndicator color={colors.textHighlight} size="large" />
      </ScreenBackground>
    );
  }

  // Credenciales caducadas o usuario eliminado en Komga: pedimos la
  // contraseña o la clave otra vez conservando URL y forma de entrar.
  if (status === 'signedIn' && sessionExpired && activeServer) {
    const storedServer = servers.find(s => s.id === activeServer.id) ?? activeServer;
    const isApiKey = storedServer.authType === 'apiKey';
    return (
      <LoginScreen
        reason={
          isApiKey
            ? 'Tu clave de API ya no es válida. Introdúcela de nuevo.'
            : 'Tu sesión ha caducado. Introduce la contraseña de nuevo.'
        }
        editingServer={{
          id: storedServer.id,
          baseUrl: storedServer.baseUrl,
          altBaseUrl: storedServer.altBaseUrl ?? '',
          email: isApiKey ? storedServer.accountEmail ?? '' : storedServer.email,
          authType: storedServer.authType,
        }}
        onSuccess={acknowledgeSessionExpired}
      />
    );
  }

  return (
    <NavigationContainer theme={navTheme}>
      {status === 'signedOut' ? (
        <LoginScreen />
      ) : (
        <Stack.Navigator
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
          }}>
          <Stack.Screen name="Tabs" component={Tabs} />
          <Stack.Screen name="Series" component={SeriesScreen} />
          <Stack.Screen name="Comic" component={ComicScreen} />
          <Stack.Screen name="Guide" component={GuideScreen} />
          <Stack.Screen name="Collection" component={CollectionScreen} />
          <Stack.Screen name="Character" component={CharacterScreen} />
          <Stack.Screen name="Author" component={AuthorScreen} />
          <Stack.Screen name="Search" component={ExploreScreen} />
          <Stack.Screen name="Reader" component={ReaderScreen} />
          <Stack.Screen name="AddServer" options={{ presentation: 'modal' }}>
            {({ navigation, route }) => (
              <LoginScreen
                onSuccess={() => navigation.goBack()}
                editingServer={
                  route.params?.serverId
                    ? {
                        id: route.params.serverId,
                        baseUrl: route.params.baseUrl ?? '',
                        altBaseUrl: route.params.altBaseUrl ?? '',
                        email: route.params.email ?? '',
                        authType: route.params.authType,
                      }
                    : undefined
                }
              />
            )}
          </Stack.Screen>
          <Stack.Screen name="SettingsServers" component={ServersScreen} />
          <Stack.Screen name="SettingsReading" component={ReadingSettingsScreen} />
          <Stack.Screen name="SettingsAppearance" component={AppearanceSettingsScreen} />
          <Stack.Screen name="SettingsOffline" component={OfflineSettingsScreen} />
          <Stack.Screen name="SettingsData" component={DataSettingsScreen} />
          <Stack.Screen name="SettingsSecurity" component={SecuritySettingsScreen} />
          <Stack.Screen name="SettingsAbout" component={AboutSettingsScreen} />
        </Stack.Navigator>
      )}
    </NavigationContainer>
  );
}
