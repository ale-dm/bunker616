import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '@navigation/types';
import { useAuth } from '@features/auth/AuthContext';
import { getServerAccountLabel } from '@features/auth/credentials';
import { PillButton, showAlert } from '@shared/components';
import { useTheme } from '@shared/theme';
import { ActionRow, SettingsCard, SettingsPage, SettingsRow, SectionLabel } from './components/SettingsUI';

type Props = NativeStackScreenProps<RootStackParamList, 'SettingsServers'>;

export function ServersScreen({ navigation }: Props) {
  const { servers, activeServer, switchServer, removeServer } = useAuth();
  const { colors, spacing, typography } = useTheme();

  const confirmRemove = (id: string, baseUrl: string) => {
    showAlert('Quitar servidor', `¿Seguro que quieres quitar ${baseUrl}?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Quitar', style: 'destructive', onPress: () => removeServer(id) },
    ]);
  };

  return (
    <SettingsPage title="Servidores" onBack={() => navigation.goBack()}>
      <SectionLabel>TUS SERVIDORES</SectionLabel>
      {servers.map(server => {
        const isActive = server.id === activeServer?.id;
        return (
          <SettingsCard key={server.id}>
            <SettingsRow>
              <View style={{ flex: 1, marginRight: spacing.sm }}>
                <Text
                  style={[typography.bodyMedium, { color: colors.text }]}
                  numberOfLines={2}
                  ellipsizeMode="middle">
                  {server.baseUrl}
                </Text>
                <Text style={[typography.meta, { color: colors.textSecondary, marginTop: 2 }]} numberOfLines={1}>
                  {getServerAccountLabel(server)}
                  {isActive ? ' · Activo' : ''}
                </Text>
                {!!server.altBaseUrl && (
                  <Text
                    style={[typography.meta, styles.altLine, { color: colors.textSecondary }]}
                    numberOfLines={2}
                    ellipsizeMode="middle">
                    Alternativa: {server.altBaseUrl}
                  </Text>
                )}
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={`Editar ${server.baseUrl}`}
                onPress={() =>
                  navigation.navigate('AddServer', {
                    serverId: server.id,
                    baseUrl: server.baseUrl,
                    altBaseUrl: server.altBaseUrl ?? '',
                    email:
                      server.authType === 'apiKey'
                        ? server.accountEmail ?? ''
                        : server.email,
                    authType: server.authType ?? 'basic',
                  })
                }
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Text style={[typography.metaStrong, { color: colors.textHighlight }]}>Editar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={`Quitar ${server.baseUrl}`}
                onPress={() => confirmRemove(server.id, server.baseUrl)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={{ marginLeft: spacing.md }}>
                <Text style={[typography.metaStrong, { color: colors.danger }]}>Quitar</Text>
              </TouchableOpacity>
            </SettingsRow>
            {!isActive && (
              <PillButton
                label="Usar este servidor"
                variant="secondary"
                onPress={() => switchServer(server.id)}
                style={{ marginTop: spacing.sm }}
              />
            )}
          </SettingsCard>
        );
      })}

      <ActionRow label="+ Añadir servidor" primary onPress={() => navigation.navigate('AddServer')} />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  altLine: { marginTop: 2 },
});
