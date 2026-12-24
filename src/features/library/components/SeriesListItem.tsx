import { seriesCoverUri } from '@features/library/coverStore';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Series } from '@shared/types/komga';
import { CoverImage, Badge } from '@shared/components';
import { useAuth } from '@features/auth/AuthContext';
import { useTheme } from '@shared/theme';
import { getSeriesText } from '@shared/utils/comicNaming';

interface Props {
  series: Series;
  onPress: () => void;
}

export function SeriesListItem({ series, onPress }: Props) {
  const { credentials } = useAuth();
  const { colors, radii, spacing, typography } = useTheme();
  if (!credentials) {
    return null;
  }
  const hasProgress = series.booksInProgressCount > 0;
  const badgeCount = hasProgress ? series.booksInProgressCount : series.booksUnreadCount;
  const seriesText = getSeriesText(series);
  const title = seriesText.name || series.metadata.title || series.name;
  const readPercent =
    series.booksCount > 0
      ? Math.min(100, Math.round((series.booksReadCount / series.booksCount) * 100))
      : 0;
  const readLabel = readPercent > 0 ? `${readPercent}% leído` : undefined;
  const statusLabel =
    badgeCount > 0 ? `${badgeCount} ${hasProgress ? 'en curso' : 'sin leer'}` : undefined;
  const accessibilityLabel = [title, seriesText.years, seriesText.count, readLabel, statusLabel]
    .filter(Boolean)
    .join(', ');

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[styles.row, { paddingVertical: spacing.sm }]}
      onPress={onPress}
      activeOpacity={0.7}>
      <View style={[styles.coverWrapper, { borderRadius: radii.sm, backgroundColor: colors.tertiaryBackground }]}>
        <CoverImage uri={seriesCoverUri(credentials.baseUrl, series.id)} style={styles.cover} />
        <Badge count={badgeCount} tone={hasProgress ? 'progress' : 'accent'} />
      </View>
      <View style={[styles.info, { marginLeft: spacing.md }]}>
        <Text style={[typography.headline, { color: colors.label }]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[typography.footnote, { color: colors.secondaryLabel, marginTop: 2 }]}>
          {[seriesText.count, readLabel].filter(Boolean).join(' · ')}
        </Text>
        {readPercent > 0 && (
          <View style={[styles.progressTrack, { backgroundColor: colors.tertiaryBackground, marginTop: spacing.xs }]}>
            <View style={[styles.progressFill, { width: `${readPercent}%`, backgroundColor: colors.progress }]} />
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  coverWrapper: { width: 48, aspectRatio: 2 / 3, overflow: 'hidden' },
  cover: { width: '100%', height: '100%' },
  info: { flex: 1 },
  progressTrack: { height: 3, borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: '100%' },
});
