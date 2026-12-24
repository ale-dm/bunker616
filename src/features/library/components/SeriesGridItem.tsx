import { seriesCoverUri } from '@features/library/coverStore';
import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Series } from '@shared/types/komga';
import { CoverImage, Badge } from '@shared/components';
import { getSeriesText } from '@shared/utils/comicNaming';
import { useAuth } from '@features/auth/AuthContext';
import { useTheme } from '@shared/theme';

interface Props {
  series: Series;
  onPress: () => void;
  columns?: number;
}

export function SeriesGridItem({ series, onPress, columns = 3 }: Props) {
  const { credentials } = useAuth();
  const { colors, radii, typography, spacing } = useTheme();
  if (!credentials) {
    return null;
  }
  const hasProgress = series.booksInProgressCount > 0;
  const badgeCount = hasProgress ? series.booksInProgressCount : series.booksUnreadCount;
  const seriesText = getSeriesText(series);
  const seriesName = seriesText.name || series.metadata.title || series.name;
  const seriesYears = seriesText.years;
  const readPercent =
    series.booksCount > 0
      ? Math.min(100, Math.round((series.booksReadCount / series.booksCount) * 100))
      : 0;

  return (
    <TouchableOpacity accessibilityRole="button" style={[styles.card, { width: `${100 / columns - 2}%` }]} onPress={onPress} activeOpacity={0.8}>
      <View style={[styles.shadowWrapper, { shadowColor: colors.label }]}>
        <View
          style={[
            styles.coverWrapper,
            { borderRadius: radii.md, backgroundColor: colors.tertiaryBackground },
          ]}>
          <CoverImage uri={seriesCoverUri(credentials.baseUrl, series.id)} style={styles.cover} />
          <Badge count={badgeCount} tone={hasProgress ? 'progress' : 'accent'} />
          {series.booksCount > 0 && (
            <View style={[styles.progressTrack, { backgroundColor: colors.coverProgressTrack }]}>
              <View style={[styles.progressFill, { width: `${readPercent}%`, backgroundColor: colors.progress }]} />
            </View>
          )}
        </View>
      </View>
      <Text
        numberOfLines={2}
        style={[typography.footnote, { color: colors.label, marginTop: spacing.xs }]}>
        {seriesName}
      </Text>
      {!!seriesYears && (
        <Text
          numberOfLines={1}
          style={[typography.caption, { color: colors.secondaryLabel, marginTop: spacing.xs }]}>
          {seriesYears}
        </Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 18 },
  shadowWrapper: {
    aspectRatio: 2 / 3,
    ...Platform.select({
      ios: {
        shadowOpacity: 0.15,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 3 },
      },
      android: { elevation: 3 },
    }),
  },
  coverWrapper: {
    flex: 1,
    overflow: 'hidden',
  },
  cover: { width: '100%', height: '100%' },
  progressTrack: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3 },
  progressFill: { height: '100%' },
});
