import * as fs from 'fs';
import * as path from 'path';
import { darkColors, lightColors } from '../src/shared/theme/colors';
import { fontFamilies, typography } from '../src/shared/theme/typography';
import { layout } from '../src/shared/theme/spacing';

const FONTS_DIR = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'assets', 'fonts');

describe('tema del rediseño', () => {
  it('claro y oscuro usan los colores de la referencia', () => {
    expect(darkColors.background).toBe('#000000');
    expect(darkColors.backgroundGradient).toBe(
      'linear-gradient(180deg, #000000 30%, #030718 48%, #0A1238 66%, #161F63 82%, #283DBA 100%)',
    );
    expect(lightColors.background).toBe('#FFFFFF');
    expect(lightColors.backgroundGradient).toBeUndefined();

    expect(darkColors.text).toBe('#F6F6F7');
    expect(lightColors.text).toBe('#0B0F24');
    expect(darkColors.textSecondary).toBe('#C2C5D4');
    expect(lightColors.textSecondary).toBe('#4D5268');
    expect(darkColors.textHighlight).toBe('#C0C8FF');
    expect(lightColors.textHighlight).toBe('#2F45E0');
    expect(darkColors.buttonPrimary).toBe('#3A53FF');
    expect(lightColors.buttonPrimary).toBe('#3A53FF');
    expect(darkColors.buttonContrast).toBe('#F2F2F5');
    expect(darkColors.buttonContrastText).toBe('#0A0A0C');
    expect(lightColors.buttonContrast).toBe('#0B0F24');
    expect(lightColors.buttonContrastText).toBe('#FFFFFF');
    expect(darkColors.buttonSecondary).toBe('rgba(255,255,255,0.10)');
    expect(lightColors.buttonSecondary).toBe('#EEF0FA');
    expect(darkColors.line).toBe('rgba(255,255,255,0.14)');
    expect(lightColors.line).toBe('#D9DCEA');
    expect(darkColors.coverLabelGradient).toBe('linear-gradient(90deg, #6A35EE 0%, #2F5FFF 100%)');
    expect(darkColors.tabBar).toBe('#141D68');
    expect(darkColors.tabBarGradient).toBe('linear-gradient(180deg, #141D68 0%, #283DBA 100%)');
    expect(lightColors.tabBar).toBe('#FFFFFF');
    expect(lightColors.tabBarGradient).toBeUndefined();
  });

  it('la superficie flotante es opaca en claro y oscuro', () => {
    for (const colors of [lightColors, darkColors]) {
      expect(colors.floatingSurface).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
    expect(lightColors.floatingSurface).toBe('#EEF0FA');
    expect(darkColors.floatingSurface).toBe('#101736');
  });

  it('las medidas de márgenes y piezas salen del tema', () => {
    expect(layout.screenPadding).toBe(20);
    expect(layout.sectionGap).toBe(30);
    expect(layout.sectionTitleGap).toBe(13);
    expect(layout.coverWidth).toBe(112);
    expect(layout.coverRadius).toBe(6);
    expect(layout.coverGap).toBe(8);
  });

  it('cada peso de Geist y Anton carga su fichero sin usar fontWeight', () => {
    expect(Object.values(fontFamilies).sort()).toEqual(
      ['Anton-Regular', 'Geist-Medium', 'Geist-Regular', 'Geist-SemiBold'].sort(),
    );
    for (const style of Object.values(typography)) {
      expect(style.fontFamily).toBeDefined();
      expect(style.fontWeight).toBeUndefined();
      expect(fs.existsSync(path.join(FONTS_DIR, `${style.fontFamily}.ttf`))).toBe(true);
    }
    expect(fs.existsSync(path.join(FONTS_DIR, 'OFL-Geist.txt'))).toBe(true);
    expect(fs.existsSync(path.join(FONTS_DIR, 'OFL-Anton.txt'))).toBe(true);
    expect(fs.readFileSync(path.join(FONTS_DIR, 'OFL-Geist.txt'), 'utf8')).toContain('SIL Open Font License');
    expect(fs.readFileSync(path.join(FONTS_DIR, 'OFL-Anton.txt'), 'utf8')).toContain('SIL Open Font License');
  });
});
