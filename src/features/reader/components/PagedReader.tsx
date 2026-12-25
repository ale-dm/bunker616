import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useWindowDimensions, View } from 'react-native';
import PagerView, { PagerViewOnPageSelectedEvent } from 'react-native-pager-view';
import { BookPage } from '@shared/types/komga';
import {
  buildReadingGroups,
  findAnchorGroupIndex,
  findSlotGroupIndex,
  PageSlot,
  resolveDoublePage,
} from '../pageGroups';
import { PageSource } from '../types';
import { FitMode, PageLayout } from '../readerPrefs';
import { CropRect } from '../pageMargins';
import { resolveEdgeTap, TapZones } from '../tapZones';
import { ZoomablePage } from './ZoomablePage';


export interface PagedReaderRef {
  goToPage: (pageIndex: number) => void;
  // 1 = siguiente en orden de lectura, -1 = anterior; avanza una vista (doble o simple).
  turnPage: (step: 1 | -1) => void;
}

interface Props {
  pages: BookPage[];
  getPageSource: (page: BookPage) => PageSource;
  getPageCrop?: (page: BookPage) => CropRect | null;
  cropEnabled?: boolean;
  rtl: boolean;
  pageLayout: PageLayout;
  splitSpreads: boolean;
  backgroundColor: string;
  fitMode: FitMode;
  tapZones: TapZones;
  initialPageIndex: number;
  onPageIndexChange: (pageIndex: number) => void;
  onGroupPositionChange?: (groupReadingIndex: number, groupCount: number) => void;
  onTapCenter: () => void;
  renderEndPage?: (onEdgeTap?: (xRatio: number) => void) => React.ReactElement;
}

export const PagedReader = forwardRef<PagedReaderRef, Props>(function PagedReaderImpl(
  {
    pages,
    getPageSource,
    getPageCrop,
    cropEnabled = false,
    rtl,
    pageLayout,
    splitSpreads,
    backgroundColor,
    fitMode,
    tapZones,
    initialPageIndex,
    onPageIndexChange,
    onGroupPositionChange,
    onTapCenter,
    renderEndPage,
  },
  ref,
) {
  const { width: SCREEN_W, height: SCREEN_H } = useWindowDimensions();
  const doublePage = resolveDoublePage(pageLayout, SCREEN_W, SCREEN_H);
  const hasEndPage = !!renderEndPage;
  const pagerRef = useRef<PagerView>(null);
  const anchorSlotRef = useRef<PageSlot>({ pageIndex: initialPageIndex });
  const layoutSyncPositionRef = useRef<number | null>(null);
  const isFirstRenderRef = useRef(true);

  const groups = buildReadingGroups(pages, doublePage, splitSpreads, rtl, hasEndPage);

  const [pagerPosition, setPagerPosition] = useState(() => {
    const initialGroupIndex = findAnchorGroupIndex(groups, anchorSlotRef.current);
    return rtl ? groups.length - 1 - initialGroupIndex : initialGroupIndex;
  });
  const pagerPositionRef = useRef(pagerPosition);

  // Si cambia la disposición (modo manual, orientación en automático, dirección
  // o división de dobles páginas) a mitad de lectura, hay que recolocar el
  // PagerView en la página que se estaba viendo, porque el significado de
  // "posición" cambia por completo. El ancla conserva la página (y la mitad si
  // estaba dividida), y los eventos de esta recolocación no cuentan como giro.
  useLayoutEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      return;
    }
    const newGroups = buildReadingGroups(pages, doublePage, splitSpreads, rtl, hasEndPage);
    const newGroupIndex = findAnchorGroupIndex(newGroups, anchorSlotRef.current);
    const newPosition = rtl ? newGroups.length - 1 - newGroupIndex : newGroupIndex;
    const previousPosition = pagerPositionRef.current;
    pagerPositionRef.current = newPosition;
    setPagerPosition(newPosition);
    layoutSyncPositionRef.current = newPosition !== previousPosition ? newPosition : null;
    requestAnimationFrame(() => {
      pagerRef.current?.setPageWithoutAnimation(newPosition);
    });
    // Si el PagerView no emite el evento (p. ej. misma posición), no dejar
    // bloqueados los giros de la persona.
    const timer = setTimeout(() => {
      if (layoutSyncPositionRef.current === newPosition) {
        layoutSyncPositionRef.current = null;
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [doublePage, rtl, splitSpreads, pages, hasEndPage]);

  useImperativeHandle(ref, () => ({
    goToPage: (pageIndex: number) => {
      const groupIndex = findSlotGroupIndex(groups, pageIndex);
      const position = rtl ? groups.length - 1 - groupIndex : groupIndex;
      pagerRef.current?.setPage(position);
    },
    turnPage: (step: 1 | -1) => goToGroupReadingIndex(activeGroupReadingIndex + step),
  }));

  const activeGroupReadingIndex = rtl ? groups.length - 1 - pagerPosition : pagerPosition;
  const displayGroups = rtl ? [...groups].reverse() : groups;
  const groupPositionCallbackRef = useRef(onGroupPositionChange);
  groupPositionCallbackRef.current = onGroupPositionChange;
  useEffect(() => {
    groupPositionCallbackRef.current?.(activeGroupReadingIndex, groups.length);
  }, [activeGroupReadingIndex, groups.length]);

  const handlePageSelected = (position: number) => {
    if (layoutSyncPositionRef.current !== null) {
      if (position === layoutSyncPositionRef.current) {
        layoutSyncPositionRef.current = null;
      }
      return;
    }
    const groupReadingIndex = rtl ? groups.length - 1 - position : position;
    const anchorGroupIndex = findAnchorGroupIndex(groups, anchorSlotRef.current);
    if (groupReadingIndex === anchorGroupIndex) {
      // Misma posición lógica (montaje, re-render o cambio de disposición):
      // no es un giro de página y no debe registrar progreso.
      pagerPositionRef.current = position;
      setPagerPosition(position);
      return;
    }
    const group = groups[groupReadingIndex] ?? [{ pageIndex: 0 }];
    const representativePage = Math.max(...group.map(slot => slot.pageIndex));
    anchorSlotRef.current =
      group.length === 1
        ? { pageIndex: group[0].pageIndex, half: group[0].half }
        : { pageIndex: representativePage };
    pagerPositionRef.current = position;
    setPagerPosition(position);
    onPageIndexChange(representativePage);
  };

  const goToGroupReadingIndex = (groupReadingIndex: number) => {
    if (groupReadingIndex < 0 || groupReadingIndex >= groups.length) {
      return;
    }
    const position = rtl ? groups.length - 1 - groupReadingIndex : groupReadingIndex;
    pagerRef.current?.setPage(position);
  };

  const handleTap = (xRatio: number) => {
    const action = resolveEdgeTap(xRatio, rtl, tapZones);
    if (action === 'next') {
      goToGroupReadingIndex(activeGroupReadingIndex + 1);
    } else if (action === 'previous') {
      goToGroupReadingIndex(activeGroupReadingIndex - 1);
    } else {
      onTapCenter();
    }
  };

  const pageAspect = (page: BookPage) =>
    page.width && page.height ? page.width / page.height : undefined;

  const renderHalf = (slot: PageSlot, page: BookPage, key: string) => {
    // La página completa (dos veces la pantalla) se recorta a la mitad visible.
    const shift = slot.half === 'second' ? -SCREEN_W : 0;
    return (
      <View key={key} collapsable={false} style={{ width: SCREEN_W, height: SCREEN_H, overflow: 'hidden' }}>
        <View style={{ position: 'absolute', left: shift, width: SCREEN_W * 2, height: SCREEN_H }}>
          <ZoomablePage
            source={getPageSource(page)}
            onTap={handleTap}
            backgroundColor={backgroundColor}
            fitMode={fitMode}
            width={SCREEN_W * 2}
            height={SCREEN_H}
            xOffset={shift}
            cropEnabled={cropEnabled}
            crop={getPageCrop?.(page) ?? null}
            imageAspect={pageAspect(page)}
          />
        </View>
      </View>
    );
  };

  return (
    <PagerView
      ref={pagerRef}
      style={{ flex: 1 }}
      initialPage={pagerPosition}
      onPageSelected={(e: PagerViewOnPageSelectedEvent) => {
        handlePageSelected(e.nativeEvent.position);
      }}>
      {displayGroups.map(group => {
        const key = group.map(slot => `${slot.pageIndex}${slot.half ?? ''}`).join('-');
        if (group.length === 1 && group[0].end) {
          return (
            <View key={key} collapsable={false} style={{ width: SCREEN_W, height: SCREEN_H }}>
              {renderEndPage?.(handleTap)}
            </View>
          );
        }
        if (group.length === 1 && group[0].half) {
          return renderHalf(group[0], pages[group[0].pageIndex], key);
        }
        if (group.length === 1) {
          const page = pages[group[0].pageIndex];
          return (
            <View key={key} collapsable={false}>
              <ZoomablePage
                source={getPageSource(page)}
                onTap={handleTap}
                backgroundColor={backgroundColor}
                fitMode={fitMode}
                cropEnabled={cropEnabled}
                crop={getPageCrop?.(page) ?? null}
                imageAspect={pageAspect(page)}
              />
            </View>
          );
        }
        const visualOrder = rtl ? [...group].reverse() : group;
        const half = SCREEN_W / 2;
        return (
          <View key={key} collapsable={false} style={{ flexDirection: 'row' }}>
            {[12, 6, 2].map((width, layer) => (
              <View
                key={`spine-${width}`}
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: half - width / 2,
                  top: 0,
                  bottom: 0,
                  width,
                  backgroundColor: `rgba(0,0,0,${[0.08, 0.18, 0.35][layer]})`,
                }}
              />
            ))}
            {visualOrder.map((slot, index) => {
              const page = pages[slot.pageIndex];
              return (
                <ZoomablePage
                  key={page.number}
                  source={getPageSource(page)}
                  onTap={handleTap}
                  backgroundColor={backgroundColor}
                  fitMode={fitMode}
                  width={half}
                  xOffset={index * half}
                  cropEnabled={cropEnabled}
                  crop={getPageCrop?.(page) ?? null}
                  imageAspect={pageAspect(page)}
                />
              );
            })}
          </View>
        );
      })}
    </PagerView>
  );
});
