import React, { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { EmptyState, SectionTitle } from '@shared/components';
import { useTheme } from '@shared/theme';
import { CustomList, getCustomLists } from '../customLists';
import { CustomListsModal } from './CustomListsModal';

interface Props {
  onOpenSeries: (seriesId: string, title: string) => void;
  header?: React.ReactElement | null;
}

export function ListsSection({ onOpenSeries, header }: Props) {
  const { colors, layout, spacing, radii, typography } = useTheme();
  const [lists, setLists] = useState<CustomList[]>([]);
  const [browseListId, setBrowseListId] = useState<string | undefined>(undefined);
  const [showModal, setShowModal] = useState(false);

  const reload = () => {
    getCustomLists().then(setLists);
  };
  useFocusEffect(useCallback(reload, []));

  const openModal = (listId?: string) => {
    setBrowseListId(listId);
    setShowModal(true);
  };

  const listHeader = (
    <>
      {header}
      <SectionTitle title="Mis listas" subtitle="Se guardan solo en este móvil" />
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Nueva lista"
        onPress={() => openModal(undefined)}
        style={[
          styles.newButton,
          {
            backgroundColor: colors.floatingSurface,
            borderRadius: radii.md,
            marginHorizontal: layout.screenPadding,
          },
        ]}>
        <Text style={[typography.bodyStrong, { color: colors.textHighlight }]}>+ Nueva lista</Text>
      </TouchableOpacity>
    </>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={lists}
        keyExtractor={list => list.id}
        contentContainerStyle={[
          styles.listContent,
          { paddingTop: spacing.md, paddingBottom: spacing.xl },
        ]}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          <View style={{ paddingHorizontal: layout.screenPadding }}>
            <EmptyState message="Crea una lista para agrupar series, por ejemplo «Para este mes»." />
          </View>
        }
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: layout.screenPadding }}>
            <TouchableOpacity
              onPress={() => openModal(item.id)}
              accessibilityRole="button"
              accessibilityLabel={`Abrir lista ${item.name}`}
              style={[
                styles.row,
                { backgroundColor: colors.floatingSurface, borderRadius: radii.md, marginBottom: spacing.sm },
              ]}>
              <View style={styles.flex}>
                <Text style={[typography.bodyStrong, { color: colors.label }]} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={[typography.footnote, styles.secondaryLine, { color: colors.secondaryLabel }]}>
                  {item.seriesIds.length} {item.seriesIds.length === 1 ? 'serie' : 'series'}
                </Text>
              </View>
              <Text style={[typography.sectionTitle, { color: colors.tertiaryLabel }]}>›</Text>
            </TouchableOpacity>
          </View>
        )}
      />
      <CustomListsModal
        visible={showModal}
        browseListId={browseListId}
        onClose={() => {
          setShowModal(false);
          reload();
        }}
        onOpenSeries={onOpenSeries}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  listContent: { flexGrow: 1 },
  flex: { flex: 1 },
  secondaryLine: { marginTop: 2 },
  newButton: { alignItems: 'center', paddingVertical: 12, marginTop: 4 },
  row: { flexDirection: 'row', alignItems: 'center', padding: 14 },
});
