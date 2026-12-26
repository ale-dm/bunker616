import React from 'react';
import { StyleSheet } from 'react-native';
import { bookThumbnailUrl } from '@shared/api/komga';
import { CoverCard } from '@shared/components';
import type { OfflineBookRecord } from '@features/offline/offlineStore';
import { localPageUri } from '@features/offline/offlineStore';
import { getOfflineRecordText } from '@features/offline/offlineNaming';
import { Book } from '@shared/types/komga';
import { getBookProgressRatio } from '@shared/utils/coverCardData';
import { getSeriesComicCardData } from '../seriesData';

interface Props {
  book: Book;
  baseUrl: string;
  width: number;
  isCurrent?: boolean;
  onPress: () => void;
}

export function SeriesComicCard({ book, baseUrl, width, isCurrent, onPress }: Props) {
  const data = getSeriesComicCardData(book);
  const read = book.readProgress?.completed === true;
  return (
    <CoverCard
      coverUri={baseUrl ? bookThumbnailUrl(baseUrl, book.id) : ''}
      title={data.title}
      meta={data.meta}
      detail={data.detail}
      detailTone={data.detailTone}
      progress={getBookProgressRatio(book)}
      read={read}
      label={isCurrent ? 'Vas por aquí' : undefined}
      width={width}
      onPress={onPress}
      style={styles.card}
    />
  );
}

interface OfflineProps {
  record: OfflineBookRecord;
  width: number;
  onPress: () => void;
}

export function SeriesOfflineComicCard({ record, width, onPress }: OfflineProps) {
  const text = getOfflineRecordText(record);
  const firstPage = record.pages[0];
  return (
    <CoverCard
      coverUri={firstPage ? localPageUri(record.bookId, firstPage) : ''}
      title={text.title}
      meta={text.subtitle}
      width={width}
      onPress={onPress}
      style={styles.card}
    />
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 18 },
});
