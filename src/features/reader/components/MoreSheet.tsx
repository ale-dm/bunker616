import React from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '@shared/theme';
import { Book } from '@shared/types/komga';
import { DownloadProgress, formatBytes } from '@features/offline/offlineStore';
import { Bookmark } from '../bookmarks';
import {
  READER_ACCENT,
  READER_DANGER,
  READER_HIGHLIGHT,
  READER_LINK,
  READER_SHEET_BACKGROUND,
  READER_TEXT,
  READER_TEXT_SECONDARY,
} from '../readerTheme';

interface Props {
  visible: boolean;
  onClose: () => void;
  bookTitle: string;
  book?: Book;
  pageCount: number;
  activeIndex: number;
  isBookmarked: boolean;
  bookmarks: Bookmark[];
  downloadProgress?: DownloadProgress;
  offlineBytes?: number;
  canDownload: boolean;
  saving: boolean;
  onToggleBookmark: () => void;
  onOpenSettings: () => void;
  onJumpToPage: (pageIndex: number) => void;
  onRemoveBookmark: (pageIndex: number) => void;
  onRemoveDownload: () => void;
  onDownload: () => void;
  onSavePage: () => void;
}

export function MoreSheet({
  visible,
  onClose,
  bookTitle,
  book,
  pageCount,
  activeIndex,
  isBookmarked,
  bookmarks,
  downloadProgress,
  offlineBytes,
  canDownload,
  saving,
  onToggleBookmark,
  onOpenSettings,
  onJumpToPage,
  onRemoveBookmark,
  onRemoveDownload,
  onDownload,
  onSavePage,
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
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity
        accessibilityRole="button"
        style={styles.infoBackdrop}
        activeOpacity={1}
        onPress={onClose}>
        <TouchableOpacity
          accessibilityRole="button"
          activeOpacity={1}
          style={[styles.infoSheet, sheetStyle]}>
          <Text accessibilityRole="header" style={[typography.sectionTitle, styles.infoTitle]}>
            {bookTitle}
          </Text>
          {!!book?.metadata.number && (
            <Text style={[typography.meta, styles.infoSubtitle]}>
              Número {book.metadata.number}
            </Text>
          )}
          {!!book?.metadata.authors?.length && (
            <Text style={[typography.meta, styles.infoAuthors]} numberOfLines={2}>
              {book.metadata.authors.map(a => `${a.name} (${a.role})`).join(' · ')}
            </Text>
          )}

          <View style={styles.actionsRow}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={
                isBookmarked
                  ? `Quitar marcador de la página ${activeIndex + 1}`
                  : `Marcar página ${activeIndex + 1}`
              }
              accessibilityState={{ selected: isBookmarked }}
              onPress={onToggleBookmark}
              style={styles.actionButton}>
              <Text style={styles.actionStar}>
                {isBookmarked ? '★' : '☆'}
              </Text>
              <Text style={[typography.bodyStrong, styles.actionText]}>
                {isBookmarked ? 'Quitar marcador' : 'Marcar página'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Ajustes de lectura"
              onPress={onOpenSettings}
              style={styles.actionButton}>
              <Text style={[typography.bodyStrong, styles.actionText]}>Ajustes de lectura</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.infoScroll}>
            <Text style={[typography.body, styles.infoSummary]}>
              {book?.metadata.summary || 'Sin resumen disponible para este número.'}
            </Text>
          </ScrollView>
          <Text style={[typography.meta, styles.infoPages]}>{pageCount} páginas</Text>

          {bookmarks.length > 0 && (
            <ScrollView style={styles.bookmarkList}>
              {bookmarks.map(bookmark => (
                <View key={bookmark.pageIndex} style={styles.bookmarkRow}>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={`Ir a la página marcada ${bookmark.pageIndex + 1}`}
                    style={styles.bookmarkJump}
                    onPress={() => onJumpToPage(bookmark.pageIndex)}>
                    <Text style={[typography.bodyStrong, styles.bookmarkText]}>
                      ★ Página {bookmark.pageIndex + 1}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={`Borrar marcador de la página ${bookmark.pageIndex + 1}`}
                    onPress={() => onRemoveBookmark(bookmark.pageIndex)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Text style={[typography.meta, styles.bookmarkRemove]}>Borrar</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          )}

          {downloadProgress ? (
            <Text style={[typography.meta, styles.offlineText]}>
              Descargando {downloadProgress.done} / {downloadProgress.total}…
            </Text>
          ) : offlineBytes !== undefined ? (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Eliminar descarga"
              onPress={onRemoveDownload}
              style={styles.offlineButton}>
              <Text style={[typography.bodyStrong, styles.offlineButtonText]}>
                Eliminar descarga · {formatBytes(offlineBytes)}
              </Text>
            </TouchableOpacity>
          ) : canDownload ? (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Descargar para leer sin conexión"
              onPress={onDownload}
              style={styles.offlineButton}>
              <Text style={[typography.bodyStrong, styles.offlineButtonText]}>
                Descargar para leer sin conexión
              </Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Guardar página en la galería"
            onPress={onSavePage}
            style={styles.offlineButton}>
            <Text style={[typography.bodyStrong, styles.offlineButtonText]}>
              {saving ? 'Guardando…' : 'Guardar página en la galería'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Cerrar opciones"
            style={styles.infoCloseButton}
            onPress={onClose}>
            <Text style={[typography.bodyStrong, styles.infoCloseText]}>Cerrar</Text>
          </TouchableOpacity>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  infoBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  infoSheet: {
    backgroundColor: READER_SHEET_BACKGROUND,
    maxHeight: '84%',
  },
  infoTitle: { color: READER_TEXT },
  infoSubtitle: { color: READER_TEXT_SECONDARY, marginTop: 4 },
  infoAuthors: { color: READER_TEXT_SECONDARY, marginTop: 4 },
  actionsRow: { flexDirection: 'row', marginTop: 12, gap: 8 },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
    gap: 6,
  },
  actionStar: { color: READER_HIGHLIGHT, fontSize: 16 },
  actionText: { color: READER_TEXT },
  infoScroll: { marginTop: 12, marginBottom: 12 },
  infoSummary: { color: READER_TEXT_SECONDARY, lineHeight: 21 },
  infoPages: { color: READER_TEXT_SECONDARY, marginBottom: 12 },
  offlineText: { color: READER_TEXT_SECONDARY, marginBottom: 12 },
  bookmarkList: { maxHeight: 120, marginBottom: 12 },
  bookmarkRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  bookmarkJump: { flex: 1 },
  bookmarkText: { color: READER_HIGHLIGHT },
  bookmarkRemove: { color: READER_DANGER },
  offlineButton: {
    borderWidth: 1,
    borderColor: READER_ACCENT,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    marginBottom: 12,
  },
  offlineButtonText: { color: READER_LINK },
  infoCloseButton: {
    backgroundColor: READER_ACCENT,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  infoCloseText: { color: READER_TEXT },
});
