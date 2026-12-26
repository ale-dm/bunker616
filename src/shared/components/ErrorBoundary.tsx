import React from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '@shared/theme';
import { ScreenBackground } from './ScreenBackground';

function ErrorFallback({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const { colors, spacing, radii, typography } = useTheme();
  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'center',
          padding: spacing.xl,
        }}>
      <Text style={[typography.title, { color: colors.label }]}>Algo ha fallado</Text>
      <Text style={[typography.body, { color: colors.secondaryLabel, marginTop: spacing.sm }]}>
        La app ha encontrado un error inesperado. Puedes reintentar; si vuelve a pasar, ciérrala y ábrela de nuevo.
      </Text>
      <Text style={[typography.caption, { color: colors.tertiaryLabel, marginTop: spacing.md }]}>
        {error.message}
      </Text>
      <TouchableOpacity
        accessibilityRole="button"
        onPress={onRetry}
        style={{
          marginTop: spacing.lg,
          backgroundColor: colors.buttonPrimary,
          borderRadius: radii.md,
          paddingVertical: 14,
          alignItems: 'center',
        }}>
        <Text style={[typography.button, { color: colors.buttonPrimaryText }]}>Reintentar</Text>
      </TouchableOpacity>
        <View style={{ height: spacing.xl }} />
      </ScrollView>
    </ScreenBackground>
  );
}

interface Props {
  children: React.ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Evita que un error de render cierre la app: muestra una pantalla de
 * recuperación y permite reintentar sin perder la sesión.
 */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Unhandled UI error', error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return <ErrorFallback error={this.state.error} onRetry={() => this.setState({ error: null })} />;
    }
    return this.props.children;
  }
}
