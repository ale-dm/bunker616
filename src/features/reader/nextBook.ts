import { AxiosInstance } from 'axios';
import { getNextBookInReadList, getSeriesBooks } from '@shared/api/komga';
import { Book } from '@shared/types/komga';
import { GuideContext, RootStackParamList } from '@navigation/types';

export interface NextBookInput {
  api: AxiosInstance;
  bookId: string;
  seriesId: string;
  guide?: GuideContext;
}

// Si el cómic se abrió desde una guía, el siguiente es el de la guía; si no,
// se mantiene el siguiente de la serie.
export async function getNextBook({
  api,
  bookId,
  seriesId,
  guide,
}: NextBookInput): Promise<Book | undefined> {
  if (guide) {
    return (await getNextBookInReadList(api, guide.readListId, bookId)) ?? undefined;
  }
  const page = await getSeriesBooks(api, seriesId, 0, 500);
  const index = page.content.findIndex(book => book.id === bookId);
  return index >= 0 ? page.content[index + 1] : undefined;
}

export function nextReaderParams(
  book: Book,
  guide?: GuideContext,
): RootStackParamList['Reader'] {
  return {
    bookId: book.id,
    title: book.metadata.title || book.name,
    seriesId: book.seriesId,
    ...(guide ? { guide } : {}),
  };
}
