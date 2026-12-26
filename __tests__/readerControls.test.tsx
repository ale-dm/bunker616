import React from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import renderer, { act } from 'react-test-renderer';

jest.mock('react-native-svg', () => {
  const { View: MockView } = require('react-native');
  return { __esModule: true, default: MockView, Path: MockView, Rect: MockView };
});

jest.mock('../src/shared/theme', () => {
  const { darkColors, lightColors } = require('../src/shared/theme/colors');
  const { typography } = require('../src/shared/theme/typography');
  const { radii, spacing, layout } = require('../src/shared/theme/spacing');
  return {
    useTheme: () => ({
      colors: darkColors,
      spacing,
      radii,
      layout,
      typography,
      isDark: true,
    }),
    lightColors,
  };
});

jest.mock('../src/features/offline/offlineStore', () => ({
  formatBytes: (bytes: number) => `${Math.round(bytes / 1024)} KB`,
}));

import { bookPageThumbnailUrl } from '../src/shared/api/komga';
import {
  buildPageGroups,
  buildReadingGroups,
  getReadingGroupPageLabel,
} from '../src/features/reader/pageGroups';
import {
  pageIndexFromScrubPosition,
  scrubRatioForPage,
} from '../src/features/reader/pageScrub';
import { ReaderTopBar } from '../src/features/reader/components/ReaderTopBar';
import { ReaderBottomBar } from '../src/features/reader/components/ReaderBottomBar';
import { MoreSheet } from '../src/features/reader/components/MoreSheet';
import { SettingsSheet } from '../src/features/reader/components/SettingsSheet';
import { PageGridSheet } from '../src/features/reader/components/PageGridSheet';
import { SCRUB_PREVIEW_DELAY_MS } from '../src/features/reader/pageScrub';

const mockTrackWindow = { x: 0, width: 300 };

function render(tree: React.ReactElement) {
  let result!: renderer.ReactTestRenderer;
  act(() => {
    result = renderer.create(tree);
  });
  return result;
}

function mockTrackMeasure(
  track: renderer.ReactTestInstance,
  windowState = mockTrackWindow,
) {
  (track.instance as unknown as {
    measureInWindow: (callback: (x: number, y: number, width: number, height: number) => void) => void;
  }).measureInWindow = callback => callback(windowState.x, 0, windowState.width, 4);
}

beforeEach(() => {
  mockTrackWindow.x = 0;
  mockTrackWindow.width = 300;
});

function labels(tree: renderer.ReactTestRenderer): string[] {
  return tree.root
    .findAllByType(TouchableOpacity)
    .map(node => node.props.accessibilityLabel)
    .filter(Boolean);
}

function buttonByLabel(tree: renderer.ReactTestRenderer, label: string) {
  return tree.root.find(
    node =>
      node.props.accessibilityLabel === label &&
      typeof node.props.onPress === 'function',
  );
}

describe('posición de la barra a página', () => {
  it('convierte la posición en occidental', () => {
    expect(pageIndexFromScrubPosition(0, 300, 28, false)).toBe(0);
    expect(pageIndexFromScrubPosition(300, 300, 28, false)).toBe(27);
    expect(pageIndexFromScrubPosition(150, 300, 28, false)).toBe(14);
    expect(pageIndexFromScrubPosition(-50, 300, 28, false)).toBe(0);
    expect(pageIndexFromScrubPosition(500, 300, 28, false)).toBe(27);
  });

  it('invierte la posición en manga RTL', () => {
    expect(pageIndexFromScrubPosition(0, 300, 28, true)).toBe(27);
    expect(pageIndexFromScrubPosition(300, 300, 28, true)).toBe(0);
    expect(pageIndexFromScrubPosition(150, 300, 28, true)).toBe(14);
    expect(pageIndexFromScrubPosition(-50, 300, 28, true)).toBe(27);
    expect(pageIndexFromScrubPosition(500, 300, 28, true)).toBe(0);
  });

  it('es preciso en tomos de más de 500 páginas', () => {
    const count = 650;
    const width = 320;
    for (const page of [0, 1, 17, 250, 499, 521, 648, 649]) {
      const ratio = page / (count - 1);
      expect(pageIndexFromScrubPosition(ratio * width, width, count, false)).toBe(page);
      expect(pageIndexFromScrubPosition(width - ratio * width, width, count, true)).toBe(page);
    }
  });

  it('toma la primera página si solo hay una o no hay ancho', () => {
    expect(pageIndexFromScrubPosition(150, 300, 1, false)).toBe(0);
    expect(pageIndexFromScrubPosition(150, 300, 1, true)).toBe(0);
    expect(pageIndexFromScrubPosition(150, 0, 28, false)).toBe(0);
  });

  it('coloca el punto entre el principio y el final', () => {
    expect(scrubRatioForPage(0, 28)).toBe(0);
    expect(scrubRatioForPage(27, 28)).toBe(1);
    expect(scrubRatioForPage(0, 1)).toBe(1);
  });
});

describe('contador del lector', () => {
  it('muestra una página suelta o el par de la vista doble', () => {
    const single = buildReadingGroups([], false, true, false);
    expect(getReadingGroupPageLabel(single, 11, 28)).toBe('12 / 28');
    const double = buildPageGroups(28, true).map(group => group.map(pageIndex => ({ pageIndex })));
    expect(getReadingGroupPageLabel(double, 0, 28)).toBe('1 / 28');
    expect(getReadingGroupPageLabel(double, 1, 28)).toBe('2–3 / 28');
    expect(getReadingGroupPageLabel(double, 2, 28)).toBe('2–3 / 28');
  });

  it('mantiene el número en las mitades de una página apaisada', () => {
    const portrait = { width: 800, height: 1200 };
    const spread = { width: 1600, height: 1200 };
    const groups = buildReadingGroups([portrait, spread, portrait], false, true, true);
    expect(getReadingGroupPageLabel(groups, 1, 3)).toBe('2 / 3');
  });

  it('no se rompe sin páginas', () => {
    expect(getReadingGroupPageLabel([], 0, 0)).toBe('0 / 0');
  });
});

describe('barra superior del lector', () => {
  it('lleva volver, nombre, ajuste de página y más', () => {
    const onBack = jest.fn();
    const onToggleFitMode = jest.fn();
    const onMore = jest.fn();
    const tree = render(
      <ReaderTopBar
        title="Faro Negro nº 4"
        topInset={0}
        leftInset={0}
        rightInset={0}
        showFitMode
        fitMode="contain"
        onBack={onBack}
        onToggleFitMode={onToggleFitMode}
        onMore={onMore}
      />,
    );

    expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Faro Negro nº 4')).toBe(true);
    act(() => buttonByLabel(tree, 'Volver').props.onPress());
    act(() => buttonByLabel(tree, 'Ajuste de página: completa').props.onPress());
    act(() => buttonByLabel(tree, 'Más opciones').props.onPress());
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onToggleFitMode).toHaveBeenCalledTimes(1);
    expect(onMore).toHaveBeenCalledTimes(1);
  });

  it('oculta el ajuste de página en webtoon y cambia la etiqueta a llenar', () => {
    const tree = render(
      <ReaderTopBar
        title="Faro"
        topInset={0}
        leftInset={0}
        rightInset={0}
        showFitMode={false}
        fitMode="contain"
        onBack={jest.fn()}
        onToggleFitMode={jest.fn()}
        onMore={jest.fn()}
      />,
    );
    expect(labels(tree)).not.toContain('Ajuste de página: completa');

    const coverTree = render(
      <ReaderTopBar
        title="Faro"
        topInset={0}
        leftInset={0}
        rightInset={0}
        showFitMode
        fitMode="cover"
        onBack={jest.fn()}
        onToggleFitMode={jest.fn()}
        onMore={jest.fn()}
      />,
    );
    expect(labels(coverTree)).toContain('Ajuste de página: llenar');
  });
});

describe('barra inferior del lector', () => {
  const baseProps = {
    pageCount: 28,
    activeIndex: 11,
    pageLabel: '12 / 28',
    timeLeftLabel: '16 páginas restantes',
    canPrevious: true,
    canNext: true,
    bottomInset: 0,
    leftInset: 0,
    rightInset: 0,
    getThumbnailSource: () => null,
    onJumpToPage: jest.fn(),
    onPrevious: jest.fn(),
    onNext: jest.fn(),
    onOpenPageGrid: jest.fn(),
  };

  it('no lleva el marcador ni los ajustes (pasan a la hoja «más»)', () => {
    const tree = render(<ReaderBottomBar {...baseProps} rtl={false} />);
    const all = labels(tree);
    expect(all).not.toContain('Ajustes de lectura');
    expect(all).not.toContain('Marcar página');
    expect(all).not.toContain('Quitar marcador');
    expect(all).toContain('Abrir cuadrícula de páginas');
    expect(tree.root.findAllByType(Text).some(node => node.props.children === '12 / 28')).toBe(true);
    expect(tree.root.findAllByType(Text).some(node => node.props.children === '16 páginas restantes')).toBe(true);
  });

  it('en occidental la izquierda va a la anterior y la derecha a la siguiente', () => {
    const props = { ...baseProps, onPrevious: jest.fn(), onNext: jest.fn() };
    const tree = render(<ReaderBottomBar {...props} rtl={false} />);
    const arrowLabels = labels(tree).filter(label => label.startsWith('Página '));
    expect(arrowLabels).toEqual(['Página anterior', 'Página siguiente']);
    act(() => buttonByLabel(tree, 'Página anterior').props.onPress());
    act(() => buttonByLabel(tree, 'Página siguiente').props.onPress());
    expect(props.onPrevious).toHaveBeenCalledTimes(1);
    expect(props.onNext).toHaveBeenCalledTimes(1);
  });

  it('en manga RTL la izquierda avanza y la derecha retrocede', () => {
    const props = { ...baseProps, onPrevious: jest.fn(), onNext: jest.fn() };
    const tree = render(<ReaderBottomBar {...props} rtl />);
    const arrowLabels = labels(tree).filter(label => label.startsWith('Página '));
    expect(arrowLabels).toEqual(['Página siguiente', 'Página anterior']);
    act(() => buttonByLabel(tree, 'Página siguiente').props.onPress());
    act(() => buttonByLabel(tree, 'Página anterior').props.onPress());
    expect(props.onNext).toHaveBeenCalledTimes(1);
    expect(props.onPrevious).toHaveBeenCalledTimes(1);
  });

  it('en manga RTL la fila inferior no se invierte (solo la barra y las flechas)', () => {
    const tree = render(<ReaderBottomBar {...baseProps} rtl />);
    expect(
      tree.root
        .findAllByType(View)
        .some(node => StyleSheet.flatten(node.props.style)?.flexDirection === 'row-reverse'),
    ).toBe(false);
  });

  it('vuelve a medir la posición de la barra al empezar el toque', () => {
    const onJumpToPage = jest.fn();
    const tree = render(
      <ReaderBottomBar
        {...baseProps}
        pageCount={600}
        activeIndex={0}
        pageLabel="1 / 600"
        rtl={false}
        onJumpToPage={onJumpToPage}
      />,
    );
    const slider = tree.root.find(node => node.props.accessibilityRole === 'adjustable');
    const track = slider.find(node => typeof node.props.onLayout === 'function');
    mockTrackMeasure(track);
    act(() =>
      track.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 4 } } }),
    );
    // La barra se mueve en pantalla sin cambiar su layout local (insets laterales).
    mockTrackWindow.x = 120;
    const eventAt = (x: number) => ({
      nativeEvent: { pageX: x },
      touchHistory: {
        numberActiveTouches: 0,
        indexOfSingleActiveTouch: -1,
        touchBank: [],
        mostRecentTimeStamp: x,
      },
    });
    // pageX 270 en pantalla = 150 dentro de la barra => mitad => índice 300.
    act(() => slider.props.onResponderGrant(eventAt(270)));
    expect(
      tree.root
        .findAllByType(Text)
        .some(node => [].concat(node.props.children).join('') === 'Página 301 de 600'),
    ).toBe(true);
    act(() => slider.props.onResponderRelease(eventAt(270)));
    expect(onJumpToPage).toHaveBeenCalledWith(300);
  });

  it('la barra de progreso se puede usar con lector de pantalla', () => {
    const props = { ...baseProps, onPrevious: jest.fn(), onNext: jest.fn() };
    const tree = render(<ReaderBottomBar {...props} rtl={false} />);
    const slider = tree.root.find(
      node => node.props.accessibilityRole === 'adjustable',
    );
    expect(slider.props.accessibilityLabel).toBe('Progreso del número, página 12 de 28');
    expect(slider.props.accessibilityValue).toEqual({ min: 1, max: 28, now: 12 });
    act(() => slider.props.onAccessibilityAction({ nativeEvent: { actionName: 'increment' } }));
    act(() => slider.props.onAccessibilityAction({ nativeEvent: { actionName: 'decrement' } }));
    expect(props.onNext).toHaveBeenCalledTimes(1);
    expect(props.onPrevious).toHaveBeenCalledTimes(1);
  });

  it('espera quieto antes de pedir la miniatura y salta solo al soltar', () => {
    jest.useFakeTimers();
    try {
      const getThumbnailSource = jest.fn((index: number) => ({ uri: `thumb-${index}` }));
      const onJumpToPage = jest.fn();
      const tree = render(
        <ReaderBottomBar
          {...baseProps}
          pageCount={600}
          activeIndex={0}
          pageLabel="1 / 600"
          rtl={false}
          getThumbnailSource={getThumbnailSource}
          onJumpToPage={onJumpToPage}
        />,
      );
      const slider = tree.root.find(node => node.props.accessibilityRole === 'adjustable');
      const track = slider.find(node => typeof node.props.onLayout === 'function');
      mockTrackMeasure(track);
      act(() =>
        track.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 4 } } }),
      );
      const eventAt = (x: number) => ({
        nativeEvent: { pageX: x, locationX: x },
        touchHistory: {
          numberActiveTouches: 0,
          indexOfSingleActiveTouch: -1,
          touchBank: [],
          mostRecentTimeStamp: x,
        },
      });
      act(() => slider.props.onResponderGrant(eventAt(100)));
      act(() => slider.props.onResponderMove(eventAt(200)));
      act(() => slider.props.onResponderMove(eventAt(150)));
      expect(getThumbnailSource).not.toHaveBeenCalled();
      expect(onJumpToPage).not.toHaveBeenCalled();
      expect(
        tree.root
          .findAllByType(Text)
          .some(node => [].concat(node.props.children).join('') === 'Página 301 de 600'),
      ).toBe(true);

      act(() => {
        jest.advanceTimersByTime(SCRUB_PREVIEW_DELAY_MS);
      });
      expect(getThumbnailSource).toHaveBeenCalledWith(300);

      act(() => slider.props.onResponderMove(eventAt(250)));
      act(() => {
        jest.advanceTimersByTime(SCRUB_PREVIEW_DELAY_MS);
      });
      expect(getThumbnailSource).toHaveBeenLastCalledWith(499);
      act(() => slider.props.onResponderRelease(eventAt(250)));
      expect(onJumpToPage).toHaveBeenCalledTimes(1);
      expect(onJumpToPage).toHaveBeenCalledWith(499);
    } finally {
      jest.useRealTimers();
    }
  });

  it('desactiva las flechas en los extremos', () => {
    const tree = render(
      <ReaderBottomBar {...baseProps} rtl={false} canPrevious={false} canNext={false} />,
    );
    expect(buttonByLabel(tree, 'Página anterior').props.disabled).toBe(true);
    expect(buttonByLabel(tree, 'Página siguiente').props.disabled).toBe(true);
  });
});

describe('hoja «más»', () => {
  const book = {
    id: 'b1',
    metadata: {
      title: 'Faro Negro',
      number: '4',
      authors: [{ name: 'Ana', role: 'writer' }],
      summary: 'Resumen.',
    },
  } as never;

  it('reúne marcador, ajustes, resumen, descarga y guardar en galería', () => {
    const onToggleBookmark = jest.fn();
    const onOpenSettings = jest.fn();
    const onDownload = jest.fn();
    const onSavePage = jest.fn();
    const tree = render(
      <MoreSheet
        visible
        onClose={jest.fn()}
        bookTitle="Faro Negro"
        book={book}
        pageCount={28}
        activeIndex={11}
        isBookmarked={false}
        bookmarks={[{ bookId: 'b1', pageIndex: 4, createdAt: 1 }]}
        canDownload
        saving={false}
        onToggleBookmark={onToggleBookmark}
        onOpenSettings={onOpenSettings}
        onJumpToPage={jest.fn()}
        onRemoveBookmark={jest.fn()}
        onRemoveDownload={jest.fn()}
        onDownload={onDownload}
        onSavePage={onSavePage}
      />,
    );
    const all = labels(tree);
    expect(all).toContain('Marcar página 12');
    expect(all).toContain('Ajustes de lectura');
    expect(all).toContain('Ir a la página marcada 5');
    expect(all).toContain('Borrar marcador de la página 5');
    expect(all).toContain('Cerrar opciones');
    const texts = tree.root.findAllByType(Text).map(node => node.props.children);
    expect(texts).toContain('Descargar para leer sin conexión');
    expect(texts).toContain('Guardar página en la galería');

    act(() => buttonByLabel(tree, 'Marcar página 12').props.onPress());
    act(() => buttonByLabel(tree, 'Ajustes de lectura').props.onPress());
    expect(onToggleBookmark).toHaveBeenCalledTimes(1);
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });

  it('cambia el marcador a quitar cuando la página ya está marcada', () => {
    const tree = render(
      <MoreSheet
        visible
        onClose={jest.fn()}
        bookTitle="Faro Negro"
        pageCount={28}
        activeIndex={11}
        isBookmarked
        bookmarks={[]}
        canDownload={false}
        saving={false}
        onToggleBookmark={jest.fn()}
        onOpenSettings={jest.fn()}
        onJumpToPage={jest.fn()}
        onRemoveBookmark={jest.fn()}
        onRemoveDownload={jest.fn()}
        onDownload={jest.fn()}
        onSavePage={jest.fn()}
      />,
    );
    expect(labels(tree)).toContain('Quitar marcador de la página 12');
  });
});

describe('hoja «más» en horizontal', () => {
  it('se desplaza entera y respeta los insets laterales e inferior', () => {
    const tree = render(
      <MoreSheet
        visible
        onClose={jest.fn()}
        bookTitle="Faro Negro"
        pageCount={28}
        activeIndex={0}
        isBookmarked={false}
        bookmarks={[{ bookId: 'b1', pageIndex: 4, createdAt: 1 }]}
        canDownload
        saving={false}
        bottomInset={48}
        leftInset={32}
        rightInset={32}
        onToggleBookmark={jest.fn()}
        onOpenSettings={jest.fn()}
        onJumpToPage={jest.fn()}
        onRemoveBookmark={jest.fn()}
        onRemoveDownload={jest.fn()}
        onDownload={jest.fn()}
        onSavePage={jest.fn()}
      />,
    );
    const scroll = tree.root.findByType(ScrollView);
    const contentStyle = StyleSheet.flatten(scroll.props.contentContainerStyle);
    expect(contentStyle.paddingLeft).toBe(44);
    expect(contentStyle.paddingRight).toBe(44);
    expect(contentStyle.paddingBottom).toBe(60);
    expect(
      scroll.findAll(node => node.props.accessibilityLabel === 'Guardar página en la galería').length,
    ).toBeGreaterThan(0);
    expect(scroll.findAll(node => node.props.accessibilityLabel === 'Cerrar opciones').length).toBeGreaterThan(0);
  });
});

describe('hoja de ajustes de lectura', () => {
  const props = {
    visible: true,
    onClose: jest.fn(),
    readerMode: 'paged' as const,
    onChangeReaderMode: jest.fn(),
    rtl: false,
    onChangeRtl: jest.fn(),
    tapZones: 'normal' as const,
    onChangeTapZones: jest.fn(),
    pageLayout: 'single' as const,
    onChangePageLayout: jest.fn(),
    splitSpreads: true,
    onToggleSplitSpreads: jest.fn(),
    fitMode: 'contain' as const,
    onChangeFitMode: jest.fn(),
    cropMargins: false,
    onToggleCropMargins: jest.fn(),
    background: 'black' as const,
    onChangeBackground: jest.fn(),
    dimIndex: 0,
    onChangeDimIndex: jest.fn(),
    incognito: false,
    onToggleIncognito: jest.fn(),
    libraryId: 'lib1',
    presetStatus: { series: true, library: false },
    onSaveSeries: jest.fn(),
    onSaveLibrary: jest.fn(),
    onRemoveSeriesPreset: jest.fn(),
  };

  it('conserva todos los ajustes en paginado', () => {
    const tree = render(<SettingsSheet {...props} />);
    const all = labels(tree);
    for (const label of [
      'Paginado',
      'Webtoon',
      'Occidental',
      'Manga (RTL)',
      'Normal',
      'Invertida',
      'Ambos avanzan',
      '1 página',
      '2 páginas',
      'Automático',
      'Dividir dobles',
      'Completa',
      'Llenar',
      'Recortar márgenes',
      'Negro',
      'Sepia',
      'Blanco',
      'Dinámico',
      'Brillo nivel 1 de 5',
      'Brillo nivel 5 de 5',
      'Incógnito',
      'Guardar ajustes para esta serie',
      'Guardar ajustes para toda la biblioteca',
      'Quitar ajustes de esta serie',
    ]) {
      expect(all).toContain(label);
    }
    act(() => buttonByLabel(tree, 'Llenar').props.onPress());
    expect(props.onChangeFitMode).toHaveBeenCalledWith('cover');
    act(() => buttonByLabel(tree, 'Manga (RTL)').props.onPress());
    expect(props.onChangeRtl).toHaveBeenCalledWith(true);
    act(() => buttonByLabel(tree, 'Dividir dobles').props.onPress());
    expect(props.onToggleSplitSpreads).toHaveBeenCalledTimes(1);
    act(() => buttonByLabel(tree, 'Dinámico').props.onPress());
    expect(props.onChangeBackground).toHaveBeenCalledWith('dynamic');
    act(() => buttonByLabel(tree, 'Recortar márgenes').props.onPress());
    expect(props.onToggleCropMargins).toHaveBeenCalledTimes(1);
  });

  it('en webtoon deja los ajustes que aplican y conserva fondo, brillo y privacidad', () => {
    const tree = render(<SettingsSheet {...props} readerMode="webtoon" />);
    const all = labels(tree);
    expect(all).not.toContain('Manga (RTL)');
    expect(all).not.toContain('Dividir dobles');
    expect(all).not.toContain('Llenar');
    expect(all).toContain('Negro');
    expect(all).toContain('Dinámico');
    expect(all).toContain('Recortar márgenes');
    expect(all).toContain('Brillo nivel 1 de 5');
    expect(all).toContain('Incógnito');
  });
});

describe('cuadrícula de páginas', () => {
  it('usa miniaturas y conserva la página actual y la numeración', () => {
    const getThumbnailSource = jest.fn((page: { number: number }) => ({
      uri: `https://example.test/pages/${page.number}/thumbnail`,
    }));
    const onSelectPage = jest.fn();
    const pages = [
      { number: 1, fileName: '1.jpg', mediaType: 'image/jpeg' },
      { number: 2, fileName: '2.jpg', mediaType: 'image/jpeg' },
    ];
    const tree = render(
      <PageGridSheet
        visible
        onClose={jest.fn()}
        pages={pages}
        activeIndex={1}
        topInset={0}
        leftInset={0}
        rightInset={0}
        getThumbnailSource={getThumbnailSource}
        onSelectPage={onSelectPage}
      />,
    );
    const images = tree.root.findAllByType(Image);
    expect(images.map(image => image.props.source.uri)).toEqual([
      'https://example.test/pages/1/thumbnail',
      'https://example.test/pages/2/thumbnail',
    ]);
    expect(getThumbnailSource).toHaveBeenCalledTimes(2);
    act(() => buttonByLabel(tree, 'Página 2').props.onPress());
    expect(onSelectPage).toHaveBeenCalledWith(1);
  });

  it('construye la URL de miniatura de página de Komga', () => {
    expect(bookPageThumbnailUrl('https://example.test', 'b1', 12)).toBe(
      'https://example.test/api/v1/books/b1/pages/12/thumbnail',
    );
  });
});
