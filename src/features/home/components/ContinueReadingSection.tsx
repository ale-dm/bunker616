import React from 'react';
import { View } from 'react-native';
import { useAuth } from '@features/auth/AuthContext';
import { CoverRow, ErrorState, SectionTitle } from '@shared/components';
import { getContinueReadingBooks, selectHeroBook } from '../homeData';
import { makeBookCoverItem } from '../homeCoverItems';
import type { HomeSectionProps } from '../homeSections';
import { useHomeReading } from '../useHomeReading';

// «Seguir leyendo»: lo que está a medias y, con la etiqueta «Siguiente», lo
// que toca después de lo terminado. Nunca repite el cómic de la tarjeta.
export function ContinueReadingSection({ navigation }: HomeSectionProps) {
  const { credentials } = useAuth();
  const { inProgressQuery, onDeckQuery, inProgress, onDeck, ready } = useHomeReading();
  const baseUrl = credentials?.baseUrl ?? '';
  if (!ready) {
    return null;
  }
  const hero = selectHeroBook(inProgress, onDeck);
  const entries = getContinueReadingBooks(inProgress, onDeck, hero?.book.id);
  const items = entries.map(entry =>
    makeBookCoverItem({
      book: entry.book,
      baseUrl,
      label: entry.next ? 'Siguiente' : undefined,
      onPress: () =>
        navigation.navigate('Comic', {
          bookId: entry.book.id,
          title: entry.book.metadata.title || entry.book.name,
        }),
    }),
  );

  if (items.length === 0) {
    if (inProgressQuery.isError || onDeckQuery.isError) {
      return (
        <View>
          <SectionTitle title="Seguir leyendo" />
          <ErrorState
            message="No se pudo cargar lo que estás leyendo."
            onRetry={() => {
              inProgressQuery.refetch();
              onDeckQuery.refetch();
            }}
          />
        </View>
      );
    }
    return null;
  }

  return <CoverRow title="Seguir leyendo" items={items} />;
}
