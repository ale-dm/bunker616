import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAuth } from './AuthContext';
import { ScreenBackground } from '@shared/components';
import { useTheme } from '@shared/theme';

interface Props {
  onSuccess?: () => void;
  editingServer?: { id: string; baseUrl: string; email: string };
  reason?: string;
}

export function LoginScreen({ onSuccess, editingServer, reason }: Props) {
  const { addServer, updateServer } = useAuth();
  const { colors, spacing, radii, typography } = useTheme();
  const [baseUrl, setBaseUrl] = useState(editingServer?.baseUrl ?? '');
  const [email, setEmail] = useState(editingServer?.email ?? '');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = baseUrl.trim() && email.trim() && password && !loading;

  const onSubmit = async () => {
    setError(null);
    setLoading(true);
    try {
      const creds = { baseUrl: baseUrl.trim(), email: email.trim(), password };
      if (editingServer) {
        await updateServer(editingServer.id, creds);
      } else {
        await addServer(creds);
      }
      onSuccess?.();
    } catch (e: any) {
      const status = e?.response?.status;
      if (status === 401) {
        setError('Usuario o contraseña incorrectos.');
      } else if (e?.message === 'Network Error') {
        setError('No se pudo conectar con el servidor. Revisa la URL.');
      } else {
        setError(e?.message ?? 'Error desconocido al conectar.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenBackground>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[styles.container, { padding: spacing.xl }]}>
        <Text style={[typography.logo, { color: colors.label, textAlign: 'center' }]}>
          Bunker616
        </Text>
        <Text
          style={[
            typography.subhead,
            {
              color: reason ? colors.danger : colors.secondaryLabel,
              textAlign: 'center',
              marginTop: spacing.xs,
              marginBottom: spacing.xxl,
            },
          ]}>
          {reason ?? 'Conéctate a tu servidor Komga'}
        </Text>

        <View style={{ marginBottom: spacing.lg }}>
          <Text style={[typography.footnote, { color: colors.secondaryLabel, marginBottom: spacing.xs }]}>
            URL DEL SERVIDOR
          </Text>
          <TextInput
            style={[
              typography.body,
              styles.input,
              {
                backgroundColor: colors.secondaryBackground,
                borderRadius: radii.md,
                color: colors.label,
              },
            ]}
            placeholder="https://komga.midominio.com"
            placeholderTextColor={colors.tertiaryLabel}
            accessibilityLabel="URL del servidor"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            value={baseUrl}
            onChangeText={setBaseUrl}
          />
        </View>

        <View style={{ marginBottom: spacing.lg }}>
          <Text style={[typography.footnote, { color: colors.secondaryLabel, marginBottom: spacing.xs }]}>
            EMAIL
          </Text>
          <TextInput
            style={[
              typography.body,
              styles.input,
              {
                backgroundColor: colors.secondaryBackground,
                borderRadius: radii.md,
                color: colors.label,
              },
            ]}
            placeholder="usuario@ejemplo.com"
            placeholderTextColor={colors.tertiaryLabel}
            accessibilityLabel="Email"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
        </View>

        <View style={{ marginBottom: spacing.lg }}>
          <Text style={[typography.footnote, { color: colors.secondaryLabel, marginBottom: spacing.xs }]}>
            CONTRASEÑA
          </Text>
          <TextInput
            style={[
              typography.body,
              styles.input,
              {
                backgroundColor: colors.secondaryBackground,
                borderRadius: radii.md,
                color: colors.label,
              },
            ]}
            placeholder="••••••••"
            placeholderTextColor={colors.tertiaryLabel}
            accessibilityLabel="Contraseña"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />
        </View>

        {error && (
          <Text style={[typography.footnote, { color: colors.danger, textAlign: 'center', marginBottom: spacing.md }]}>
            {error}
          </Text>
        )}

        <TouchableOpacity accessibilityRole="button"
          style={[
            styles.button,
            { backgroundColor: colors.buttonPrimary, borderRadius: radii.md },
            !canSubmit && styles.buttonDisabled,
          ]}
          disabled={!canSubmit}
          onPress={onSubmit}>
          {loading ? (
            <ActivityIndicator color={colors.buttonPrimaryText} />
          ) : (
            <Text style={[typography.button, { color: colors.buttonPrimaryText }]}>Conectar</Text>
          )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flexGrow: 1, justifyContent: 'center' },
  input: { paddingHorizontal: 14, paddingVertical: 12 },
  button: { paddingVertical: 14, alignItems: 'center', marginTop: 8 },
  buttonDisabled: { opacity: 0.5 },
});
