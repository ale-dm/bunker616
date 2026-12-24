export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

// Medidas de la referencia (docs/diseno/REDISENO.md) para las piezas del
// rediseño. Las pantallas actuales conservan su disposición hasta #115/#123.
export const layout = {
  screenPadding: 20,
  sectionGap: 30,
  sectionTitleGap: 13,
  coverWidth: 112,
  coverRadius: 6,
  coverGap: 8,
  largeCardHeight: 470,
  largeCardRadius: 18,
  guideWidth: 188,
  guideHeight: 106,
  guideRadius: 7,
  buttonHeight: 48,
  roundButtonSize: 44,
  characterSize: 84,
  characterSmallSize: 68,
} as const;
