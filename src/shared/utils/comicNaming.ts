// Textos comunes para nombrar cómics y series (ver «Cómo se nombra un cómic»
// en docs/diseno/REDISENO.md). Las entradas son parciales a propósito: los
// datos guardados en el móvil pueden venir de versiones antiguas sin etiquetas
// ni otros campos, y nunca deben producir «undefined».

export type VolumeKind = 'tomo' | 'numero';

type TagList = readonly (string | null | undefined)[] | null | undefined;

export interface BookTextInput {
  name?: string | null;
  title?: string | null;
  seriesTitle?: string | null;
  oneshot?: boolean | null;
  pagesCount?: number | null;
  media?: { pagesCount?: number | null } | null;
  readProgress?: { page?: number | null; completed?: boolean | null } | null;
  metadata?: {
    title?: string | null;
    number?: string | number | null;
    tags?: TagList;
  } | null;
}

export interface SeriesTextInput {
  name?: string | null;
  booksCount?: number | null;
  metadata?: {
    title?: string | null;
    tags?: TagList;
  } | null;
  booksMetadata?: {
    tags?: TagList;
  } | null;
}

export interface SeriesText {
  name: string;
  years?: string;
  count?: string;
}

export interface ComicText {
  title: string;
  seriesName?: string;
  volumeLabel?: string;
  volumeKind: VolumeKind;
  years?: string;
  count?: string;
  progress?: string;
}

export interface ComicTextOptions {
  series?: SeriesTextInput | null;
  seriesBooks?: readonly BookTextInput[] | null;
}

const TOMO_MIN_PAGES = 81;
const TRAILING_YEARS = /\s*\(\s*(\d{4})(?:\s*[-–—]\s*(\d{4}|actual|hoy|presente|present))?\s*\)\s*$/i;
const ONGOING_YEAR = /^(actual|hoy|presente|present)$/i;

function asText(value: unknown): string {
  if (typeof value === 'string') {
    return value.trim();
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return '';
}

function collectTags(...lists: TagList[]): Set<string> {
  const tags = new Set<string>();
  for (const list of lists) {
    if (!Array.isArray(list)) {
      continue;
    }
    for (const tag of list) {
      if (typeof tag === 'string' && tag.trim()) {
        tags.add(tag.trim().toLowerCase());
      }
    }
  }
  return tags;
}

function getPagesCount(book: BookTextInput): number | undefined {
  const pages = book.media?.pagesCount ?? book.pagesCount;
  return typeof pages === 'number' && Number.isFinite(pages) && pages > 0 ? pages : undefined;
}

function readNumber(book: BookTextInput): string {
  return asText(book.metadata?.number);
}

function isOneshot(book: BookTextInput, tags?: Set<string>): boolean {
  const bookTags = tags ?? collectTags(book.metadata?.tags);
  return book.oneshot === true || bookTags.has('oneshot');
}

function getBookKind(book: BookTextInput): { kind: VolumeKind; known: boolean } {
  const tags = collectTags(book.metadata?.tags);
  if (tags.has('tomo')) {
    return { kind: 'tomo', known: true };
  }
  if (tags.has('grapa')) {
    return { kind: 'numero', known: true };
  }
  const pages = getPagesCount(book);
  if (pages !== undefined) {
    return { kind: pages >= TOMO_MIN_PAGES ? 'tomo' : 'numero', known: true };
  }
  return { kind: 'numero', known: false };
}

function getProgressLabel(book: BookTextInput, kind: VolumeKind): string | undefined {
  const total = getPagesCount(book);
  if (total === undefined) {
    return undefined;
  }
  const progress = book.readProgress;
  if (!progress) {
    return undefined;
  }
  const completed = progress.completed === true;
  const rawPage = typeof progress.page === 'number' && Number.isFinite(progress.page) ? progress.page : 0;
  const read = completed ? total : Math.min(total, Math.max(0, rawPage));
  if (kind === 'tomo') {
    return `${Math.round((read / total) * 100)} %`;
  }
  const remaining = total - read;
  if (remaining <= 0) {
    return undefined;
  }
  return remaining === 1 ? 'Queda 1 pág.' : `Quedan ${remaining} págs.`;
}

function getSeriesUnit(
  series: SeriesTextInput,
  books: readonly BookTextInput[] | null | undefined,
): VolumeKind | undefined {
  const tags = collectTags(series.metadata?.tags, series.booksMetadata?.tags);
  const hasTomo = tags.has('tomo');
  const hasGrapa = tags.has('grapa');
  if (hasTomo && !hasGrapa) {
    return 'tomo';
  }
  if (hasGrapa && !hasTomo) {
    return 'numero';
  }
  if (Array.isArray(books) && books.length > 0) {
    const kinds = books
      .filter(book => !isOneshot(book))
      .map(book => getBookKind(book))
      .filter(info => info.known)
      .map(info => info.kind);
    if (kinds.length > 0 && kinds.every(kind => kind === kinds[0])) {
      return kinds[0];
    }
  }
  return undefined;
}

export function splitNameYears(rawName: string | null | undefined): { name: string; years?: string } {
  const full = (rawName ?? '').trim();
  const match = full.match(TRAILING_YEARS);
  if (!match) {
    return { name: full };
  }
  const name = full.slice(0, match.index).trim();
  if (!name) {
    return { name: full };
  }
  const start = match[1];
  const end = match[2];
  const years = !end ? start : ONGOING_YEAR.test(end) ? `${start} – hoy` : `${start} – ${end}`;
  return { name, years };
}

export function getSeriesText(
  series: SeriesTextInput,
  books?: readonly BookTextInput[] | null,
): SeriesText {
  const rawName = asText(series.metadata?.title) || asText(series.name);
  const { name, years } = splitNameYears(rawName);
  const booksCount =
    typeof series.booksCount === 'number' && Number.isFinite(series.booksCount) && series.booksCount > 0
      ? Math.round(series.booksCount)
      : undefined;
  const total = booksCount ?? (Array.isArray(books) && books.length > 0 ? books.length : undefined);
  if (total === undefined) {
    return years ? { name, years } : { name };
  }
  const unit = getSeriesUnit(series, books);
  let count: string;
  if (unit === 'tomo') {
    count = `${total} ${total === 1 ? 'tomo' : 'tomos'}`;
  } else if (unit === 'numero') {
    count = `${total} ${total === 1 ? 'número' : 'números'}`;
  } else {
    count = `${total} ${total === 1 ? 'cómic' : 'cómics'}`;
  }
  return years ? { name, years, count } : { name, count };
}

// Nombre de la pestaña que agrupa los cómics de una serie: «Tomos»,
// «Números» o «Cómics» según lo que haya.
export function getSeriesTabLabel(
  series: SeriesTextInput,
  books?: readonly BookTextInput[] | null,
): string {
  const unit = getSeriesUnit(series, books);
  if (unit === 'tomo') {
    return 'Tomos';
  }
  if (unit === 'numero') {
    return 'Números';
  }
  return 'Cómics';
}

export function getComicText(book: BookTextInput, options?: ComicTextOptions): ComicText {
  const rawTitle = asText(book.metadata?.title) || asText(book.name) || asText(book.title);
  const titleData = splitNameYears(rawTitle);
  let seriesName: string | undefined;
  let years = titleData.years;
  let count: string | undefined;

  if (options?.series) {
    const seriesText = getSeriesText(options.series, options.seriesBooks);
    if (seriesText.name) {
      seriesName = seriesText.name;
      years = seriesText.years ?? years;
      count = seriesText.count;
    }
  }
  if (!seriesName) {
    const rawSeries = asText(book.seriesTitle);
    if (rawSeries) {
      const seriesData = splitNameYears(rawSeries);
      if (seriesData.name) {
        seriesName = seriesData.name;
        years = seriesData.years ?? years;
      }
    }
  }

  const tags = collectTags(book.metadata?.tags);
  const seriesTags = options?.series
    ? collectTags(options.series.metadata?.tags, options.series.booksMetadata?.tags)
    : undefined;
  const { kind } = getBookKind(book);
  const number = readNumber(book);
  const oneshot = isOneshot(book, tags) || seriesTags?.has('oneshot') === true;
  const volumeLabel = !oneshot && number ? `${kind === 'tomo' ? 'Tomo' : 'Nº'} ${number}` : undefined;
  const progress = getProgressLabel(book, kind);

  return {
    title: titleData.name,
    ...(seriesName ? { seriesName } : {}),
    ...(volumeLabel ? { volumeLabel } : {}),
    volumeKind: kind,
    ...(years ? { years } : {}),
    ...(count ? { count } : {}),
    ...(progress ? { progress } : {}),
  };
}
