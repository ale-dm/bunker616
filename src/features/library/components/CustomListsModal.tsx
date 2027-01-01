import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@features/auth/AuthContext';
import { getSeriesById } from '@shared/api/komga';
import { PillButton } from '@shared/components';
import { useTheme } from '@shared/theme';
import {
  createCustomList,
  CustomList,
  deleteCustomList,
  getCustomLists,
  toggleSeriesInList,
} from '../customLists';

interface Props {
  visible: boolean;
  onClose: () => void;
  // Modo "añadir": marca en qué listas está la serie.
  seriesId?: string;
  // Modo "ver": muestra las series de una lista concreta.
  browseListId?: string;
  onOpenSeries?: (seriesId: string, title: string) => void;
}

export function CustomListsModal({ visible, onClose, seriesId, browseListId, onOpenSeries }: Props) {
  const { api } = useAuth();
  const { colors, layout, radii, spacing, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const [lists, setLists] = useState<CustomList[]>([]);
  const [newName, setNewName] = useState('');

  useEffect(() => {
    if (visible) {
      getCustomLists().then(setLists);
    }
  }, [visible]);

  const browseList = lists.find(list => list.id === browseListId);

  const browseQuery = useQuery({
    queryKey: ['customList', browseListId, browseList?.seriesIds.join(',')],
    queryFn: () => Promise.all((browseList?.seriesIds ?? []).map(id => getSeriesById(api!, id))),
    enabled: !!api && !!browseList && browseList.seriesIds.length > 0,
  });

  const onToggle = async (listId: string) => {
    if (!seriesId) {
      return;
    }
    setLists(await toggleSeriesInList(listId, seriesId));
  };

  const onCreate = async () => {
    if (!newName.trim()) {
      return;
    }
    setLists(await createCustomList(newName));
    setNewName('');
  };

  const onDelete = async (listId: string) => {
    setLists(await deleteCustomList(listId));
    onClose();
  };

  const title = browseList ? browseList.name : 'Añadir a lista';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Cerrar lista"
        style={[
          styles.backdrop,
          {
            backgroundColor: colors.overlay,
            paddingHorizontal: layout.screenPadding,
            paddingTop: insets.top + spacing.lg,
            paddingBottom: insets.bottom + spacing.lg,
          },
        ]}
        activeOpacity={1}
        onPress={onClose}>
        <TouchableOpacity
          accessibilityRole="none"
          activeOpacity={1}
          style={[
            styles.sheet,
            {
              backgroundColor: colors.floatingSurface,
              borderRadius: radii.lg,
              padding: layout.screenPadding,
            },
          ]}>
          <Text
            accessibilityRole="header"
            style={[typography.sectionTitle, { color: colors.text, marginBottom: spacing.md }]}>
            {title}
          </Text>

          {browseList ? (
            <ScrollView style={styles.scroll}>
              {browseList.seriesIds.length === 0 && (
                <Text style={[typography.meta, { color: colors.textSecondary }]}>
                  Esta lista está vacía. Añade series desde su pantalla.
                </Text>
              )}
              {(browseQuery.data ?? []).map(series => (
                <TouchableOpacity
                  accessibilityRole="button"
                  key={series.id}
                  style={[styles.row, { borderTopColor: colors.line }]}
                  onPress={() => {
                    onClose();
                    onOpenSeries?.(series.id, series.metadata.title || series.name);
                  }}>
                  <Text style={[typography.bodyMedium, { color: colors.text }]} numberOfLines={1}>
                    {series.metadata.title || series.name}
                  </Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => onDelete(browseList.id)}
                style={[styles.row, { borderTopColor: colors.line }]}>
                <Text style={[typography.bodyMedium, { color: colors.danger }]}>Borrar lista</Text>
              </TouchableOpacity>
            </ScrollView>
          ) : (
            <ScrollView style={styles.scroll}>
              {lists.length === 0 && (
                <Text style={[typography.meta, { color: colors.textSecondary }]}>
                  Todavía no tienes listas. Crea una abajo.
                </Text>
              )}
              {lists.map(list => {
                const checked = !!seriesId && list.seriesIds.includes(seriesId);
                return (
                  <TouchableOpacity
                    accessibilityRole="button"
                    key={list.id}
                    style={[styles.row, { borderTopColor: colors.line }]}
                    onPress={() => onToggle(list.id)}>
                    <Text style={[typography.bodyMedium, styles.flex, { color: colors.text }]} numberOfLines={1}>
                      {list.name}
                    </Text>
                    {!!seriesId && (
                      <Text
                        style={[
                          typography.sectionTitle,
                          { color: checked ? colors.textHighlight : colors.textTertiary },
                        ]}>
                        {checked ? '✓' : '+'}
                      </Text>
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}

          {!browseList && (
            <View style={[styles.createRow, { marginTop: spacing.md }]}>
              <TextInput
                value={newName}
                onChangeText={setNewName}
                accessibilityLabel="Nombre de la nueva lista"
                placeholder="Nombre de la nueva lista"
                placeholderTextColor={colors.textSecondary}
                style={[
                  typography.body,
                  styles.input,
                  {
                    backgroundColor: colors.buttonSecondary,
                    borderColor: colors.line,
                    borderRadius: radii.md,
                    color: colors.text,
                  },
                ]}
              />
              <PillButton
                label="Crear"
                accessibilityLabel="Crear lista"
                onPress={onCreate}
                style={[styles.createButton, { marginLeft: spacing.sm }]}
              />
            </View>
          )}

          <PillButton
            label="Cerrar"
            accessibilityLabel="Cerrar"
            variant="secondary"
            onPress={onClose}
            style={{ marginTop: spacing.md }}
          />
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center' },
  sheet: { maxHeight: '80%' },
  scroll: { flexGrow: 0, flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
  createRow: { flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, paddingHorizontal: 12, paddingVertical: 8, borderWidth: StyleSheet.hairlineWidth, minHeight: 48 },
  flex: { flex: 1 },
  createButton: { paddingHorizontal: 16 },
});
