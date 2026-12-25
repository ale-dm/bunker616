import React from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useTheme } from '@shared/theme';

interface Props {
  statusLabel?: string;
  publisher?: string;
  genres?: readonly string[];
  authors?: readonly string[];
  onAuthorPress?: (name: string) => void;
  edition?: string;
  note: string;
  onChangeNote: (text: string) => void;
  onBlurNote: () => void;
}

export function SeriesDetails({
  statusLabel,
  publisher,
  genres,
  authors,
  onAuthorPress,
  edition,
  note,
  onChangeNote,
  onBlurNote,
}: Props) {
  const { colors, layout, radii, spacing, typography } = useTheme();
  const hasInfo = !!statusLabel || !!publisher;

  return (
    <View
      style={{
        paddingHorizontal: layout.screenPadding,
        paddingTop: spacing.lg,
        paddingBottom: spacing.xxl,
      }}>
      {hasInfo && (
        <View>
          <Text style={[typography.metaMedium, { color: colors.textSecondary }]}>Ficha</Text>
          {!!statusLabel && (
            <Text style={[typography.body, { color: colors.text, marginTop: spacing.xs }]}>
              {statusLabel}
            </Text>
          )}
          {!!publisher && (
            <Text style={[typography.body, { color: colors.text, marginTop: spacing.xs }]}>
              {publisher}
            </Text>
          )}
        </View>
      )}

      {!!genres?.length && (
        <View style={{ marginTop: spacing.lg }}>
          <Text style={[typography.metaMedium, { color: colors.textSecondary }]}>Géneros</Text>
          <View style={[styles.wrap, { marginTop: spacing.xs }]}>
            {genres.map(genre => (
              <View
                key={genre}
                style={[
                  styles.chip,
                  { backgroundColor: colors.buttonSecondary, borderRadius: radii.pill },
                ]}>
                <Text style={[typography.caption, { color: colors.text }]}>{genre}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {!!authors?.length && (
        <View style={{ marginTop: spacing.lg }}>
          <Text style={[typography.metaMedium, { color: colors.textSecondary }]}>Autores</Text>
          <View style={[styles.wrap, { marginTop: spacing.xs }]}>
            {authors.map(name => {
              const chipStyle = [
                styles.chip,
                { backgroundColor: colors.buttonSecondary, borderRadius: radii.pill },
              ];
              const label = (
                <Text style={[typography.caption, { color: colors.textSecondary }]}>{name}</Text>
              );
              return onAuthorPress ? (
                <TouchableOpacity
                  key={name}
                  accessibilityRole="button"
                  accessibilityLabel={`Ver autor ${name}`}
                  onPress={() => onAuthorPress(name)}
                  style={chipStyle}>
                  {label}
                </TouchableOpacity>
              ) : (
                <View key={name} style={chipStyle}>
                  {label}
                </View>
              );
            })}
          </View>
        </View>
      )}

      {!!edition && (
        <View style={{ marginTop: spacing.lg }}>
          <Text style={[typography.metaMedium, { color: colors.textSecondary }]}>Edición</Text>
          <Text style={[typography.body, { color: colors.text, marginTop: spacing.xs }]}>
            {edition}
          </Text>
        </View>
      )}

      <View style={{ marginTop: spacing.lg }}>
        <Text style={[typography.metaMedium, { color: colors.textSecondary }]}>Notas</Text>
        <TextInput
          multiline
          accessibilityLabel="Notas de la serie"
          value={note}
          onChangeText={onChangeNote}
          onBlur={onBlurNote}
          placeholder="Escribe una nota sobre esta serie…"
          placeholderTextColor={colors.tertiaryLabel}
          style={[
            typography.body,
            styles.noteInput,
            {
              backgroundColor: colors.secondaryBackground,
              borderRadius: radii.md,
              color: colors.label,
              marginTop: spacing.xs,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: { paddingHorizontal: 10, paddingVertical: 4, marginRight: 6, marginBottom: 6 },
  noteInput: { minHeight: 90, padding: 12, textAlignVertical: 'top' },
});
