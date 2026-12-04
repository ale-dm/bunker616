import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useAuth } from '@features/auth/AuthContext';
import { LoginScreen } from '@features/auth/LoginScreen';
import { HomeScreen } from '@features/home/HomeScreen';
import { LibraryScreen } from '@features/library/LibraryScreen';
import { SeriesScreen } from '@features/series/SeriesScreen';
import { ReaderScreen } from '@features/reader/ReaderScreen';
import { SearchScreen } from '@features/search/SearchScreen';
import { SettingsScreen } from '@features/settings/SettingsScreen';
import { ServersScreen } from '@features/settings/ServersScreen';
import { ReadingSettingsScreen } from '@features/settings/ReadingSettingsScreen';
import { AppearanceSettingsScreen } from '@features/settings/AppearanceSettingsScreen';
import { OfflineSettingsScreen } from '@features/settings/OfflineSettingsScreen';
import { DataSettingsScreen } from '@features/settings/DataSettingsScreen';
import { SecuritySettingsScreen } from '@features/settings/SecuritySettingsScreen';
import { AboutSettingsScreen } from '@features/settings/AboutSettingsScreen';
import { useTheme } from '@shared/theme';
import { RootStackParamList, TabParamList } from './types';
import { TabIcon } from './TabIcon';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<TabParamList>();

function Tabs() {
  const { colors, typography } = useTheme();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.secondaryLabel,
        tabBarStyle: { backgroundColor: colors.secondaryBackground, borderTopColor: colors.separator },
        tabBarLabelStyle: typography.caption,
      }}>
      <Tab.Screen
        name="HomeTab"
        component={HomeScreen}
        options={{
          title: 'Inicio',
          tabBarIcon: ({ color, focused }) => <TabIcon name="home" color={color} focused={focused} />,
        }}
      />
      <Tab.Screen
        name="LibraryTab"
        component={LibraryScreen}
        options={{
          title: 'Biblioteca',
          tabBarIcon: ({ color, focused }) => <TabIcon name="library" color={color} focused={focused} />,
        }}
      />
      <Tab.Screen
        name="SettingsTab"
        component={SettingsScreen}
        options={{
          title: 'Ajustes',
          tabBarIcon: ({ color, focused }) => <TabIcon name="settings" color={color} focused={focused} />,
        }}
      />
    </Tab.Navigator>
  );
}


export function RootNavigator() {
  const { status, sessionExpired, activeServer, acknowledgeSessionExpired } = useAuth();
  const { colors, isDark } = useTheme();

  const navTheme = {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDark ? DarkTheme.colors : DefaultTheme.colors),
      background: colors.background,
      card: colors.secondaryBackground,
      text: colors.label,
      border: colors.separator,
      primary: colors.accent,
    },
  };

  if (status === 'loading') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  // Credenciales caducadas o usuario eliminado en Komga: pedimos la
  // contraseña otra vez conservando URL y email del servidor.
  if (status === 'signedIn' && sessionExpired && activeServer) {
    return (
      <LoginScreen
        reason="Tu sesión ha caducado. Introduce la contraseña de nuevo."
        editingServer={{ id: activeServer.id, baseUrl: activeServer.baseUrl, email: activeServer.email }}
        onSuccess={acknowledgeSessionExpired}
      />
    );
  }

  return (
    <NavigationContainer theme={navTheme}>
      {status === 'signedOut' ? (
        <LoginScreen />
      ) : (
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Tabs" component={Tabs} />
          <Stack.Screen name="Series" component={SeriesScreen} />
          <Stack.Screen name="Search" component={SearchScreen} />
          <Stack.Screen name="Reader" component={ReaderScreen} />
          <Stack.Screen name="AddServer" options={{ presentation: 'modal' }}>
            {({ navigation, route }) => (
              <LoginScreen
                onSuccess={() => navigation.goBack()}
                editingServer={
                  route.params?.serverId
                    ? { id: route.params.serverId, baseUrl: route.params.baseUrl ?? '', email: route.params.email ?? '' }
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
