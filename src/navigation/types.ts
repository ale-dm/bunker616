import type { CompositeScreenProps, NavigatorScreenParams } from '@react-navigation/native';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { ServerAuthType } from '@shared/types/komga';

export type LibraryTabSection = 'biblioteca' | 'guias' | 'colecciones' | 'descargas';

export type GuideContext = {
  readListId: string;
  title?: string;
};

export type TabParamList = {
  HomeTab: undefined;
  ExploreTab: undefined;
  LibraryTab: { section?: LibraryTabSection } | undefined;
  SettingsTab: undefined;
};

export type RootStackParamList = {
  Tabs: NavigatorScreenParams<TabParamList> | undefined;
  Series: { seriesId: string; title: string };
  Comic: { bookId: string; title?: string; guide?: GuideContext };
  Guide: { readListId: string; title: string };
  Collection: { collectionId: string; title: string };
  Character: { name: string; kind?: string };
  Author: { name: string };
  Reader: { bookId: string; title: string; seriesId: string; guide?: GuideContext };
  Search: undefined;
  AddServer:
    | {
        serverId?: string;
        baseUrl?: string;
        altBaseUrl?: string;
        email?: string;
        authType?: ServerAuthType;
      }
    | undefined;
  SettingsServers: undefined;
  SettingsReading: undefined;
  SettingsAppearance: undefined;
  SettingsOffline: undefined;
  SettingsData: undefined;
  SettingsSecurity: undefined;
  SettingsAbout: undefined;
};

// LibraryScreen vive dentro del Tab.Navigator pero necesita poder navegar
// a 'Series', que vive un nivel arriba en el Stack.Navigator raíz.
export type LibraryScreenProps = CompositeScreenProps<
  BottomTabScreenProps<TabParamList, 'LibraryTab'>,
  NativeStackScreenProps<RootStackParamList>
>;

export type HomeScreenProps = CompositeScreenProps<
  BottomTabScreenProps<TabParamList, 'HomeTab'>,
  NativeStackScreenProps<RootStackParamList>
>;

// Igual que LibraryScreenProps: SettingsScreen necesita navegar a
// 'AddServer', que vive en el Stack raíz.
export type SettingsScreenProps = CompositeScreenProps<
  BottomTabScreenProps<TabParamList, 'SettingsTab'>,
  NativeStackScreenProps<RootStackParamList>
>;
