import React from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Book } from '@shared/types/komga';
import { DownloadProgress, formatBytes } from '@features/offline/offlineStore';
import { Bookmark } from '../bookmarks';
import { READER_ACCENT, READER_HIGHLIGHT } from '../readerTheme';

interface Props {
  visible: boolean;
  onClose: () => void;
  bookTitle: string;
  book?: Book;
  pageCount: number;
  bookmarks: Bookmark[];
  downloadProgress?: DownloadProgress;
  offlineBytes?: number;
  canDownload: boolean;
  saving: boolean;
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
  bookmarks,
  downloadProgress,
  offlineBytes,
  canDownload,
  saving,
  onJumpToPage,
  onRemoveBookmark,
  onRemoveDownload,
  onDownload,
  onSavePage,
}: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity
        accessibilityRole="button"
        style={styles.infoBackdrop}
        activeOpacity={1}
        onPress={onClose}>
        <TouchableOpacity accessibilityRole="button" activeOpacity={1} style={styles.infoSheet}>
          <Text style={styles.infoTitle}>{bookTitle}</Text>
          {!!book?.metadata.number && (
            <Text style={styles.infoSubtitle}>Número {book.metadata.number}</Text>
          )}
          {!!book?.metadata.authors?.length && (
            <Text style={styles.infoAuthors} numberOfLines={2}>
              {book.metadata.authors.map(a => `${a.name} (${a.role})`).join(' · ')}
            </Text>
          )}
          <ScrollView style={styles.infoScroll}>
            <Text style={styles.infoSummary}>
              {book?.metadata.summary || 'Sin resumen disponible para este número.'}
            </Text>
          </ScrollView>
          <Text style={styles.infoPages}>{pageCount} páginas</Text>

          {bookmarks.length > 0 && (
            <ScrollView style={styles.bookmarkList}>
              {bookmarks.map(bookmark => (
                <View key={bookmark.pageIndex} style={styles.bookmarkRow}>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={`Ir a la página marcada ${bookmark.pageIndex + 1}`}
                    style={styles.bookmarkJump}
                    onPress={() => onJumpToPage(bookmark.pageIndex)}>
                    <Text style={styles.bookmarkText}>★ Página {bookmark.pageIndex + 1}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={`Borrar marcador de la página ${bookmark.pageIndex + 1}`}
                    onPress={() => onRemoveBookmark(bookmark.pageIndex)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Text style={styles.bookmarkRemove}>Borrar</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          )}

          {downloadProgress ? (
            <Text style={styles.offlineText}>
              Descargando {downloadProgress.done} / {downloadProgress.total}…
            </Text>
          ) : offlineBytes !== undefined ? (
            <TouchableOpacity
              accessibilityRole="button"
              onPress={onRemoveDownload}
              style={styles.offlineButton}>
              <Text style={styles.offlineButtonText}>
                Eliminar descarga · {formatBytes(offlineBytes)}
              </Text>
            </TouchableOpacity>
          ) : canDownload ? (
            <TouchableOpacity accessibilityRole="button" onPress={onDownload} style={styles.offlineButton}>
              <Text style={styles.offlineButtonText}>Descargar para leer sin conexión</Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity accessibilityRole="button" onPress={onSavePage} style={styles.offlineButton}>
            <Text style={styles.offlineButtonText}>
              {saving ? 'Guardando…' : 'Guardar página en la galería'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Cerrar opciones"
            style={styles.infoCloseButton}
            onPress={onClose}>
            <Text style={styles.infoCloseText}>Cerrar</Text>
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
    backgroundColor: '#1c1c1e',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 20,
    maxHeight: '60%',
  },
  infoTitle: { color: '#fff', fontSize: 18, fontWeight: '700' },
  infoSubtitle: { color: '#9b9ba1', fontSize: 13, marginTop: 4 },
  infoAuthors: { color: '#9b9ba1', fontSize: 12, marginTop: 6 },
  infoScroll: { marginTop: 12, marginBottom: 12 },
  infoSummary: { color: '#d1d1d6', fontSize: 14, lineHeight: 20 },
  infoPages: { color: '#9b9ba1', fontSize: 12, marginBottom: 12 },
  offlineText: { color: '#9b9ba1', fontSize: 13, marginBottom: 12 },
  bookmarkList: { maxHeight: 120, marginBottom: 12 },
  bookmarkRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  bookmarkJump: { flex: 1 },
  bookmarkText: { color: READER_HIGHLIGHT, fontSize: 14, fontWeight: '600' },
  bookmarkRemove: { color: '#FF453A', fontSize: 13 },
  offlineButton: {
    borderWidth: 1,
    borderColor: READER_ACCENT,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    marginBottom: 12,
  },
  offlineButtonText: { color: READER_ACCENT, fontWeight: '600' },
  infoCloseButton: {
    backgroundColor: READER_ACCENT,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  infoCloseText: { color: '#fff', fontWeight: '600' },
});
