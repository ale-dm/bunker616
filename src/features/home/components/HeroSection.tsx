import React from 'react';
import { View } from 'react-native';
import { useAuth } from '@features/auth/AuthContext';
import { bookThumbnailUrl } from '@shared/api/komga';
import { LargeCard } from '@shared/components';
import { useTheme } from '@shared/theme';
import { getComicText } from '@shared/utils/comicNaming';
import { selectHeroBook } from '../homeData';
import type { HomeSectionProps } from '../homeSections';
import { useHomeReading } from '../useHomeReading';

// Tarjeta grande con lo último leído. Si no hay nada en curso muestra lo que
// toca después (On Deck); si tampoco hay, la tarjeta no aparece.
export function HeroSection({ navigation }: HomeSectionProps) {
  const { credentials } = useAuth();
  const { layout, spacing } = useTheme();
  const { inProgress, onDeck, ready } = useHomeReading();
  if (!ready) {
    return null;
  }
  const hero = selectHeroBook(inProgress, onDeck);
  if (!hero) {
    return null;
  }

  const { book } = hero;
  const text = getComicText(book);
  const title = text.seriesName || text.title || book.metadata.title || book.name;
  const baseUrl = credentials?.baseUrl ?? '';
  const bookTitle = book.metadata.title || book.name;
  const total = book.media?.pagesCount ?? 0;
  const page = book.readProgress?.page ?? 0;
  const reading = hero.source === 'inProgress' || page > 0;
  const hasTotal = typeof total === 'number' && Number.isFinite(total) && total > 0;
  const subtitle = reading
    ? `Página ${page} de ${hasTotal ? total : 0}`
    : hasTotal
      ? `Sin leer · ${total} ${total === 1 ? 'página' : 'páginas'}`
      : 'Sin leer';
  const progress = reading && hasTotal ? Math.min(1, Math.max(0, page / total)) : undefined;
  const cardLabel = [title, text.volumeLabel, subtitle].filter(Boolean).join(', ');

  return (
    <View style={{ paddingHorizontal: layout.screenPadding, marginTop: spacing.lg }}>
      <LargeCard
        coverUri={bookThumbnailUrl(baseUrl, book.id)}
        title={title}
        badge={text.volumeLabel}
        subtitle={subtitle}
        progress={progress}
        accessibilityLabel={cardLabel}
        primaryAction={{
          label: 'Seguir leyendo',
          accessibilityLabel: `Seguir leyendo ${title}`,
          onPress: () =>
            navigation.navigate('Reader', {
              bookId: book.id,
              title: bookTitle,
              seriesId: book.seriesId,
            }),
        }}
        secondaryAction={{
          label: 'Ver ficha',
          accessibilityLabel: `Ver ficha de ${title}`,
          onPress: () =>
            navigation.navigate('Comic', {
              bookId: book.id,
              title: bookTitle,
            }),
        }}
      />
    </View>
  );
}
