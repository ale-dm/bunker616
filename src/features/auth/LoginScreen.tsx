import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAuth } from './AuthContext';
import { getLoginErrorMessage, normalizeApiKey } from './credentials';
import { PillButton, ScreenBackground, SegmentedControl } from '@shared/components';
import { useTheme } from '@shared/theme';
import type { ServerAuthType, ServerCredentials } from '@shared/types/komga';

interface Props {
  onSuccess?: () => void;
  editingServer?: {
    id: string;
    baseUrl: string;
    altBaseUrl?: string;
    email?: string;
    authType?: ServerAuthType;
  };
  reason?: string;
}

const AUTH_OPTIONS: { value: ServerAuthType; label: string }[] = [
  { value: 'basic', label: 'Usuario y contraseña' },
  { value: 'apiKey', label: 'Clave de API' },
];

export function LoginScreen({ onSuccess, editingServer, reason }: Props) {
  const { addServer, updateServer } = useAuth();
  const { colors, layout, radii, spacing, typography } = useTheme();
  const [baseUrl, setBaseUrl] = useState(editingServer?.baseUrl ?? '');
  const [altBaseUrl, setAltBaseUrl] = useState(editingServer?.altBaseUrl ?? '');
  const [authType, setAuthType] = useState<ServerAuthType>(editingServer?.authType ?? 'basic');
  const [email, setEmail] = useState(editingServer?.email ?? '');
  const [password, setPassword] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const normalizedApiKey = normalizeApiKey(apiKey);
  const canSubmit = Boolean(
    baseUrl.trim() &&
      (authType === 'apiKey' ? normalizedApiKey : email.trim() && password) &&
      !loading,
  );

  const onChangeAuthType = (next: ServerAuthType) => {
    if (next === authType) {
      return;
    }
    // Al cambiar de forma de entrar no se conserva el secreto de la anterior.
    setAuthType(next);
    setPassword('');
    setApiKey('');
    setError(null);
  };

  const onSubmit = async () => {
    if (!canSubmit) {
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const baseCreds: ServerCredentials =
        authType === 'apiKey'
          ? { baseUrl: baseUrl.trim(), authType: 'apiKey', apiKey: normalizedApiKey }
          : { baseUrl: baseUrl.trim(), authType: 'basic', email: email.trim(), password };
      const trimmedAlt = altBaseUrl.trim();
      const creds: ServerCredentials = trimmedAlt
        ? { ...baseCreds, altBaseUrl: trimmedAlt }
        : baseCreds;
      if (editingServer) {
        await updateServer(editingServer.id, creds);
      } else {
        await addServer(creds);
      }
      onSuccess?.();
    } catch (e) {
      setError(getLoginErrorMessage(e, authType));
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = [
    typography.body,
    styles.input,
    {
      backgroundColor: colors.buttonSecondary,
      borderColor: colors.line,
      borderRadius: radii.md,
      color: colors.text,
    },
  ];
  const labelStyle = [
    styles.label,
    typography.metaStrong,
    { color: colors.textSecondary, marginBottom: spacing.xs },
  ];

  return (
    <ScreenBackground>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.container,
            {
              paddingHorizontal: layout.screenPadding,
              paddingVertical: spacing.xl,
            },
          ]}>
          <Text style={[typography.logo, styles.centered, { color: colors.text }]}>Bunker616</Text>
          <Text
            style={[
              typography.body,
              styles.centered,
              {
                color: reason ? colors.danger : colors.textSecondary,
                marginTop: spacing.xs,
                marginBottom: spacing.xxl,
              },
            ]}>
            {reason ?? 'Conéctate a tu servidor Komga'}
          </Text>

          <View style={{ marginBottom: spacing.lg }}>
            <Text style={labelStyle}>URL DEL SERVIDOR</Text>
            <TextInput
              style={inputStyle}
              placeholder="https://komga.midominio.com"
              placeholderTextColor={colors.textSecondary}
              accessibilityLabel="URL del servidor"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              value={baseUrl}
              onChangeText={setBaseUrl}
            />
          </View>

          <View style={{ marginBottom: spacing.lg }}>
            <Text style={labelStyle}>DIRECCIÓN ALTERNATIVA (OPCIONAL)</Text>
            <TextInput
              style={inputStyle}
              placeholder="https://192.168.1.20:25600"
              placeholderTextColor={colors.textSecondary}
              accessibilityLabel="Dirección alternativa"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              value={altBaseUrl}
              onChangeText={setAltBaseUrl}
            />
            <Text style={[typography.meta, { color: colors.textSecondary, marginTop: spacing.xs }]}>
              Se usa si la principal no responde. Tiene que ser el mismo servidor.
            </Text>
          </View>

          <View style={{ marginBottom: spacing.lg }}>
            <Text style={labelStyle}>FORMA DE ENTRAR</Text>
            <SegmentedControl options={AUTH_OPTIONS} value={authType} onChange={onChangeAuthType} />
          </View>

          {authType === 'basic' ? (
            <>
              <View style={{ marginBottom: spacing.lg }}>
                <Text style={labelStyle}>EMAIL</Text>
                <TextInput
                  style={inputStyle}
                  placeholder="usuario@ejemplo.com"
                  placeholderTextColor={colors.textSecondary}
                  accessibilityLabel="Email"
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  value={email}
                  onChangeText={setEmail}
                />
              </View>

              <View style={{ marginBottom: spacing.lg }}>
                <Text style={labelStyle}>CONTRASEÑA</Text>
                <TextInput
                  style={inputStyle}
                  placeholder="••••••••"
                  placeholderTextColor={colors.textSecondary}
                  accessibilityLabel="Contraseña"
                  secureTextEntry
                  value={password}
                  onChangeText={setPassword}
                />
              </View>
            </>
          ) : (
            <View style={{ marginBottom: spacing.lg }}>
              <Text style={labelStyle}>CLAVE DE API</Text>
              <TextInput
                style={inputStyle}
                placeholder="Pega aquí tu clave de API"
                placeholderTextColor={colors.textSecondary}
                accessibilityLabel="Clave de API"
                autoCapitalize="none"
                autoCorrect={false}
                secureTextEntry
                value={apiKey}
                onChangeText={setApiKey}
              />
              <Text style={[typography.meta, { color: colors.textSecondary, marginTop: spacing.xs }]}>
                Se guarda solo en el Keychain del móvil. Necesita Komga 1.20 o posterior.
              </Text>
            </View>
          )}

          {error && (
            <Text
              style={[
                typography.meta,
                styles.centered,
                { color: colors.danger, marginBottom: spacing.md },
              ]}>
              {error}
            </Text>
          )}

          <PillButton
            label="Conectar"
            loading={loading}
            accessibilityLabel={loading ? 'Conectando' : 'Conectar'}
            disabled={!canSubmit}
            onPress={onSubmit}
            style={{ marginTop: spacing.sm }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flexGrow: 1, justifyContent: 'center' },
  centered: { textAlign: 'center' },
  label: { textTransform: 'uppercase', letterSpacing: 0.5 },
  input: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: StyleSheet.hairlineWidth,
    minHeight: 48,
  },
});
