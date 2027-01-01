import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  findNodeHandle,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@shared/theme';
import { PillButton } from './PillButton';

export type AlertButtonStyle = 'default' | 'cancel' | 'destructive';

export interface AlertButton {
  text: string;
  onPress?: () => void;
  style?: AlertButtonStyle;
}

export interface AlertOptions {
  cancelable?: boolean;
  onDismiss?: () => void;
}

interface AlertRequest {
  id: number;
  title: string;
  message: string;
  buttons: AlertButton[];
  cancelable: boolean;
  onDismiss?: () => void;
}

type Listener = (alert: AlertRequest | null) => void;

let nextAlertId = 1;
let currentAlert: AlertRequest | null = null;
const alertQueue: AlertRequest[] = [];
let listener: Listener | null = null;

function notifyListener() {
  listener?.(currentAlert);
}

// API imperativa parecida a Alert.alert, pero pintada por AlertDialogHost con
// el panel inferior del rediseño. Guarda en cola lo que llegue antes de que el
// host esté montado o mientras hay otro aviso abierto, para no perder ninguno.
export function showAlert(
  title: string | null | undefined,
  message?: string | null,
  buttons?: AlertButton[],
  options?: AlertOptions,
): void {
  const normalizedButtons =
    buttons && buttons.length > 0
      ? buttons.map(button => ({ ...button, text: button.text || 'Aceptar' }))
      : [{ text: 'Aceptar' }];
  const request: AlertRequest = {
    id: nextAlertId++,
    title: title ?? '',
    message: message ?? '',
    buttons: normalizedButtons,
    cancelable: options?.cancelable === true,
    onDismiss: options?.onDismiss,
  };
  if (currentAlert) {
    alertQueue.push(request);
  } else {
    currentAlert = request;
    notifyListener();
  }
}

export function resetAlertDialogForTests(): void {
  nextAlertId = 1;
  currentAlert = null;
  alertQueue.length = 0;
  listener = null;
}

function takeNextAlert(): AlertRequest | null {
  const next = alertQueue.shift() ?? null;
  currentAlert = next;
  notifyListener();
  return next;
}

export function AlertDialogHost() {
  const { colors, isDark, layout, spacing, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const [alert, setAlert] = useState<AlertRequest | null>(() => currentAlert);
  const panelRef = useRef<React.ComponentRef<typeof View>>(null);
  const titleRef = useRef<React.ComponentRef<typeof Text>>(null);

  useEffect(() => {
    const onAlert = (next: AlertRequest | null) => {
      setAlert(next);
    };
    listener = onAlert;
    setAlert(currentAlert);
    return () => {
      if (listener === onAlert) {
        listener = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!alert) {
      return;
    }
    const node = titleRef.current ?? panelRef.current;
    if (typeof AccessibilityInfo.setAccessibilityFocus === 'function') {
      try {
        AccessibilityInfo.setAccessibilityFocus(findNodeHandle(node) ?? 0);
      } catch {
        // En algunos entornos de test no hay vista nativa que enfocar.
      }
    }
  }, [alert]);

  const stepToNext = useCallback(() => {
    takeNextAlert();
  }, []);

  const handleButton = useCallback(
    (request: AlertRequest, button: AlertButton) => {
      if (!currentAlert || currentAlert.id !== request.id) {
        return;
      }
      stepToNext();
      button.onPress?.();
    },
    [stepToNext],
  );

  const handleDismiss = useCallback(
    (request: AlertRequest) => {
      if (!request.cancelable || !currentAlert || currentAlert.id !== request.id) {
        return;
      }
      stepToNext();
      request.buttons.find(button => button.style === 'cancel')?.onPress?.();
      request.onDismiss?.();
    },
    [stepToNext],
  );

  if (!alert) {
    return null;
  }

  const orderedButtons = [
    ...alert.buttons.filter(button => button.style !== 'cancel'),
    ...alert.buttons.filter(button => button.style === 'cancel'),
  ];
  const sheetCancelBackground = isDark ? colors.buttonSecondary : colors.background;

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      onRequestClose={() => {
        if (alert.cancelable) {
          handleDismiss(alert);
        }
      }}>
      <View style={styles.overlay}>
        <TouchableOpacity
          testID="alert-dialog-backdrop"
          accessibilityRole={alert.cancelable ? 'button' : undefined}
          accessibilityLabel={alert.cancelable ? 'Cerrar aviso' : undefined}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
          activeOpacity={1}
          onPress={() => {
            if (alert.cancelable) {
              handleDismiss(alert);
            }
          }}
        />
        <View
          ref={panelRef}
          accessibilityRole="alert"
          accessibilityViewIsModal
          importantForAccessibility="yes"
          style={[
            styles.sheet,
            {
              backgroundColor: colors.floatingSurface,
              paddingHorizontal: layout.screenPadding,
              paddingTop: layout.screenPadding,
              paddingBottom: insets.bottom + layout.screenPadding,
            },
          ]}>
          <ScrollView showsVerticalScrollIndicator={false} style={styles.scroll}>
            {!!alert.title && (
              <Text
                ref={titleRef}
                accessible
                accessibilityRole="header"
                style={[typography.sectionTitle, { color: colors.text }]}>
                {alert.title}
              </Text>
            )}
            {!!alert.message && (
              <Text style={[typography.body, { color: colors.textSecondary, marginTop: spacing.sm }]}>
                {alert.message}
              </Text>
            )}
            <View style={{ marginTop: spacing.lg }}>
              {orderedButtons.map((button, index) => {
                const destructive = button.style === 'destructive';
                const cancel = button.style === 'cancel';
                return (
                  <PillButton
                    key={`${button.text}-${index}`}
                    label={button.text}
                    accessibilityLabel={button.text}
                    variant={destructive ? 'danger' : cancel ? 'secondary' : 'primary'}
                    onPress={() => handleButton(alert, button)}
                    style={[
                      index > 0 && { marginTop: spacing.sm },
                      cancel && { backgroundColor: sheetCancelBackground },
                    ]}
                  />
                );
              })}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    width: '100%',
    maxHeight: '85%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  scroll: { flexShrink: 1 },
});
