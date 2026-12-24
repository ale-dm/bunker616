import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@features/auth/AuthContext';
import {
  bookThumbnailUrl,
  getReadListBooks,
  getReadListThumbnails,
  readListThumbnailUrl,
} from '@shared/api/komga';
import { GuideCard } from '@shared/components';
import { ReadList } from '@shared/types/komga';
import { parseGuideName } from '../guideText';

export interface GuideCardDetails {
  readCount?: number;
  hasOwnCover?: boolean;
}

interface Props {
  guide: ReadList;
  onPress: () => void;
  /** Datos ya cargados por la pantalla que la pinta (Inicio, #116). */
  details?: GuideCardDetails;
  /** Ancho de la tarjeta; por defecto el de la referencia (188). */
  width?: number;
}

// Tarjeta de una guía de Komga: cuenta los leídos con una petición ligera y
// usa la portada propia si existe; si no, tres portadas de sus cómics.
export function GuideCardItem({ guide, onPress, details, width }: Props) {
  const { api, credentials } = useAuth();
  const baseUrl = credentials?.baseUrl ?? '';
  const totalCount = guide.bookIds.length;
  const parsed = parseGuideName(guide.name);

  const detailsQuery = useQuery({
    queryKey: ['readlist', guide.id, 'card'],
    queryFn: async () => {
      const [readPage, posters] = await Promise.all([
        getReadListBooks(api!, guide.id, 0, 1, 'READ'),
        getReadListThumbnails(api!, guide.id).catch(() => []),
      ]);
      return {
        readCount: readPage.totalElements,
        hasOwnCover: posters.length > 0,
      };
    },
    enabled: !!api && !details,
    retry: false,
    staleTime: 60_000,
  });

  const cardDetails = details ?? detailsQuery.data;
  const readCount = cardDetails?.readCount;
  const coverUri =
    cardDetails?.hasOwnCover && baseUrl
      ? readListThumbnailUrl(baseUrl, guide.id)
      : undefined;
  const comicCoverUris = baseUrl
    ? guide.bookIds.slice(0, 3).map(bookId => bookThumbnailUrl(baseUrl, bookId))
    : [];

  return (
    <GuideCard
      name={parsed.name || guide.name}
      type={parsed.type}
      readCount={typeof readCount === 'number' ? readCount : undefined}
      totalCount={totalCount > 0 ? totalCount : undefined}
      coverUri={coverUri}
      comicCoverUris={comicCoverUris}
      onPress={onPress}
      width={width}
    />
  );
}
