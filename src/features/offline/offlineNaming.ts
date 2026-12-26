import { getComicText } from '@shared/utils/comicNaming';
import { OfflineBookRecord } from './offlineStore';

export interface OfflineText {
  title: string;
  subtitle?: string;
}

function hasSavedMetadata(record: OfflineBookRecord): boolean {
  return (
    record.seriesTitle !== undefined ||
    record.number !== undefined ||
    record.oneshot !== undefined ||
    record.tags !== undefined
  );
}

// Las descargas nuevas guardan serie y número; las antiguas solo el título y
// se siguen enseñando tal cual se guardaron.
export function getOfflineRecordText(record: OfflineBookRecord): OfflineText {
  if (!hasSavedMetadata(record)) {
    return { title: record.title };
  }
  const text = getComicText({
    metadata: {
      title: record.title,
      number: record.number,
      tags: record.tags,
    },
    seriesTitle: record.seriesTitle,
    oneshot: record.oneshot,
    pagesCount: record.pages.length,
  });
  const title = text.seriesName || text.title || record.title;
  const subtitle = [text.volumeLabel, text.years].filter(Boolean).join(' · ');
  return subtitle ? { title, subtitle } : { title };
}
