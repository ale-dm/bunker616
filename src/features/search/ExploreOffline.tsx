import React, { useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  CoverCard,
  CoverGrid,
  CoverGridLayout,
  EmptyState,
  SectionTitle,
} from '@shared/components';
import { useTheme } from '@shared/theme';
import type { OfflineBookRecord } from '@features/offline/offlineStore';
import { localPageUri } from '@features/offline/offlineStore';
import { getOfflineRecordText } from '@features/offline/offlineNaming';
import { filterOfflineRecordsByTerm } from './exploreData';

interface Props {
  records: readonly OfflineBookRecord[];
  term: string;
  emptyMessage: string;
  onOpenBook: (record: OfflineBookRecord) => void;
}

// Resultados sin conexión (o con el filtro «Descargado» si se necesita): solo
// los números descargados, buscando en su título y serie.
export function ExploreOffline({ records, term, emptyMessage, onOpenBook }: Props) {
  const { layout, spacing } = useTheme();
  const visible = useMemo(() => filterOfflineRecordsByTerm(records, term), [records, term]);

  const renderRecord = useCallback(
    (record: OfflineBookRecord, _index: number, gridLayout: CoverGridLayout) => {
      const text = getOfflineRecordText(record);
      const firstPage = record.pages[0];
      return (
        <CoverCard
          coverUri={firstPage ? localPageUri(record.bookId, firstPage) : ''}
          title={text.title}
          meta={text.subtitle}
          width={gridLayout.cardWidth}
          onPress={() => onOpenBook(record)}
          style={styles.card}
        />
      );
    },
    [onOpenBook],
  );

  if (visible.length === 0) {
    return (
      <View style={{ paddingHorizontal: layout.screenPadding }}>
        <EmptyState message={emptyMessage} />
      </View>
    );
  }

  return (
    <CoverGrid
      data={visible}
      keyExtractor={record => record.bookId}
      renderItem={renderRecord}
      header={
        <View style={{ marginHorizontal: -layout.screenPadding }}>
          <SectionTitle title={term.trim() ? 'Descargas' : 'Descargados'} />
        </View>
      }
      contentContainerStyle={[styles.content, { paddingBottom: spacing.xl }]}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 0 },
  card: { marginBottom: 18 },
});
