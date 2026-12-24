import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  LayoutChangeEvent,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { useTheme } from '@shared/theme';
import { PageSource } from '../types';
import {
  pageIndexFromScrubPosition,
  SCRUB_PREVIEW_DELAY_MS,
  scrubRatioForPage,
} from '../pageScrub';
import {
  READER_BAR_BACKGROUND,
  READER_SHEET_BACKGROUND,
  READER_TEXT,
  READER_TEXT_SECONDARY,
  READER_TRACK,
} from '../readerTheme';

const THUMB_SIZE = 16;
const TRACK_HEIGHT = 4;

interface Props {
  pageCount: number;
  activeIndex: number;
  pageLabel: string;
  timeLeftLabel: string;
  rtl: boolean;
  canPrevious: boolean;
  canNext: boolean;
  bottomInset: number;
  leftInset: number;
  rightInset: number;
  getThumbnailSource: (pageIndex: number) => PageSource | null;
  onJumpToPage: (index: number) => void;
  onPrevious: () => void;
  onNext: () => void;
  onOpenPageGrid: () => void;
}

interface NativeTouchEventLike {
  pageX?: number;
  locationX?: number;
}

function GridIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Rect x={4} y={4} width={7} height={7} rx={1.4} fill={READER_TEXT} />
      <Rect x={13} y={4} width={7} height={7} rx={1.4} fill={READER_TEXT} />
      <Rect x={4} y={13} width={7} height={7} rx={1.4} fill={READER_TEXT} />
      <Rect x={13} y={13} width={7} height={7} rx={1.4} fill={READER_TEXT} />
    </Svg>
  );
}

function ArrowIcon({ direction }: { direction: 'left' | 'right' }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path
        d={direction === 'left' ? 'M16 5 6 12l10 7z' : 'M8 5l10 7-10 7z'}
        fill={READER_TEXT}
      />
    </Svg>
  );
}

export function ReaderBottomBar({
  pageCount,
  activeIndex,
  pageLabel,
  timeLeftLabel,
  rtl,
  canPrevious,
  canNext,
  bottomInset,
  leftInset,
  rightInset,
  getThumbnailSource,
  onJumpToPage,
  onPrevious,
  onNext,
  onOpenPageGrid,
}: Props) {
  const { typography, layout, spacing } = useTheme();
  const [scrubIndex, setScrubIndex] = useState<number | null>(null);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [trackWidth, setTrackWidth] = useState(0);
  const trackRef = useRef<React.ComponentRef<typeof View>>(null);
  const trackWidthRef = useRef(0);
  const trackLeftRef = useRef(0);
  const previewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchActiveRef = useRef(false);
  const pendingGrantRef = useRef(false);
  const lastPageXRef = useRef(0);
  const scrubLatest = useRef({
    count: pageCount,
    rtl,
    goTo: onJumpToPage,
  });

  const clearPreviewTimer = () => {
    if (previewTimerRef.current) {
      clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }
  };

  useEffect(
    () => () => {
      if (previewTimerRef.current) {
        clearTimeout(previewTimerRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    setPreviewFailed(false);
  }, [previewIndex]);

  const measureTrack = (onMeasured: (left: number, width: number) => void) => {
    const view = trackRef.current;
    if (view?.measureInWindow) {
      view.measureInWindow((screenX, _y, measuredWidth) => {
        const width = measuredWidth > 0 ? measuredWidth : trackWidthRef.current;
        trackLeftRef.current = screenX;
        trackWidthRef.current = width;
        setTrackWidth(width);
        onMeasured(screenX, width);
      });
      return;
    }
    onMeasured(trackLeftRef.current, trackWidthRef.current);
  };

  const indexFromPageX = (pageX: number, left: number, width: number) => {
    const { count, rtl: isRtl } = scrubLatest.current;
    return pageIndexFromScrubPosition(pageX - left, width, count, isRtl);
  };

  const pageFromEvent = (nativeEvent: NativeTouchEventLike) => {
    // `pageX` es la posición en la pantalla; el despacho puede cambiar el
    // objetivo del toque (y con él `locationX`), así que no se usa locationX.
    const pageX = typeof nativeEvent.pageX === 'number' ? nativeEvent.pageX : 0;
    return indexFromPageX(pageX, trackLeftRef.current, trackWidthRef.current);
  };

  const schedulePreview = (index: number) => {
    clearPreviewTimer();
    previewTimerRef.current = setTimeout(() => {
      previewTimerRef.current = null;
      setPreviewIndex(index);
    }, SCRUB_PREVIEW_DELAY_MS);
  };

  const updateScrub = (index: number) => {
    setScrubIndex(index);
    schedulePreview(index);
  };

  const scrubResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: event => {
        const pageX = event.nativeEvent.pageX;
        lastPageXRef.current = typeof pageX === 'number' ? pageX : 0;
        touchActiveRef.current = true;
        pendingGrantRef.current = true;
        // La barra puede cambiar de sitio sin cambiar su layout local (girar
        // de horizontal izquierdo a derecho muda los insets): se mide en
        // cada toque y el primer índice usa la medida nueva.
        measureTrack((left, width) => {
          if (!touchActiveRef.current) {
            return;
          }
          pendingGrantRef.current = false;
          updateScrub(indexFromPageX(lastPageXRef.current, left, width));
        });
      },
      onPanResponderMove: event => {
        const pageX = event.nativeEvent.pageX;
        if (typeof pageX === 'number') {
          lastPageXRef.current = pageX;
        }
        if (pendingGrantRef.current) {
          return;
        }
        updateScrub(pageFromEvent(event.nativeEvent));
      },
      onPanResponderRelease: event => {
        const pageX = event.nativeEvent.pageX;
        if (typeof pageX === 'number') {
          lastPageXRef.current = pageX;
        }
        touchActiveRef.current = false;
        const wasPending = pendingGrantRef.current;
        pendingGrantRef.current = false;
        clearPreviewTimer();
        setScrubIndex(null);
        setPreviewIndex(null);
        if (wasPending) {
          measureTrack((left, width) => {
            scrubLatest.current.goTo(indexFromPageX(lastPageXRef.current, left, width));
          });
        } else {
          scrubLatest.current.goTo(pageFromEvent(event.nativeEvent));
        }
      },
      onPanResponderTerminate: () => {
        touchActiveRef.current = false;
        pendingGrantRef.current = false;
        clearPreviewTimer();
        setScrubIndex(null);
        setPreviewIndex(null);
      },
    }),
  ).current;

  scrubLatest.current = {
    count: pageCount,
    rtl,
    goTo: onJumpToPage,
  };

  const handleTrackLayout = (event: LayoutChangeEvent) => {
    const { width, x } = event.nativeEvent.layout;
    trackWidthRef.current = width;
    trackLeftRef.current = x;
    setTrackWidth(width);
    trackRef.current?.measureInWindow?.((screenX, _y, measuredWidth) => {
      trackLeftRef.current = screenX;
      if (measuredWidth > 0) {
        trackWidthRef.current = measuredWidth;
        setTrackWidth(measuredWidth);
      }
    });
  };

  const shownIndex = scrubIndex ?? activeIndex;
  const ratio = scrubRatioForPage(shownIndex, pageCount);
  const thumbOffset = ratio * trackWidth - THUMB_SIZE / 2;
  const previewSource = useMemo(
    () => (previewIndex !== null ? getThumbnailSource(previewIndex) : null),
    [previewIndex, getThumbnailSource],
  );

  const leftEnabled = rtl ? canNext : canPrevious;
  const rightEnabled = rtl ? canPrevious : canNext;
  const leftAction = rtl ? onNext : onPrevious;
  const rightAction = rtl ? onPrevious : onNext;
  const leftLabel = rtl ? 'Página siguiente' : 'Página anterior';
  const rightLabel = rtl ? 'Página anterior' : 'Página siguiente';

  return (
    <View
      style={[
        styles.overlayBottom,
        {
          paddingBottom: bottomInset + 12,
          paddingLeft: Math.max(layout.screenPadding, leftInset + spacing.md),
          paddingRight: Math.max(layout.screenPadding, rightInset + spacing.md),
        },
      ]}>
      {scrubIndex !== null && (
        <View pointerEvents="none" style={styles.previewWrap}>
          <View style={styles.previewCard}>
            <Text style={[typography.metaStrong, styles.previewNumber]}>
              Página {scrubIndex + 1} de {pageCount}
            </Text>
            {previewSource && !previewFailed && (
              <Image
                source={previewSource}
                style={styles.previewImage}
                resizeMode="contain"
                onError={() => setPreviewFailed(true)}
              />
            )}
          </View>
        </View>
      )}
      <View
        style={styles.scrubArea}
        accessibilityRole="adjustable"
        accessibilityLabel={`Progreso del número, página ${activeIndex + 1} de ${pageCount}`}
        accessibilityValue={{ min: 1, max: Math.max(1, pageCount), now: activeIndex + 1 }}
        accessibilityActions={[
          { name: 'increment', label: 'Página siguiente' },
          { name: 'decrement', label: 'Página anterior' },
        ]}
        onAccessibilityAction={event => {
          if (event.nativeEvent.actionName === 'increment') {
            onNext();
          } else if (event.nativeEvent.actionName === 'decrement') {
            onPrevious();
          }
        }}
        {...scrubResponder.panHandlers}>
        <View
          ref={trackRef}
          pointerEvents="none"
          onLayout={handleTrackLayout}
          style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              rtl ? styles.progressFillRtl : styles.progressFillLtr,
              { width: `${ratio * 100}%` },
            ]}
          />
          <View
            style={[
              styles.progressThumb,
              rtl ? { right: thumbOffset } : { left: thumbOffset },
            ]}
          />
        </View>
      </View>
      <View style={styles.bottomRow}>
        <View style={styles.infoGroup}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Abrir cuadrícula de páginas"
            onPress={onOpenPageGrid}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={styles.gridButton}>
            <GridIcon />
          </TouchableOpacity>
          <View style={styles.counterBlock}>
            <Text style={[typography.bodyMedium, styles.pageCounter]} numberOfLines={1}>
              {pageLabel}
            </Text>
            <Text style={[typography.meta, styles.timeLeft]} numberOfLines={1}>
              {timeLeftLabel}
            </Text>
          </View>
        </View>
        <View style={styles.navGroup}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={leftLabel}
            accessibilityState={{ disabled: !leftEnabled }}
            disabled={!leftEnabled}
            onPress={leftAction}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={[styles.arrowButton, !leftEnabled && styles.arrowDisabled]}>
            <ArrowIcon direction="left" />
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={rightLabel}
            accessibilityState={{ disabled: !rightEnabled }}
            disabled={!rightEnabled}
            onPress={rightAction}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={[styles.arrowButton, !rightEnabled && styles.arrowDisabled]}>
            <ArrowIcon direction="right" />
          </TouchableOpacity>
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
    paddingTop: 14,
    backgroundColor: READER_BAR_BACKGROUND,
  },
  previewWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: '100%',
    alignItems: 'center',
    marginBottom: 12,
  },
  previewCard: {
    backgroundColor: 'rgba(20,19,22,0.96)',
    borderRadius: 12,
    padding: 8,
    alignItems: 'center',
    maxWidth: 180,
  },
  previewNumber: { color: READER_TEXT, marginBottom: 6 },
  previewImage: {
    width: 96,
    aspectRatio: 2 / 3,
    borderRadius: 6,
    backgroundColor: READER_SHEET_BACKGROUND,
  },
  scrubArea: { paddingVertical: 12, marginVertical: -12, justifyContent: 'center' },
  progressTrack: {
    height: TRACK_HEIGHT,
    backgroundColor: READER_TRACK,
    borderRadius: TRACK_HEIGHT / 2,
  },
  progressFill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    backgroundColor: READER_TEXT,
    borderRadius: TRACK_HEIGHT / 2,
  },
  progressFillLtr: { left: 0 },
  progressFillRtl: { right: 0 },
  progressThumb: {
    position: 'absolute',
    top: (TRACK_HEIGHT - THUMB_SIZE) / 2,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    backgroundColor: READER_TEXT,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  infoGroup: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  gridButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterBlock: { flex: 1, marginHorizontal: 4 },
  pageCounter: { color: READER_TEXT },
  timeLeft: { color: READER_TEXT_SECONDARY, marginTop: 1 },
  navGroup: { flexDirection: 'row', alignItems: 'center' },
  arrowButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowDisabled: { opacity: 0.3 },
});
