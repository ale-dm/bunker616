import { TextStyle } from 'react-native';

// Las fuentes van en android/app/src/main/assets/fonts/. En Android cada
// peso se carga por su nombre de fichero: no se usa fontWeight con Geist
// para que 400, 500 y 600 sean de verdad los trazos de Geist y no un
// engrosado sintético de Android.
export const fontFamilies = {
  regular: 'Geist-Regular',
  medium: 'Geist-Medium',
  semibold: 'Geist-SemiBold',
  logo: 'Anton-Regular',
} as const;

// Escala de la referencia (docs/diseno/REDISENO.md). Los nombres de las
// pantallas actuales se conservan como alias hasta #123.
export const typography: Record<string, TextStyle> = {
  screenTitle: { fontFamily: fontFamilies.semibold, fontSize: 28 },
  seriesTitle: { fontFamily: fontFamilies.semibold, fontSize: 24 },
  sectionTitle: { fontFamily: fontFamilies.semibold, fontSize: 19 },
  button: { fontFamily: fontFamilies.semibold, fontSize: 16 },
  body: { fontFamily: fontFamilies.regular, fontSize: 15 },
  bodyMedium: { fontFamily: fontFamilies.medium, fontSize: 15 },
  bodyStrong: { fontFamily: fontFamilies.semibold, fontSize: 15 },
  cardTitle: { fontFamily: fontFamilies.medium, fontSize: 13, textTransform: 'uppercase' },
  meta: { fontFamily: fontFamilies.regular, fontSize: 13 },
  metaMedium: { fontFamily: fontFamilies.medium, fontSize: 13 },
  metaStrong: { fontFamily: fontFamilies.semibold, fontSize: 13 },
  caption: { fontFamily: fontFamilies.medium, fontSize: 11 },
  captionStrong: { fontFamily: fontFamilies.semibold, fontSize: 11 },
  logo: { fontFamily: fontFamilies.logo, fontSize: 40 },
  // Nombres anteriores
  largeTitle: { fontFamily: fontFamilies.semibold, fontSize: 28 },
  title: { fontFamily: fontFamilies.semibold, fontSize: 24 },
  titleRegular: { fontFamily: fontFamilies.regular, fontSize: 24 },
  headline: { fontFamily: fontFamilies.semibold, fontSize: 19 },
  subhead: { fontFamily: fontFamilies.regular, fontSize: 15 },
  footnote: { fontFamily: fontFamilies.regular, fontSize: 13 },
};
