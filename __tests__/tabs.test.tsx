import React from 'react';
import { StyleSheet, View } from 'react-native';
import renderer, { act } from 'react-test-renderer';

const mockScreens: Array<{ name: string; component: unknown; options: Record<string, unknown> }> = [];
let mockScreenOptions: Record<string, any>;
let mockDark = true;

jest.mock('../src/features/home/HomeScreen', () => ({ HomeScreen: () => null }));
jest.mock('../src/features/library/LibraryScreen', () => ({ LibraryScreen: () => null }));
jest.mock('../src/features/search/ExploreScreen', () => ({ ExploreScreen: () => null }));
jest.mock('../src/features/settings/SettingsScreen', () => ({ SettingsScreen: () => null }));
jest.mock('../src/navigation/TabIcon', () => ({ TabIcon: () => null }));

jest.mock('@react-navigation/bottom-tabs', () => {
  const mockReact = require('react');
  return {
    createBottomTabNavigator: () => ({
      Navigator: ({ children, screenOptions }: { children: React.ReactNode; screenOptions: Record<string, any> }) => {
        mockScreenOptions = screenOptions;
        return mockReact.createElement(mockReact.Fragment, null, children);
      },
      Screen: ({
        name,
        component,
        options,
      }: {
        name: string;
        component: unknown;
        options: Record<string, unknown>;
      }) => {
        mockScreens.push({ name, component, options });
        return null;
      },
    }),
  };
});

jest.mock('../src/shared/theme', () => {
  const { darkColors, lightColors } = require('../src/shared/theme/colors');
  const { typography } = require('../src/shared/theme/typography');
  return {
    useTheme: () => ({ colors: mockDark ? darkColors : lightColors, typography, isDark: mockDark }),
  };
});

import { Tabs } from '../src/navigation/Tabs';
import { ExploreScreen } from '../src/features/search/ExploreScreen';
import { darkColors, lightColors } from '../src/shared/theme/colors';

function renderTabs() {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(<Tabs />);
  });
  return tree;
}

describe('barra inferior', () => {
  beforeEach(() => {
    mockScreens.length = 0;
    mockScreenOptions = {};
    mockDark = true;
  });

  it('tiene cuatro pestañas en orden y Explorar abre la pantalla Explorar', () => {
    const tree = renderTabs();
    expect(mockScreens.map(screen => screen.name)).toEqual(['HomeTab', 'ExploreTab', 'LibraryTab', 'SettingsTab']);
    expect(mockScreens.map(screen => screen.options.title)).toEqual(['Inicio', 'Explorar', 'Biblioteca', 'Ajustes']);
    expect(mockScreens[1].component).toBe(ExploreScreen);
    expect(mockScreenOptions.tabBarAllowFontScaling).toBe(false);
    expect(mockScreenOptions.tabBarHideOnKeyboard).toBe(true);
    act(() => tree.unmount());
  });

  it('en oscuro pinta el degradado opaco y no deja línea arriba', () => {
    const tree = renderTabs();
    expect(mockScreenOptions.tabBarStyle).toMatchObject({
      backgroundColor: '#141D68',
      borderTopWidth: 0,
    });
    const Background = mockScreenOptions.tabBarBackground as React.ComponentType;
    let background!: renderer.ReactTestRenderer;
    act(() => {
      background = renderer.create(<Background />);
    });
    const style = StyleSheet.flatten(background.root.findByType(View).props.style);
    expect(style.backgroundColor).toBe(darkColors.tabBar);
    expect(style.backgroundImage).toBe(darkColors.tabBarGradient);
    act(() => background.unmount());
    act(() => tree.unmount());
  });

  it('en claro es blanca con línea arriba y sin degradado', () => {
    mockDark = false;
    const tree = renderTabs();
    expect(mockScreenOptions.tabBarStyle).toMatchObject({
      backgroundColor: '#FFFFFF',
      borderTopColor: '#D9DCEA',
    });
    expect(mockScreenOptions.tabBarStyle.borderTopWidth).toBeGreaterThan(0);
    const Background = mockScreenOptions.tabBarBackground as React.ComponentType;
    let background!: renderer.ReactTestRenderer;
    act(() => {
      background = renderer.create(<Background />);
    });
    const style = StyleSheet.flatten(background.root.findByType(View).props.style);
    expect(style.backgroundColor).toBe(lightColors.tabBar);
    expect(style.backgroundImage).toBeUndefined();
    act(() => background.unmount());
    act(() => tree.unmount());
  });
});
