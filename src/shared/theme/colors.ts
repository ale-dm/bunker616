// Paleta de la referencia de diseño (docs/diseno/REDISENO.md).
// Los nombres nuevos son los de la tabla de colores; los antiguos se
// mantienen como alias mientras #123 termina de unificar las pantallas.
export interface ColorPalette {
  // Fondo
  background: string;
  /** Degradado vertical fijo en oscuro; en claro no hay (fondo liso). */
  backgroundGradient?: string;
  // Texto
  text: string;
  textSecondary: string;
  textHighlight: string;
  textTertiary: string;
  // Botones
  buttonPrimary: string;
  buttonPrimaryText: string;
  /** Botón blanco de la referencia: claro en oscuro y oscuro en claro. */
  buttonContrast: string;
  buttonContrastText: string;
  buttonSecondary: string;
  // Líneas
  line: string;
  // Etiqueta sobre la portada
  coverLabelGradient: string;
  coverLabelText: string;
  // Barra inferior
  tabBar: string;
  tabBarGradient?: string;
  tabBarActive: string;
  tabBarInactive: string;
  // Superficies y colores semánticos
  /** Superficie opaca para hojas, menús, modales y tarjetas que flotan. */
  floatingSurface: string;
  surface: string;
  surfaceMuted: string;
  danger: string;
  success: string;
  progress: string;
  overlay: string;
  coverProgressTrack: string;
  // Alias anteriores
  label: string;
  secondaryLabel: string;
  tertiaryLabel: string;
  separator: string;
  accent: string;
  secondaryBackground: string;
  tertiaryBackground: string;
  card: string;
}

type CorePalette = Omit<
  ColorPalette,
  | 'label'
  | 'secondaryLabel'
  | 'tertiaryLabel'
  | 'separator'
  | 'accent'
  | 'secondaryBackground'
  | 'tertiaryBackground'
  | 'surface'
  | 'card'
>;

function withLegacyAliases(core: CorePalette): ColorPalette {
  return {
    ...core,
    label: core.text,
    secondaryLabel: core.textSecondary,
    tertiaryLabel: core.textTertiary,
    separator: core.line,
    accent: core.textHighlight,
    secondaryBackground: core.buttonSecondary,
    tertiaryBackground: core.surfaceMuted,
    surface: core.floatingSurface,
    card: core.floatingSurface,
  };
}

const lightCore: CorePalette = {
  background: '#FFFFFF',
  backgroundGradient: undefined,
  text: '#0B0F24',
  textSecondary: '#4D5268',
  textHighlight: '#2F45E0',
  textTertiary: '#8A8FA6',
  buttonPrimary: '#3A53FF',
  buttonPrimaryText: '#FFFFFF',
  buttonContrast: '#0B0F24',
  buttonContrastText: '#FFFFFF',
  buttonSecondary: '#EEF0FA',
  line: '#D9DCEA',
  coverLabelGradient: 'linear-gradient(90deg, #6A35EE 0%, #2F5FFF 100%)',
  coverLabelText: '#FFFFFF',
  tabBar: '#FFFFFF',
  tabBarGradient: undefined,
  tabBarActive: '#2F45E0',
  tabBarInactive: '#4D5268',
  floatingSurface: '#EEF0FA',
  surfaceMuted: '#D9DCEA',
  danger: '#FF3B30',
  success: '#34C759',
  progress: '#2F45E0',
  overlay: 'rgba(0,0,0,0.55)',
  coverProgressTrack: 'rgba(0,0,0,0.35)',
};

const darkCore: CorePalette = {
  background: '#000000',
  backgroundGradient:
    'linear-gradient(180deg, #000000 30%, #030718 48%, #0A1238 66%, #161F63 82%, #283DBA 100%)',
  text: '#F6F6F7',
  textSecondary: '#C2C5D4',
  textHighlight: '#C0C8FF',
  textTertiary: 'rgba(246,246,247,0.45)',
  buttonPrimary: '#3A53FF',
  buttonPrimaryText: '#FFFFFF',
  buttonContrast: '#F2F2F5',
  buttonContrastText: '#0A0A0C',
  buttonSecondary: 'rgba(255,255,255,0.10)',
  line: 'rgba(255,255,255,0.14)',
  coverLabelGradient: 'linear-gradient(90deg, #6A35EE 0%, #2F5FFF 100%)',
  coverLabelText: '#FFFFFF',
  tabBar: '#141D68',
  tabBarGradient: 'linear-gradient(180deg, #141D68 0%, #283DBA 100%)',
  tabBarActive: '#F6F6F7',
  tabBarInactive: '#C2C5D4',
  floatingSurface: '#101736',
  surfaceMuted: 'rgba(255,255,255,0.14)',
  danger: '#FF453A',
  success: '#30D158',
  progress: '#C0C8FF',
  overlay: 'rgba(0,0,0,0.55)',
  coverProgressTrack: 'rgba(0,0,0,0.35)',
};

export const lightColors: ColorPalette = withLegacyAliases(lightCore);
export const darkColors: ColorPalette = withLegacyAliases(darkCore);
