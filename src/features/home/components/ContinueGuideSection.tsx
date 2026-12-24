import React from 'react';
import { useAuth } from '@features/auth/AuthContext';
import { parseGuideName } from '@features/guides/guideText';
import { CoverRow } from '@shared/components';
import { getContinueGuide, getContinueGuideItems } from '../homeData';
import { makeBookCoverItem } from '../homeCoverItems';
import type { HomeSectionProps } from '../homeSections';
import { useHomeGuides } from '../useHomeGuides';

// «Sigue con <guía a medias>»: por dónde vas y los siguientes cómics en el
// orden de la guía. Reutiliza los cómics de la consulta de guías.
export function ContinueGuideSection({ navigation }: HomeSectionProps) {
  const { credentials } = useAuth();
  const { sortedEntries } = useHomeGuides();
  const entry = getContinueGuide(sortedEntries);
  if (!entry) {
    return null;
  }

  const items = getContinueGuideItems(entry);
  if (items.length === 0) {
    return null;
  }

  const baseUrl = credentials?.baseUrl ?? '';
  const parsed = parseGuideName(entry.guide.name);
  const title = `Sigue con ${parsed.name || entry.guide.name}`;
  const guideContext = { readListId: entry.guide.id, title: entry.guide.name };
  const rows = items.map(item => ({
    ...makeBookCoverItem({
      book: item.book,
      baseUrl,
      label: item.current ? 'Vas por aquí' : undefined,
      detail: `${item.position} de ${item.total}`,
      detailTone: 'secondary',
      onPress: () =>
        navigation.navigate('Comic', {
          bookId: item.book.id,
          title: item.book.metadata.title || item.book.name,
          guide: guideContext,
        }),
    }),
  }));

  return (
    <CoverRow
      title={title}
      items={rows}
      onTitlePress={() =>
        navigation.navigate('Guide', {
          readListId: entry.guide.id,
          title: entry.guide.name,
        })
      }
    />
  );
}
