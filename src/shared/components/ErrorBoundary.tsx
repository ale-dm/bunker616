import React from 'react';
import { ScrollView, Text } from 'react-native';
import { useTheme } from '@shared/theme';
import { PillButton } from './PillButton';
import { ScreenBackground } from './ScreenBackground';

function ErrorFallback({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const { colors, layout, spacing, typography } = useTheme();
  return (
    <ScreenBackground>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: 'center',
          paddingHorizontal: layout.screenPadding,
          paddingVertical: spacing.xl,
        }}>
        <Text
          accessibilityRole="header"
          style={[typography.screenTitle, { color: colors.text }]}>
          Algo ha fallado
        </Text>
        <Text style={[typography.body, { color: colors.textSecondary, marginTop: spacing.sm }]}>
          La app ha encontrado un error inesperado. Puedes reintentar; si vuelve a pasar, ciérrala y
          ábrela de nuevo.
        </Text>
        <Text style={[typography.caption, { color: colors.textTertiary, marginTop: spacing.md }]}>
          {error.message}
        </Text>
        <PillButton
          label="Reintentar"
          onPress={onRetry}
          accessibilityLabel="Reintentar"
          style={{ marginTop: spacing.lg }}
        />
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
