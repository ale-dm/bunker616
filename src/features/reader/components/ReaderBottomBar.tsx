import React, { useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { READER_ACCENT, READER_HIGHLIGHT } from '../readerTheme';

interface Props {
  pageCount: number;
  activeIndex: number;
  isBookmarked: boolean;
  timeLeftLabel: string;
  bottomInset: number;
  onToggleBookmark: () => void;
  onOpenSettings: () => void;
  onJumpToPage: (index: number) => void;
}

export function ReaderBottomBar({
  pageCount,
  activeIndex,
  isBookmarked,
  timeLeftLabel,
  bottomInset,
  onToggleBookmark,
  onOpenSettings,
  onJumpToPage,
}: Props) {
  const [scrubIndex, setScrubIndex] = useState<number | null>(null);
  const trackWidthRef = useRef(0);
  const scrubLatest = useRef({ count: 0, goTo: (_index: number) => {} });

  const indexFromX = (x: number) => {
    const { count } = scrubLatest.current;
    const width = trackWidthRef.current;
    if (count <= 1 || width <= 0) {
      return 0;
    }
    const ratio = Math.min(1, Math.max(0, x / width));
    return Math.round(ratio * (count - 1));
  };

  const scrubResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: event => setScrubIndex(indexFromX(event.nativeEvent.locationX)),
      onPanResponderMove: event => setScrubIndex(indexFromX(event.nativeEvent.locationX)),
      onPanResponderRelease: event => {
        const index = indexFromX(event.nativeEvent.locationX);
        setScrubIndex(null);
        scrubLatest.current.goTo(index);
      },
      onPanResponderTerminate: () => setScrubIndex(null),
    }),
  ).current;

  scrubLatest.current = {
    count: pageCount,
    goTo: onJumpToPage,
  };

  const progressRatio = pageCount > 0 ? (activeIndex + 1) / pageCount : 0;

  return (
    <View style={[styles.overlayBottom, { paddingBottom: bottomInset + 8 }]}>
      <View style={styles.bottomRow}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={isBookmarked ? 'Quitar marcador' : 'Marcar página'}
          onPress={onToggleBookmark}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Text style={[styles.barButton, { color: isBookmarked ? READER_HIGHLIGHT : '#FFFFFF' }]}>
            {isBookmarked ? '★' : '☆'}
          </Text>
        </TouchableOpacity>
        <Text style={styles.timeLeft}>{timeLeftLabel}</Text>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Ajustes de lectura"
          onPress={onOpenSettings}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={styles.settingsButton}>
          <Text style={styles.settingsButtonText}>Aa</Text>
        </TouchableOpacity>
      </View>
      {scrubIndex !== null && (
        <Text style={styles.scrubLabel}>Página {scrubIndex + 1} de {pageCount}</Text>
      )}
      <View
        style={styles.scrubArea}
        onLayout={event => {
          trackWidthRef.current = event.nativeEvent.layout.width;
        }}
        accessibilityRole="adjustable"
        accessibilityLabel={`Progreso del número, página ${activeIndex + 1} de ${pageCount}`}
        {...scrubResponder.panHandlers}>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${(scrubIndex !== null ? (scrubIndex + 1) / Math.max(1, pageCount) : progressRatio) * 100}%`,
              },
            ]}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlayBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  bottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  barButton: { fontSize: 22 },
  settingsButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  settingsButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  timeLeft: { color: '#c7c7d1', fontSize: 11, marginTop: 4, marginBottom: 6 },
  scrubLabel: { color: '#FFFFFF', fontSize: 13, fontWeight: '700', textAlign: 'center', marginBottom: 6 },
  scrubArea: { paddingVertical: 12, marginVertical: -12 },
  progressTrack: {
    height: 3,
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: READER_ACCENT },
});
