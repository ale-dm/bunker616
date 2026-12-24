import { seriesCoverUri } from '@features/library/coverStore';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Series } from '@shared/types/komga';
import { CoverImage } from '@shared/components';
import { useAuth } from '@features/auth/AuthContext';
import { useTheme } from '@shared/theme';
import { getSeriesText } from '@shared/utils/comicNaming';
import {
  getSeriesProgressLabel,
  getSeriesProgressRatio,
  getSeriesUnreadLabel,
} from '@shared/utils/coverCardData';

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
  const seriesText = getSeriesText(series);
  const title = seriesText.name || series.metadata.title || series.name;
  const progress = getSeriesProgressRatio(series);
  const unreadLabel = getSeriesUnreadLabel(series);
  const accessibilityLabel = [
    title,
    seriesText.years,
    seriesText.count,
    getSeriesProgressLabel(series),
    unreadLabel,
  ]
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
      </View>
      <View style={[styles.info, { marginLeft: spacing.md }]}>
        <Text style={[typography.headline, { color: colors.label }]} numberOfLines={1}>
          {title}
        </Text>
        <Text style={[typography.footnote, { color: colors.secondaryLabel, marginTop: 2 }]}>
          {[seriesText.years, seriesText.count].filter(Boolean).join(' · ')}
        </Text>
        {!!unreadLabel && (
          <Text style={[typography.footnote, styles.metaLine, { color: colors.textHighlight }]}>
            {unreadLabel}
          </Text>
        )}
        {progress !== undefined && progress > 0 && (
          <View style={[styles.progressTrack, { backgroundColor: colors.tertiaryBackground, marginTop: spacing.xs }]}>
            <View style={[styles.progressFill, { width: `${progress * 100}%`, backgroundColor: colors.progress }]} />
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
  metaLine: { marginTop: 2 },
  progressTrack: { height: 3, borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: '100%' },
});
