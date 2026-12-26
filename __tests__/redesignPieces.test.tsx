import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import renderer, { act } from 'react-test-renderer';

const mockThemeState = { dark: true };

jest.mock('../src/shared/theme', () => {
  const { darkColors, lightColors } = require('../src/shared/theme/colors');
  const { typography } = require('../src/shared/theme/typography');
  const { radii, spacing, layout } = require('../src/shared/theme/spacing');
  return {
    useTheme: () => ({
      colors: mockThemeState.dark ? darkColors : lightColors,
      spacing,
      radii,
      layout,
      typography,
      isDark: mockThemeState.dark,
    }),
  };
});

jest.mock('../src/shared/api/komga', () => ({
  getSeriesBooks: jest.fn(),
}));

jest.mock('../src/shared/components/CoverImage', () => {
  const mockReact = require('react');
  const { View: MockView } = require('react-native');
  return {
    CoverImage: (props: { uri: string; style?: unknown }) =>
      mockReact.createElement(MockView, { testID: 'cover-image', style: props.style }),
  };
});

import { darkColors, lightColors } from '../src/shared/theme/colors';
import { layout } from '../src/shared/theme/spacing';
import {
  CharacterCircle,
  CoverCard,
  CoverImage,
  CoverRow,
  GuideCard,
  LargeCard,
  SectionTitle,
} from '../src/shared/components';
import { getCoverRowWidth } from '../src/shared/components/CoverRow';

function render(tree: React.ReactElement) {
  let result!: renderer.ReactTestRenderer;
  act(() => {
    result = renderer.create(tree);
  });
  return result;
}

function coverUris(tree: renderer.ReactTestRenderer): string[] {
  return tree.root.findAllByType(CoverImage).map(node => node.props.uri);
}

describe('CoverCard', () => {
  beforeEach(() => {
    mockThemeState.dark = true;
  });

  it('pinta la portada, las tres líneas y una sola etiqueta', () => {
    const onPress = jest.fn();
    const tree = render(
      <CoverCard
        coverUri="https://example.test/a.jpg"
        title="La Zarpa"
        meta="Tomo 2"
        detail="62 %"
        progress={0.62}
        label={['Vas por aquí', 'Siguiente']}
        onPress={onPress}
      />,
    );

    expect(coverUris(tree)).toEqual(['https://example.test/a.jpg']);
    const texts = tree.root.findAllByType(Text).map(node => node.props.children);
    expect(texts).toContain('La Zarpa');
    expect(texts).toContain('Tomo 2');
    expect(texts).toContain('62 %');
    expect(texts.filter(text => text === 'Vas por aquí')).toHaveLength(1);
    expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Siguiente')).toBe(false);
    expect(
      tree.root
        .findAllByType(View)
        .some(view => StyleSheet.flatten(view.props.style)?.width === '62%'),
    ).toBe(true);

    const pressable = tree.root
      .findAll(node => node.props.accessibilityLabel === 'La Zarpa, Tomo 2, 62 %, Vas por aquí')
      .find(node => typeof node.props.onPress === 'function');
    expect(pressable).toBeDefined();
    act(() => pressable!.props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('añade la línea destacada de sin leer y anuncia el progreso de la barra', () => {
    const tree = render(
      <CoverCard
        coverUri="https://example.test/s.jpg"
        title="Faro Negro"
        meta="2012 – 2019"
        detail="9 números"
        highlight="2 sin leer"
        progress={4 / 9}
        progressLabel="4 de 9 leídos"
      />,
    );
    const unread = tree.root
      .findAllByType(Text)
      .find(node => node.props.children === '2 sin leer');
    expect(unread).toBeDefined();
    expect(StyleSheet.flatten(unread!.props.style).color).toBe(darkColors.textHighlight);
    expect(
      tree.root.findAll(
        node => node.props.accessibilityLabel === 'Faro Negro, 2012 – 2019, 9 números, 4 de 9 leídos, 2 sin leer',
      ),
    ).not.toHaveLength(0);
  });

  it('marca el visto y oscurece la portada sin barra de progreso cuando está leído', () => {
    const tree = render(
      <CoverCard coverUri="https://example.test/a.jpg" title="La Zarpa" meta="Tomo 2" progress={1} read />,
    );
    const texts = tree.root.findAllByType(Text).map(node => node.props.children);
    expect(texts).toContain('✓');
    const views = tree.root.findAllByType(View);
    expect(
      views.some(view => StyleSheet.flatten(view.props.style)?.backgroundColor === darkColors.overlay),
    ).toBe(true);
    expect(
      views.some(view => {
        const style = StyleSheet.flatten(view.props.style);
        return style?.height === 5 && style?.position === 'absolute';
      }),
    ).toBe(false);
  });

  it('pone dos bandas lisas detrás en una serie, sin pedir nada al servidor', () => {
    const tree = render(
      <CoverCard coverUri="https://example.test/s.jpg" title="Faro Negro" meta="2012 – 2019" stacked />,
    );
    const colors = [darkColors.buttonSecondary, darkColors.surfaceMuted];
    const views = tree.root.findAllByType(View);
    for (const color of colors) {
      expect(
        views.some(view => StyleSheet.flatten(view.props.style)?.backgroundColor === color),
      ).toBe(true);
    }
  });

  it('las bandas lisas no piden cómics al servidor', () => {
    const { getSeriesBooks } = require('../src/shared/api/komga');
    render(
      <CoverCard coverUri="https://example.test/s.jpg" title="Faro Negro" stacked />,
    );
    expect(getSeriesBooks).not.toHaveBeenCalled();
  });

  it('sigue el color del tema claro y en oscuro', () => {
    mockThemeState.dark = false;
    const lightTree = render(<CoverCard coverUri="https://example.test/a.jpg" title="La Zarpa" />);
    expect(
      lightTree.root
        .findAllByType(Text)
        .some(node => StyleSheet.flatten(node.props.style)?.color === lightColors.text),
    ).toBe(true);

    mockThemeState.dark = true;
    const darkTree = render(<CoverCard coverUri="https://example.test/a.jpg" title="La Zarpa" />);
    expect(
      darkTree.root
        .findAllByType(Text)
        .some(node => StyleSheet.flatten(node.props.style)?.color === darkColors.text),
    ).toBe(true);
  });

  it('con datos vacíos o incompletos no rompe ni escribe undefined', () => {
    const tree = render(<CoverCard coverUri="" title="" />);
    expect(JSON.stringify(tree.toJSON())).not.toContain('undefined');
    expect(coverUris(tree)).toEqual(['']);
  });
});

describe('CoverRow y SectionTitle', () => {
  it('muestra el título, las portadas y avisa del toque', () => {
    const onPress = jest.fn();
    const onTitlePress = jest.fn();
    const tree = render(
      <CoverRow
        title="En curso"
        subtitle="Series con números nuevos"
        onTitlePress={onTitlePress}
        items={[
          {
            id: '1',
            coverUri: 'https://example.test/1.jpg',
            title: 'La Zarpa',
            meta: 'Tomo 2',
            detail: '62 %',
            onPress,
          },
        ]}
      />,
    );
    expect(tree.root.findAllByType(Text).map(node => node.props.children)).toContain('En curso');
    expect(coverUris(tree)).toEqual(['https://example.test/1.jpg']);
    const titleButton = tree.root
      .findAll(node => node.props.accessibilityLabel === 'En curso')
      .find(node => typeof node.props.onPress === 'function');
    act(() => titleButton!.props.onPress());
    expect(onTitlePress).toHaveBeenCalledTimes(1);
    const item = tree.root
      .findAll(node => node.props.accessibilityLabel === 'La Zarpa, Tomo 2, 62 %')
      .find(node => typeof node.props.onPress === 'function');
    act(() => item!.props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('el título sin toque se anuncia como cabecera', () => {
    const tree = render(<SectionTitle title="Añadidas recientemente" />);
    expect(
      tree.root.findAllByType(Text).some(node => node.props.accessibilityRole === 'header'),
    ).toBe(true);
  });

  it('en móvil mantiene 112 y en tableta crece como la cuadrícula', () => {
    expect(getCoverRowWidth(390, 3, layout)).toBe(layout.coverWidth);
    expect(getCoverRowWidth(411, 3, layout)).toBe(layout.coverWidth);
    expect(getCoverRowWidth(900, 6, layout)).toBeGreaterThan(layout.coverWidth);
    const tree = render(
      <CoverRow title="Fila" items={[{ id: '1', coverUri: '', title: 'La Zarpa' }]} />,
    );
    expect(tree.root.findByType(CoverCard).props.width).toBeGreaterThanOrEqual(layout.coverWidth);
  });
});

describe('LargeCard', () => {
  it('pinta portada, textos, barra y los dos botones con su acción', () => {
    const primary = jest.fn();
    const secondary = jest.fn();
    const tree = render(
      <LargeCard
        coverUri="https://example.test/hero.jpg"
        badge="Nº 4"
        title="Faro Negro de Ana Rius"
        subtitle="Página 12 de 28"
        progress={0.4}
        primaryAction={{ label: 'Seguir leyendo', onPress: primary }}
        secondaryAction={{ label: 'Ver ficha', onPress: secondary, accessibilityLabel: 'Ver ficha del cómic' }}
      />,
    );
    expect(coverUris(tree)).toEqual(['https://example.test/hero.jpg']);
    const texts = tree.root.findAllByType(Text).map(node => node.props.children);
    expect(texts).toEqual(
      expect.arrayContaining(['Nº 4', 'Faro Negro de Ana Rius', 'Página 12 de 28', 'Seguir leyendo', 'Ver ficha']),
    );
    const card = tree.root.findAllByType(View)[0];
    expect(StyleSheet.flatten(card.props.style).height).toBe(layout.largeCardHeight);
    expect(StyleSheet.flatten(card.props.style).borderRadius).toBe(layout.largeCardRadius);

    const coverStyle = StyleSheet.flatten(tree.root.findByType(CoverImage).props.style);
    expect(coverStyle.position).toBe('absolute');
    expect(coverStyle.top).toBe(0);
    expect(coverStyle.aspectRatio).toBe(2 / 3);

    const gradient = tree.root
      .findAllByType(View)
      .map(view => StyleSheet.flatten(view.props.style)?.backgroundImage)
      .find(Boolean);
    expect(gradient).toContain(darkColors.background);
    expect(gradient).toContain(darkColors.overlay);
    expect(gradient.endsWith(`${darkColors.background} 100%)`)).toBe(true);

    const buttons = tree.root.findAllByType(TouchableOpacity);
    act(() => buttons[0].props.onPress());
    expect(primary).toHaveBeenCalledTimes(1);
    expect(buttons[1].props.accessibilityLabel).toBe('Ver ficha del cómic');
    act(() => buttons[1].props.onPress());
    expect(secondary).toHaveBeenCalledTimes(1);
  });

  it('en tema claro usa igualmente la paleta oscura y el fundido opaco', () => {
    mockThemeState.dark = false;
    const tree = render(
      <LargeCard
        coverUri="https://example.test/hero.jpg"
        title="Faro Negro"
        primaryAction={{ label: 'Seguir leyendo', onPress: jest.fn() }}
        secondaryAction={{ label: 'Ver ficha', onPress: jest.fn() }}
      />,
    );
    const title = tree.root.findAllByType(Text).find(node => node.props.children === 'Faro Negro');
    expect(StyleSheet.flatten(title!.props.style).color).toBe(darkColors.text);
    const buttons = tree.root.findAllByType(TouchableOpacity);
    expect(StyleSheet.flatten(buttons[0].props.style).backgroundColor).toBe(darkColors.buttonContrast);
    expect(StyleSheet.flatten(buttons[1].props.style).backgroundColor).toBe(darkColors.buttonSecondary);
    const primaryText = tree.root.findAllByType(Text).find(node => node.props.children === 'Seguir leyendo');
    expect(StyleSheet.flatten(primaryText!.props.style).color).toBe(darkColors.buttonContrastText);
    const secondaryText = tree.root.findAllByType(Text).find(node => node.props.children === 'Ver ficha');
    expect(StyleSheet.flatten(secondaryText!.props.style).color).toBe(darkColors.text);
    const gradient = tree.root
      .findAllByType(View)
      .map(view => StyleSheet.flatten(view.props.style)?.backgroundImage)
      .find(Boolean);
    expect(gradient.endsWith(`${darkColors.background} 100%)`)).toBe(true);
    mockThemeState.dark = true;
  });

  it('sin datos opcionales ni botón secundario sigue funcionando', () => {
    const tree = render(
      <LargeCard
        coverUri=""
        title=""
        primaryAction={{ label: 'Seguir leyendo', onPress: jest.fn() }}
      />,
    );
    expect(tree.root.findAllByType(TouchableOpacity)).toHaveLength(1);
    expect(JSON.stringify(tree.toJSON())).not.toContain('undefined');
  });
});

describe('GuideCard', () => {
  it('usa la portada propia cuando la lista la tiene', () => {
    const onPress = jest.fn();
    const tree = render(
      <GuideCard
        name="La noche sin luz"
        type="Evento"
        readCount={12}
        totalCount={46}
        coverUri="https://example.test/guide.jpg"
        comicCoverUris={['https://example.test/1.jpg', 'https://example.test/2.jpg']}
        onPress={onPress}
      />,
    );
    expect(coverUris(tree)).toEqual(['https://example.test/guide.jpg']);
    const texts = tree.root.findAllByType(Text).map(node => node.props.children);
    expect(texts).toEqual(
      expect.arrayContaining(['La noche sin luz', 'Evento', '12 de 46 leídos']),
    );
    const pressable = tree.root
      .findAll(node => node.props.accessibilityLabel === 'La noche sin luz, Evento, 12 de 46 leídos')
      .find(node => typeof node.props.onPress === 'function');
    act(() => pressable!.props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('sin portada propia pone tres portadas de sus cómics inclinadas', () => {
    const tree = render(
      <GuideCard
        name="La noche sin luz"
        type="Evento"
        readCount={12}
        totalCount={46}
        comicCoverUris={[
          'https://example.test/1.jpg',
          'https://example.test/2.jpg',
          'https://example.test/3.jpg',
          'https://example.test/4.jpg',
        ]}
      />,
    );
    expect(coverUris(tree)).toEqual([
      'https://example.test/1.jpg',
      'https://example.test/2.jpg',
      'https://example.test/3.jpg',
    ]);
    const tilts = tree.root
      .findAllByType(View)
      .map(view => StyleSheet.flatten(view.props.style)?.transform)
      .filter(Boolean)
      .map(transform => transform[0].rotate);
    expect(tilts).toEqual(['-12deg', '0deg', '12deg']);
  });

  it('sin cómics, tipo ni leídos mantiene el hueco y no escribe undefined', () => {
    const tree = render(<GuideCard name="Guía vacía" />);
    expect(coverUris(tree)).toEqual([]);
    expect(JSON.stringify(tree.toJSON())).not.toContain('undefined');
  });
});

describe('CharacterCircle', () => {
  it('pinta el círculo de 84 con la imagen y el nombre debajo', () => {
    const onPress = jest.fn();
    const tree = render(
      <CharacterCircle
        name="La Zarpa"
        coverUri="https://example.test/char.jpg"
        onPress={onPress}
      />,
    );
    expect(coverUris(tree)).toEqual(['https://example.test/char.jpg']);
    const circle = tree.root
      .findAllByType(View)
      .map(view => StyleSheet.flatten(view.props.style))
      .find(style => style?.width === layout.characterSize && style?.height === layout.characterSize);
    expect(circle?.borderRadius).toBe(layout.characterSize / 2);
    expect(tree.root.findAllByType(Text).map(node => node.props.children)).toContain('La Zarpa');
    const pressable = tree.root
      .findAll(node => node.props.accessibilityLabel === 'La Zarpa')
      .find(node => typeof node.props.onPress === 'function');
    act(() => pressable!.props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('acepta el tamaño pequeño de una ficha, oculta el nombre y usa la inicial sin portada', () => {
    const tree = render(
      <CharacterCircle name="niebla" size={layout.characterSmallSize} showName={false} />,
    );
    const circle = tree.root
      .findAllByType(View)
      .map(view => StyleSheet.flatten(view.props.style))
      .find(style => style?.width === layout.characterSmallSize && style?.height === layout.characterSmallSize);
    expect(circle?.borderRadius).toBe(layout.characterSmallSize / 2);
    expect(tree.root.findAllByType(Text).map(node => node.props.children)).toEqual(['N']);
  });
});
