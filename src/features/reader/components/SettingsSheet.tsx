import React from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '@shared/theme';
import { ReaderBackground } from '../readerBackground';
import { FitMode, PageLayout } from '../readerPrefs';
import {
  READER_ACCENT,
  READER_DANGER,
  READER_DIM_LEVELS,
  READER_LINK,
  READER_SHEET_BACKGROUND,
  READER_TEXT,
  READER_TEXT_SECONDARY,
} from '../readerTheme';
import { TapZones } from '../tapZones';
import { ReaderChip } from './ReaderChip';

type ReaderMode = 'paged' | 'webtoon';

const BACKGROUND_LABELS: Record<ReaderBackground, string> = {
  black: 'Negro',
  sepia: 'Sepia',
  white: 'Blanco',
  dynamic: 'Dinámico',
};

interface Props {
  visible: boolean;
  onClose: () => void;
  readerMode: ReaderMode;
  onChangeReaderMode: (mode: ReaderMode) => void;
  rtl: boolean;
  onChangeRtl: (rtl: boolean) => void;
  tapZones: TapZones;
  onChangeTapZones: (tapZones: TapZones) => void;
  pageLayout: PageLayout;
  onChangePageLayout: (pageLayout: PageLayout) => void;
  splitSpreads: boolean;
  onToggleSplitSpreads: () => void;
  fitMode: FitMode;
  onChangeFitMode: (fitMode: FitMode) => void;
  cropMargins: boolean;
  onToggleCropMargins: () => void;
  background: ReaderBackground;
  onChangeBackground: (background: ReaderBackground) => void;
  dimIndex: number;
  onChangeDimIndex: (dimIndex: number) => void;
  incognito: boolean;
  onToggleIncognito: () => void;
  libraryId?: string;
  presetStatus: { series: boolean; library: boolean };
  onSaveSeries: () => void;
  onSaveLibrary: () => void;
  onRemoveSeriesPreset: () => void;
}

export function SettingsSheet({
  visible,
  onClose,
  readerMode,
  onChangeReaderMode,
  rtl,
  onChangeRtl,
  tapZones,
  onChangeTapZones,
  pageLayout,
  onChangePageLayout,
  splitSpreads,
  onToggleSplitSpreads,
  fitMode,
  onChangeFitMode,
  cropMargins,
  onToggleCropMargins,
  background,
  onChangeBackground,
  dimIndex,
  onChangeDimIndex,
  incognito,
  onToggleIncognito,
  libraryId,
  presetStatus,
  onSaveSeries,
  onSaveLibrary,
  onRemoveSeriesPreset,
}: Props) {
  const { typography, layout, spacing, radii } = useTheme();
  const sheetStyle = {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: layout.screenPadding,
    paddingTop: spacing.lg,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity
        accessibilityRole="button"
        style={styles.settingsBackdrop}
        activeOpacity={1}
        onPress={onClose}>
        <TouchableOpacity
          accessibilityRole="button"
          activeOpacity={1}
          style={[styles.settingsSheet, sheetStyle]}>
          <View style={styles.settingsHeader}>
            <Text accessibilityRole="header" style={[typography.sectionTitle, styles.settingsTitle]}>
              Ajustes de lectura
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Cerrar ajustes de lectura"
              onPress={onClose}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={[typography.bodyStrong, styles.settingsClose]}>Cerrar</Text>
            </TouchableOpacity>
          </View>
          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={[typography.captionStrong, styles.settingsGroup]}>MODO</Text>
            <View style={styles.settingsChips}>
              <ReaderChip
                label="Paginado"
                active={readerMode === 'paged'}
                onPress={() => onChangeReaderMode('paged')}
              />
              <ReaderChip
                label="Webtoon"
                active={readerMode === 'webtoon'}
                onPress={() => onChangeReaderMode('webtoon')}
              />
            </View>

            {readerMode === 'paged' && (
              <>
                <Text style={[typography.captionStrong, styles.settingsGroup]}>DIRECCIÓN</Text>
                <View style={styles.settingsChips}>
                  <ReaderChip label="Occidental" active={!rtl} onPress={() => onChangeRtl(false)} />
                  <ReaderChip label="Manga (RTL)" active={rtl} onPress={() => onChangeRtl(true)} />
                </View>

                <Text style={[typography.captionStrong, styles.settingsGroup]}>BORDES</Text>
                <View style={styles.settingsChips}>
                  <ReaderChip
                    label="Normal"
                    active={tapZones === 'normal'}
                    onPress={() => onChangeTapZones('normal')}
                  />
                  <ReaderChip
                    label="Invertida"
                    active={tapZones === 'inverted'}
                    onPress={() => onChangeTapZones('inverted')}
                  />
                  <ReaderChip
                    label="Ambos avanzan"
                    active={tapZones === 'bothAdvance'}
                    onPress={() => onChangeTapZones('bothAdvance')}
                  />
                </View>

                <Text style={[typography.captionStrong, styles.settingsGroup]}>PÁGINAS</Text>
                <View style={styles.settingsChips}>
                  <ReaderChip
                    label="1 página"
                    active={pageLayout === 'single'}
                    onPress={() => onChangePageLayout('single')}
                  />
                  <ReaderChip
                    label="2 páginas"
                    active={pageLayout === 'double'}
                    onPress={() => onChangePageLayout('double')}
                  />
                  <ReaderChip
                    label="Automático"
                    active={pageLayout === 'auto'}
                    onPress={() => onChangePageLayout('auto')}
                  />
                  <ReaderChip
                    label="Dividir dobles"
                    active={splitSpreads}
                    onPress={onToggleSplitSpreads}
                  />
                </View>

                <Text style={[typography.captionStrong, styles.settingsGroup]}>AJUSTE</Text>
                <View style={styles.settingsChips}>
                  <ReaderChip
                    label="Completa"
                    active={fitMode === 'contain'}
                    onPress={() => onChangeFitMode('contain')}
                  />
                  <ReaderChip
                    label="Llenar"
                    active={fitMode === 'cover'}
                    onPress={() => onChangeFitMode('cover')}
                  />
                </View>
              </>
            )}

            <Text style={[typography.captionStrong, styles.settingsGroup]}>MÁRGENES</Text>
            <View style={styles.settingsChips}>
              <ReaderChip
                label="Recortar márgenes"
                active={cropMargins}
                onPress={onToggleCropMargins}
              />
            </View>

            <Text style={[typography.captionStrong, styles.settingsGroup]}>FONDO</Text>
            <View style={styles.settingsChips}>
              {(['black', 'sepia', 'white', 'dynamic'] as ReaderBackground[]).map(mode => (
                <ReaderChip
                  key={mode}
                  label={BACKGROUND_LABELS[mode]}
                  active={background === mode}
                  onPress={() => onChangeBackground(mode)}
                />
              ))}
            </View>

            <Text style={[typography.captionStrong, styles.settingsGroup]}>BRILLO</Text>
            <View style={styles.brightnessRow}>
              {READER_DIM_LEVELS.map((level, index) => (
                <TouchableOpacity
                  key={level}
                  onPress={() => onChangeDimIndex(index)}
                  accessibilityRole="button"
                  accessibilityLabel={`Brillo nivel ${index + 1} de ${READER_DIM_LEVELS.length}`}
                  accessibilityState={{ selected: dimIndex === index }}
                  hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                  style={[
                    styles.brightnessDot,
                    {
                      backgroundColor: `rgba(255,255,255,${1 - level * 0.8})`,
                      borderWidth: dimIndex === index ? 2 : 0,
                    },
                  ]}
                />
              ))}
            </View>

            <Text style={[typography.captionStrong, styles.settingsGroup]}>PRIVACIDAD</Text>
            <View style={styles.settingsChips}>
              <ReaderChip
                label={incognito ? 'Incógnito activo' : 'Incógnito'}
                active={incognito}
                onPress={onToggleIncognito}
              />
            </View>

            <Text style={[typography.captionStrong, styles.settingsGroup]}>GUARDAR AJUSTES</Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Guardar ajustes para esta serie"
              onPress={onSaveSeries}
              style={styles.settingsAction}>
              <Text style={[typography.bodyStrong, styles.settingsActionText]}>Para esta serie</Text>
            </TouchableOpacity>
            {!!libraryId && (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Guardar ajustes para toda la biblioteca"
                onPress={onSaveLibrary}
                style={styles.settingsAction}>
                <Text style={[typography.bodyStrong, styles.settingsActionText]}>
                  Para toda la biblioteca
                </Text>
              </TouchableOpacity>
            )}
            {presetStatus.series && (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Quitar ajustes de esta serie"
                onPress={onRemoveSeriesPreset}
                style={styles.settingsAction}>
                <Text style={[typography.bodyStrong, styles.settingsActionDanger]}>
                  Quitar ajustes de esta serie
                </Text>
              </TouchableOpacity>
            )}
          </ScrollView>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  settingsBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  settingsSheet: {
    backgroundColor: READER_SHEET_BACKGROUND,
    maxHeight: '84%',
  },
  settingsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  settingsTitle: { color: READER_TEXT },
  settingsClose: { color: READER_LINK },
  settingsGroup: {
    color: READER_TEXT_SECONDARY,
    marginTop: 16,
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  settingsChips: { flexDirection: 'row', flexWrap: 'wrap' },
  settingsAction: {
    borderWidth: 1,
    borderColor: READER_ACCENT,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    marginBottom: 8,
  },
  settingsActionText: { color: READER_LINK },
  settingsActionDanger: { color: READER_DANGER },
  brightnessRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  brightnessDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderColor: READER_ACCENT,
    marginRight: 10,
  },
});
