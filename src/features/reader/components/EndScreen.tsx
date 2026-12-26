import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  CoverRow,
  CoverRowItem,
  LargeCard,
  ScreenBackground,
  SectionTitle,
} from '@shared/components';
import { useTheme } from '@shared/theme';
import type { EndNextBookInfo } from '../endData';

export type EndLoadStatus = 'loading' | 'error' | 'none' | 'ready';
export type EndInProgressStatus = 'loading' | 'error' | 'ready';

interface Props {
  finishedLabel: string;
  topInset: number;
  bottomInset: number;
  leftInset: number;
  rightInset: number;
  onClose: () => void;
  nextStatus: EndLoadStatus;
  nextBook?: EndNextBookInfo;
  noNextMessage: string;
  onRetryNext: () => void;
  onReadNext: () => void;
  onViewSeries?: () => void;
  countdown: number | null;
  onCancelCountdown: () => void;
  inProgressStatus: EndInProgressStatus;
  inProgressItems: CoverRowItem[];
  inProgressEmptyMessage?: string;
  onRetryInProgress: () => void;
  onOpenLibrary: () => void;
  // Zonas de toque de los bordes del paginado para volver a la última página.
  onEdgeTap?: (xRatio: number) => void;
}

// Pantalla de fin del cómic (#105): se ve como una página más tras la última.
// Usa el fondo y los colores de la app para leerse bien en claro y oscuro; la
// tarjeta grande conserva su paleta oscura propia.
export function EndScreen({
  finishedLabel,
  topInset,
  bottomInset,
  leftInset,
  rightInset,
  onClose,
  nextStatus,
  nextBook,
  noNextMessage,
  onRetryNext,
  onReadNext,
  onViewSeries,
  countdown,
  onCancelCountdown,
  inProgressStatus,
  inProgressItems,
  inProgressEmptyMessage = 'No tienes otras lecturas a medias.',
  onRetryInProgress,
  onOpenLibrary,
  onEdgeTap,
}: Props) {
  const { colors, layout, radii, spacing, typography } = useTheme();
  const sidePadding = (inset: number) => Math.max(layout.screenPadding, inset + spacing.md);

  const retryButton = (label: string, onPress: () => void) => (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      activeOpacity={0.8}
      style={[
        styles.pill,
        {
          height: layout.buttonHeight,
          borderRadius: radii.pill,
          backgroundColor: colors.buttonPrimary,
          marginTop: spacing.md,
        },
      ]}>
      <Text style={[typography.button, { color: colors.buttonPrimaryText }]}>Reintentar</Text>
    </TouchableOpacity>
  );

  const nextSection = () => {
    if (nextStatus === 'loading') {
      return (
        <View style={[styles.stateBox, { paddingVertical: spacing.xxl }]}>
          <ActivityIndicator color={colors.textHighlight} />
          <Text
            style={[
              typography.body,
              styles.stateText,
              { color: colors.textSecondary, marginTop: spacing.md },
            ]}>
            Buscando el siguiente…
          </Text>
        </View>
      );
    }
    if (nextStatus === 'error') {
      return (
        <View
          accessibilityRole="alert"
          style={[styles.stateBox, { paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg }]}>
          <Text
            style={[
              typography.bodyStrong,
              styles.stateText,
              { color: colors.text, textAlign: 'center' },
            ]}>
            No se pudo cargar el siguiente.
          </Text>
          {retryButton('Reintentar cargar el siguiente', onRetryNext)}
        </View>
      );
    }
    if (nextStatus === 'none') {
      return (
        <View style={[styles.stateBox, { paddingVertical: spacing.xxl }]}>
          <Text
            style={[
              typography.bodyStrong,
              styles.stateText,
              { color: colors.text, textAlign: 'center' },
            ]}>
            {noNextMessage}
          </Text>
        </View>
      );
    }
    if (!nextBook) {
      return null;
    }
    const cardLabel = [nextBook.title, nextBook.badge, nextBook.subtitle]
      .filter(Boolean)
      .join(', ');
    return (
      <View>
        <LargeCard
          coverUri={nextBook.coverUri}
          title={nextBook.title}
          badge={nextBook.badge}
          subtitle={nextBook.subtitle}
          accessibilityLabel={cardLabel}
          primaryAction={{
            label: nextBook.readLabel,
            onPress: onReadNext,
          }}
          secondaryAction={
            onViewSeries
              ? {
                  label: 'Ver serie',
                  onPress: onViewSeries,
                }
              : undefined
          }
        />
        {countdown !== null && (
          <View style={[styles.countdownRow, { marginTop: spacing.md }]}>
            <Text style={[typography.meta, { color: colors.textSecondary }]}>
              Siguiente en {countdown} s
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Cancelar apertura automática del siguiente cómic"
              onPress={onCancelCountdown}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Text style={[typography.metaStrong, { color: colors.text }]}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  const inProgressState = () => {
    if (inProgressStatus === 'loading') {
      return (
        <View style={[styles.stateBox, { paddingVertical: spacing.xl }]}>
          <ActivityIndicator color={colors.textHighlight} />
          <Text
            style={[
              typography.meta,
              styles.stateText,
              { color: colors.textSecondary, marginTop: spacing.sm },
            ]}>
            Buscando lecturas a medias…
          </Text>
        </View>
      );
    }
    if (inProgressStatus === 'error') {
      return (
        <View
          accessibilityRole="alert"
          style={[styles.stateBox, { paddingVertical: spacing.xl, paddingHorizontal: layout.screenPadding }]}>
          <Text style={[typography.body, styles.stateText, { color: colors.textSecondary }]}>
            No se pudo cargar lo que tienes a medias.
          </Text>
          {retryButton('Reintentar cargar lo que tienes a medias', onRetryInProgress)}
        </View>
      );
    }
    if (inProgressItems.length === 0) {
      return (
        <View
          style={[
            styles.stateBox,
            { paddingVertical: spacing.lg, paddingHorizontal: layout.screenPadding },
          ]}>
          <Text style={[typography.body, styles.stateText, { color: colors.textSecondary }]}>
            {inProgressEmptyMessage}
          </Text>
          {nextStatus === 'none' && (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Ir a la biblioteca"
              onPress={onOpenLibrary}
              activeOpacity={0.8}
              style={[
                styles.pill,
                {
                  height: layout.buttonHeight,
                  borderRadius: radii.pill,
                  backgroundColor: colors.buttonSecondary,
                  marginTop: spacing.md,
                },
              ]}>
              <Text style={[typography.button, { color: colors.text }]}>Ir a la biblioteca</Text>
            </TouchableOpacity>
          )}
        </View>
      );
    }
    return null;
  };

  const hasInProgressItems = inProgressStatus === 'ready' && inProgressItems.length > 0;

  return (
    <ScreenBackground>
      <View
        style={[
          styles.header,
          {
            paddingTop: topInset + spacing.sm,
            paddingLeft: sidePadding(leftInset),
            paddingRight: sidePadding(rightInset),
          },
        ]}>
        <Text
          accessibilityRole="header"
          numberOfLines={1}
          style={[typography.seriesTitle, styles.headerTitle, { color: colors.text }]}>
          {finishedLabel}
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Cerrar lector"
          onPress={onClose}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={styles.closeButton}>
          <Text style={[typography.seriesTitle, { color: colors.text }]}>✕</Text>
        </TouchableOpacity>
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
        contentContainerStyle={{ paddingBottom: bottomInset + spacing.xl }}>
        <View
          style={{
            paddingHorizontal: layout.screenPadding,
            paddingTop: spacing.md,
          }}>
          {nextSection()}
        </View>
        {hasInProgressItems ? (
          <CoverRow title="O cambia de historia" items={inProgressItems} />
        ) : (
          <View>
            <SectionTitle title="O cambia de historia" />
            {inProgressState()}
          </View>
        )}
      </ScrollView>
      {onEdgeTap && (
        <>
          <Pressable
            accessible={false}
            importantForAccessibility="no"
            onPress={() => onEdgeTap(0)}
            style={[styles.edgeZone, styles.edgeLeft, { top: topInset + 52 }]}
          />
          <Pressable
            accessible={false}
            importantForAccessibility="no"
            onPress={() => onEdgeTap(1)}
            style={[styles.edgeZone, styles.edgeRight, { top: topInset + 52 }]}
          />
        </>
      )}
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 8,
  },
  headerTitle: { flex: 1 },
  closeButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateBox: { alignItems: 'center', justifyContent: 'center' },
  stateText: { textAlign: 'center' },
  pill: {
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  edgeZone: {
    position: 'absolute',
    bottom: 0,
    width: 28,
    zIndex: 10,
  },
  edgeLeft: { left: 0 },
  edgeRight: { right: 0 },
});
