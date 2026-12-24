import type { ComponentType } from 'react';
import type { HomeScreenProps } from '@navigation/types';
import { HeroSection } from './components/HeroSection';
import { ContinueReadingSection } from './components/ContinueReadingSection';
import { FollowingUpdatesSection } from './components/FollowingUpdatesSection';
import { GuidesSection } from './components/GuidesSection';
import { ContinueGuideSection } from './components/ContinueGuideSection';
import { AuthorSection } from './components/AuthorSection';
import { RecentSection } from './components/RecentSection';

export interface HomeSectionProps {
  navigation: HomeScreenProps['navigation'];
}

export type HomeSectionId =
  | 'hero'
  | 'continue-reading'
  | 'following-updates'
  | 'guides'
  | 'continue-guide'
  | 'author'
  | 'recent';

export interface HomeSectionDefinition {
  id: HomeSectionId;
  Component: ComponentType<HomeSectionProps>;
}

// #111 ordenará estas secciones desde Ajustes: basta con mover o quitar
// entradas de esta lista.
export const HOME_SECTIONS: HomeSectionDefinition[] = [
  { id: 'hero', Component: HeroSection },
  { id: 'continue-reading', Component: ContinueReadingSection },
  { id: 'following-updates', Component: FollowingUpdatesSection },
  { id: 'guides', Component: GuidesSection },
  { id: 'continue-guide', Component: ContinueGuideSection },
  { id: 'author', Component: AuthorSection },
  { id: 'recent', Component: RecentSection },
];
