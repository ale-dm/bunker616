import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Book } from '@shared/types/komga';
import { CoverImage } from '@shared/components';
import { bookThumbnailUrl } from '@shared/api/komga';
import { useAuth } from '@features/auth/AuthContext';
import { useTheme } from '@shared/theme';
import { getBookProgressRatio } from '@shared/utils/coverCardData';
import type { OfflineBookRecord } from '@features/offline/offlineStore';
import { localPageUri } from '@features/offline/offlineStore';
import { getOfflineRecordText } from '@features/offline/offlineNaming';
import { getSeriesComicCardData } from '../seriesData';

interface Props {
  book: Book;
  onPress: () => void;
  onToggleRead: () => void;
  isCurrent?: boolean;
}

export function BookListItem({ book, onPress, onToggleRead, isCurrent }: Props) {
  const { credentials } = useAuth();
  const { colors, layout, radii, spacing, typography } = useTheme();
  if (!credentials) {
    return null;
  }
  const data = getSeriesComicCardData(book);
  const read = book.readProgress?.completed === true;
  const progress = getBookProgressRatio(book);
  const accessibilityLabel = [
    data.title,
    data.meta,
    data.detail,
    isCurrent ? 'Vas por aquí' : undefined,
    read ? 'Leído' : undefined,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <View style={[styles.row, { paddingVertical: spacing.sm }]}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={styles.main}
        onPress={onPress}
        activeOpacity={0.75}>
        <View
          style={[
            styles.coverWrapper,
            { borderRadius: layout.coverRadius, backgroundColor: colors.tertiaryBackground },
          ]}>
          <CoverImage
            uri={bookThumbnailUrl(credentials.baseUrl, book.id)}
            style={styles.cover}
          />
        </View>
        <View style={[styles.info, { marginLeft: spacing.md }]}>
          <Text
            numberOfLines={1}
            style={[typography.cardTitle, { color: colors.text }]}>
            {data.title}
          </Text>
          {!!data.meta && (
            <Text
              numberOfLines={1}
              style={[typography.meta, styles.line, { color: colors.textSecondary }]}>
              {data.meta}
            </Text>
          )}
          {!!data.detail && (
            <Text
              numberOfLines={1}
              style={[
                typography.meta,
                styles.line,
                { color: data.detailTone === 'highlight' ? colors.textHighlight : colors.textSecondary },
              ]}>
              {data.detail}
            </Text>
          )}
          {isCurrent && (
            <View
              style={[
                styles.currentLabel,
                {
                  backgroundColor: colors.buttonPrimary,
                  backgroundImage: colors.coverLabelGradient,
                  marginTop: spacing.xs,
                },
              ]}>
              <Text style={[typography.captionStrong, { color: colors.coverLabelText }]}>
                Vas por aquí
              </Text>
            </View>
          )}
          {!read && progress !== undefined && progress > 0 && (
            <View
              style={[
                styles.progressTrack,
                { backgroundColor: colors.tertiaryBackground, marginTop: spacing.xs },
              ]}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${Math.round(progress * 100)}%`, backgroundColor: colors.progress },
                ]}
              />
            </View>
          )}
        </View>
      </TouchableOpacity>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={
          read ? `Marcar ${data.title} como no leído` : `Marcar ${data.title} como leído`
        }
        accessibilityState={{ selected: read }}
        onPress={onToggleRead}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        style={[
          styles.readToggle,
          {
            borderRadius: radii.pill,
            borderColor: read ? colors.success : colors.separator,
          },
          read ? { backgroundColor: colors.success } : styles.transparent,
        ]}>
        <Text
          style={[
            typography.metaStrong,
            { color: read ? colors.buttonPrimaryText : colors.tertiaryLabel },
          ]}>
          ✓
        </Text>
      </TouchableOpacity>
    </View>
  );
}

interface OfflineProps {
  record: OfflineBookRecord;
  onPress: () => void;
}

// Fila de un cómic descargado cuando la serie se ve sin conexión.
export function SeriesOfflineBookListItem({ record, onPress }: OfflineProps) {
  const { colors, layout, spacing, typography } = useTheme();
  const text = getOfflineRecordText(record);
  const firstPage = record.pages[0];
  const accessibilityLabel = [text.title, text.subtitle].filter(Boolean).join(', ');

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      activeOpacity={0.75}
      style={[styles.row, { paddingVertical: spacing.sm }]}>
      <View
        style={[
          styles.coverWrapper,
          { borderRadius: layout.coverRadius, backgroundColor: colors.tertiaryBackground },
        ]}>
        <CoverImage
          uri={firstPage ? localPageUri(record.bookId, firstPage) : ''}
          style={styles.cover}
        />
      </View>
      <View style={[styles.info, { marginLeft: spacing.md }]}>
        <Text numberOfLines={2} style={[typography.cardTitle, { color: colors.text }]}>
          {text.title}
        </Text>
        {!!text.subtitle && (
          <Text
            numberOfLines={1}
            style={[typography.meta, styles.line, { color: colors.textSecondary }]}>
            {text.subtitle}
          </Text>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  coverWrapper: { width: 56, aspectRatio: 2 / 3, overflow: 'hidden' },
  cover: { width: '100%', height: '100%' },
  info: { flex: 1 },
  line: { marginTop: 2 },
  currentLabel: {
    alignSelf: 'flex-start',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressTrack: { height: 4, borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: '100%' },
  readToggle: {
    width: 28,
    height: 28,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  transparent: { backgroundColor: 'transparent' },
});
