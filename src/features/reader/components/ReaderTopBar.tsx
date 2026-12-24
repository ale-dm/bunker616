import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { useTheme } from '@shared/theme';
import { FitMode } from '../readerPrefs';
import { READER_BAR_BACKGROUND, READER_TEXT } from '../readerTheme';

interface Props {
  title: string;
  topInset: number;
  leftInset: number;
  rightInset: number;
  showFitMode: boolean;
  fitMode: FitMode;
  onBack: () => void;
  onToggleFitMode: () => void;
  onMore: () => void;
}

function BackIcon() {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      <Path
        d="M15 5 8 12l7 7"
        stroke={READER_TEXT}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

// Marco con dos flechas (arriba y abajo): ajuste de página completa/llenar.
function FitIcon() {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      <Rect
        x={5}
        y={9.5}
        width={14}
        height={5}
        rx={1.5}
        stroke={READER_TEXT}
        strokeWidth={1.8}
        fill="none"
      />
      <Path
        d="m9 7 3-3 3 3M9 17l3 3 3-3"
        stroke={READER_TEXT}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

function MoreIcon() {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      <Path
        d="M6 12h.01M12 12h.01M18 12h.01"
        stroke={READER_TEXT}
        strokeWidth={2.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function ReaderTopBar({
  title,
  topInset,
  leftInset,
  rightInset,
  showFitMode,
  fitMode,
  onBack,
  onToggleFitMode,
  onMore,
}: Props) {
  const { typography, layout, spacing } = useTheme();
  const fitLabel = fitMode === 'contain' ? 'completa' : 'llenar';

  return (
    <View
      style={[
        styles.overlayTop,
        {
          paddingTop: topInset + 8,
          paddingLeft: Math.max(layout.screenPadding, leftInset + spacing.md),
          paddingRight: Math.max(layout.screenPadding, rightInset + spacing.md),
        },
      ]}>
      <View style={styles.side}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Volver"
          onPress={onBack}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={styles.iconButton}>
          <BackIcon />
        </TouchableOpacity>
      </View>
      <Text
        accessibilityRole="header"
        style={[typography.button, styles.title, { color: READER_TEXT }]}
        numberOfLines={1}>
        {title}
      </Text>
      <View style={[styles.side, styles.sideRight]}>
        {showFitMode && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`Ajuste de página: ${fitLabel}`}
            accessibilityHint="Toca para cambiar entre completa y llenar"
            onPress={onToggleFitMode}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={styles.iconButton}>
            <FitIcon />
          </TouchableOpacity>
        )}
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Más opciones"
          onPress={onMore}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={styles.iconButton}>
          <MoreIcon />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlayTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 10,
    backgroundColor: READER_BAR_BACKGROUND,
  },
  side: { width: 96, flexDirection: 'row', alignItems: 'center' },
  sideRight: { justifyContent: 'flex-end' },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1, textAlign: 'center' },
});
