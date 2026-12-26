import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LibraryScreenProps, LibraryTabSection } from '@navigation/types';
import { ScreenBackground, TabPills } from '@shared/components';
import { useTheme } from '@shared/theme';
import { useOfflineState } from '@features/offline/offlineMode';
import { CollectionsSection, useCollectionsQuery } from './components/CollectionsSection';
import { DownloadsSection } from './components/DownloadsSection';
import { GuidesSection } from './components/GuidesSection';
import { SeriesSection } from './components/SeriesSection';

const SECTION_OPTIONS: { value: LibraryTabSection; label: string }[] = [
  { value: 'biblioteca', label: 'Series' },
  { value: 'guias', label: 'Guías' },
  { value: 'colecciones', label: 'Colecciones' },
  { value: 'descargas', label: 'Descargas' },
];

function SectionPanel({
  active,
  testID,
  children,
}: {
  active: boolean;
  testID: string;
  children: React.ReactNode;
}) {
  return (
    <View
      testID={testID}
      pointerEvents={active ? 'auto' : 'none'}
      accessibilityElementsHidden={!active}
      importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
      style={[styles.panel, active ? styles.panelActive : styles.panelHidden]}>
      {children}
    </View>
  );
}

export function LibraryScreen({ navigation, route }: LibraryScreenProps) {
  const { colors, layout, spacing, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const { offline, manual } = useOfflineState();
  const [section, setSection] = useState<LibraryTabSection>('biblioteca');
  const wasOffline = useRef(false);

  const collectionsQuery = useCollectionsQuery(!offline);
  const collections = useMemo(
    () => collectionsQuery.data?.pages.flatMap(page => page.content ?? []) ?? [],
    [collectionsQuery.data],
  );
  const hideCollections = collectionsQuery.isSuccess && collections.length === 0;
  const sectionOptions = useMemo(
    () =>
      hideCollections
        ? SECTION_OPTIONS.filter(option => option.value !== 'colecciones')
        : SECTION_OPTIONS,
    [hideCollections],
  );
  const activeSection: LibraryTabSection =
    section === 'colecciones' && hideCollections ? 'biblioteca' : section;

  useEffect(() => {
    const requested = route.params?.section;
    if (requested) {
      setSection(requested);
      navigation.setParams({ section: undefined });
    }
  }, [route.params?.section, navigation]);

  useEffect(() => {
    if (section === 'colecciones' && hideCollections) {
      setSection('biblioteca');
    }
  }, [section, hideCollections]);

  // Al pasar a modo sin conexión, Biblioteca abre directamente lo descargado;
  // si después se elige otro apartado, se queda en él y explica la situación.
  useEffect(() => {
    if (offline && !wasOffline.current && section === 'biblioteca') {
      setSection('descargas');
    }
    wasOffline.current = offline;
  }, [offline, section]);

  const openSeries = useCallback(
    (seriesId: string, title: string) => {
      navigation.navigate('Series', { seriesId, title });
    },
    [navigation],
  );

  const offlineMessage = manual
    ? 'Modo sin conexión: solo se muestran los números descargados.'
    : 'Sin conexión con el servidor: solo se muestran los números descargados.';

  return (
    <ScreenBackground style={{ paddingTop: insets.top }}>
      <View style={[styles.header, { paddingHorizontal: layout.screenPadding, marginTop: spacing.sm }]}>
        <Text
          accessibilityRole="header"
          style={[typography.screenTitle, { color: colors.text }]}>
          Biblioteca
        </Text>
      </View>
      <TabPills
        options={sectionOptions}
        value={activeSection}
        onChange={setSection}
        style={{ marginTop: spacing.md }}
      />
      {offline && (
        <Text
          style={[
            typography.meta,
            {
              color: colors.textSecondary,
              paddingHorizontal: layout.screenPadding,
              marginTop: spacing.sm,
            },
          ]}>
          {offlineMessage}
        </Text>
      )}

      <View style={styles.panels}>
        <SectionPanel active={activeSection === 'biblioteca'} testID="library-panel-series">
          <SeriesSection
            onOpenSeries={openSeries}
            offline={offline}
            offlineMessage="En modo sin conexión no se pueden ver las series. Mira tus números descargados en Descargas."
          />
        </SectionPanel>
        <SectionPanel active={activeSection === 'guias'} testID="library-panel-guides">
          <GuidesSection
            active={activeSection === 'guias'}
            offline={offline}
            onOpenSeries={openSeries}
            onOpenGuide={guide =>
              navigation.navigate('Guide', { readListId: guide.id, title: guide.name })
            }
          />
        </SectionPanel>
        <SectionPanel active={activeSection === 'colecciones'} testID="library-panel-collections">
          <CollectionsSection
            query={collectionsQuery}
            offline={offline}
            onOpenCollection={collection =>
              navigation.navigate('Collection', {
                collectionId: collection.id,
                title: collection.name,
              })
            }
          />
        </SectionPanel>
        <SectionPanel active={activeSection === 'descargas'} testID="library-panel-downloads">
          <DownloadsSection />
        </SectionPanel>
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  header: {},
  panels: { flex: 1, position: 'relative' },
  panel: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  panelActive: { opacity: 1, zIndex: 1 },
  panelHidden: { opacity: 0, zIndex: 0 },
});
