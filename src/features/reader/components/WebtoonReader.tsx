import React, { forwardRef, useImperativeHandle, useMemo, useRef } from 'react';
import {
  FlatList,
  Image,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import type { ListViewToken as ViewToken } from '@react-native/virtualized-lists';
import { BookPage } from '@shared/types/komga';
import { PageSource } from '../types';
import {
  computeCropLayout,
  CropRect,
  getCroppedPageHeight,
} from '../pageMargins';

const FALLBACK_ASPECT = 1.4; // alto/ancho típico de una página de cómic

export interface WebtoonReaderRef {
  goToPage: (pageIndex: number) => void;
}

interface Props {
  pages: BookPage[];
  getPageSource: (page: BookPage) => PageSource;
  getPageCrop?: (page: BookPage) => CropRect | null;
  backgroundColor: string;
  initialPageIndex: number;
  onPageIndexChange: (pageIndex: number) => void;
  onTapCenter: () => void;
  renderEndPage?: (onEdgeTap?: (xRatio: number) => void) => React.ReactElement;
}

type WebtoonItem = { kind: 'page'; page: BookPage } | { kind: 'end' };

export const WebtoonReader = forwardRef<WebtoonReaderRef, Props>(function WebtoonReaderImpl(
  {
    pages,
    getPageSource,
    getPageCrop,
    backgroundColor,
    initialPageIndex,
    onPageIndexChange,
    onTapCenter,
    renderEndPage,
  },
  ref,
) {
  const { width: SCREEN_W, height: SCREEN_H } = useWindowDimensions();
  const listRef = useRef<FlatList<WebtoonItem>>(null);
  const hasEndPage = !!renderEndPage && pages.length > 0;
  const data = useMemo<WebtoonItem[]>(
    () => [
      ...pages.map(page => ({ kind: 'page' as const, page })),
      ...(hasEndPage ? [{ kind: 'end' as const }] : []),
    ],
    [pages, hasEndPage],
  );
  const pageCountRef = useRef(pages.length);
  pageCountRef.current = pages.length;
  const onPageIndexChangeRef = useRef(onPageIndexChange);
  onPageIndexChangeRef.current = onPageIndexChange;

  useImperativeHandle(ref, () => ({
    goToPage: (pageIndex: number) => {
      if (hasEndPage && pageIndex >= pageCountRef.current) {
        listRef.current?.scrollToEnd({ animated: true });
        return;
      }
      listRef.current?.scrollToIndex({ index: pageIndex, animated: true });
    },
  }));

  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    if (viewableItems.length === 0) {
      return;
    }
    const topMost = viewableItems[0].index;
    if (topMost !== null && topMost !== undefined) {
      onPageIndexChangeRef.current(topMost);
    }
  }).current;

  return (
    <FlatList
      ref={listRef}
      data={data}
      keyExtractor={item => (item.kind === 'end' ? 'end' : String(item.page.number))}
      initialScrollIndex={initialPageIndex > 0 ? initialPageIndex : undefined}
      onScrollToIndexFailed={info => {
        // Sin layout exacto de cada imagen, el salto inicial es una
        // estimación; si falla, nos acercamos por offset y punto.
        listRef.current?.scrollToOffset({
          offset: info.averageItemLength * info.index,
          animated: false,
        });
      }}
      viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
      onViewableItemsChanged={onViewableItemsChanged}
      renderItem={({ item }) => {
        if (item.kind === 'end') {
          return (
            <View style={{ width: SCREEN_W, height: SCREEN_H }}>{renderEndPage?.()}</View>
          );
        }
        const page = item.page;
        const aspect = page.width && page.height ? page.height / page.width : FALLBACK_ASPECT;
        const imageAspect = 1 / aspect;
        const crop = getPageCrop?.(page) ?? null;
        const croppedHeight = crop
          ? getCroppedPageHeight(SCREEN_W, imageAspect, crop)
          : null;
        const cropLayout =
          crop && croppedHeight
            ? computeCropLayout(SCREEN_W, croppedHeight, imageAspect, crop, 'contain')
            : null;
        const height =
          cropLayout && croppedHeight ? croppedHeight : SCREEN_W * aspect;
        return (
          <TouchableOpacity accessibilityRole="button" activeOpacity={1} onPress={onTapCenter}>
            {cropLayout ? (
              <View
                style={[
                  styles.cropContainer,
                  { width: SCREEN_W, height, backgroundColor },
                ]}>
                <Image
                  source={getPageSource(page)}
                  style={[
                    styles.croppedImage,
                    {
                      left: cropLayout.left,
                      top: cropLayout.top,
                      width: cropLayout.width,
                      height: cropLayout.height,
                    },
                  ]}
                  resizeMode="stretch"
                />
              </View>
            ) : (
              <Image
                source={getPageSource(page)}
                style={{ width: SCREEN_W, height, backgroundColor }}
                resizeMode="contain"
              />
            )}
          </TouchableOpacity>
        );
      }}
    />
  );
});

const styles = StyleSheet.create({
  cropContainer: {
    overflow: 'hidden',
  },
  croppedImage: {
    position: 'absolute',
  },
});
