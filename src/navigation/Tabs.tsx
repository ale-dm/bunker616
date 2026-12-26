import React from 'react';
import { StyleSheet, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { HomeScreen } from '@features/home/HomeScreen';
import { LibraryScreen } from '@features/library/LibraryScreen';
import { ExploreScreen } from '@features/search/ExploreScreen';
import { SettingsScreen } from '@features/settings/SettingsScreen';
import { useTheme } from '@shared/theme';
import { TabParamList } from './types';
import { TabIcon } from './TabIcon';

const Tab = createBottomTabNavigator<TabParamList>();

function HomeTabIcon({ color, focused }: { color: string; focused: boolean }) {
  return <TabIcon name="home" color={color} focused={focused} />;
}

function ExploreTabIcon({ color, focused }: { color: string; focused: boolean }) {
  return <TabIcon name="explore" color={color} focused={focused} />;
}

function LibraryTabIcon({ color, focused }: { color: string; focused: boolean }) {
  return <TabIcon name="library" color={color} focused={focused} />;
}

function SettingsTabIcon({ color, focused }: { color: string; focused: boolean }) {
  return <TabIcon name="settings" color={color} focused={focused} />;
}

function TabBarBackground() {
  const { colors } = useTheme();
  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: colors.tabBar, backgroundImage: colors.tabBarGradient },
      ]}
    />
  );
}

export function Tabs() {
  const { colors, typography, isDark } = useTheme();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.tabBarActive,
        tabBarInactiveTintColor: colors.tabBarInactive,
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopColor: colors.line,
          borderTopWidth: isDark ? 0 : StyleSheet.hairlineWidth,
          elevation: 0,
          shadowOpacity: 0,
        },
        tabBarBackground: TabBarBackground,
        tabBarLabelStyle: typography.caption,
        tabBarAllowFontScaling: false,
        tabBarHideOnKeyboard: true,
      }}>
      <Tab.Screen
        name="HomeTab"
        component={HomeScreen}
        options={{
          title: 'Inicio',
          tabBarIcon: HomeTabIcon,
        }}
      />
      <Tab.Screen
        name="ExploreTab"
        component={ExploreScreen}
        options={{
          title: 'Explorar',
          tabBarIcon: ExploreTabIcon,
        }}
      />
      <Tab.Screen
        name="LibraryTab"
        component={LibraryScreen}
        options={{
          title: 'Biblioteca',
          tabBarIcon: LibraryTabIcon,
        }}
      />
      <Tab.Screen
        name="SettingsTab"
        component={SettingsScreen}
        options={{
          title: 'Ajustes',
          tabBarIcon: SettingsTabIcon,
        }}
      />
    </Tab.Navigator>
  );
}
