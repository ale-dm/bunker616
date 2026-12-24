import { getOfflineRecordText } from '../src/features/offline/offlineNaming';
import type { OfflineBookRecord } from '../src/features/offline/offlineStore';

function record(overrides: Partial<OfflineBookRecord> = {}): OfflineBookRecord {
  return {
    bookId: 'book-1',
    title: 'Tomo 2',
    pages: [{ number: 1, fileName: '1.jpg', mediaType: 'image/jpeg' }],
    bytes: 100,
    downloadedAt: 1,
    ...overrides,
  };
}

describe('getOfflineRecordText', () => {
  it('usa la serie y el tomo o número en una descarga nueva', () => {
    const text = getOfflineRecordText(
      record({
        title: 'Tomo 2',
        seriesTitle: 'La Zarpa (2012-2019)',
        number: '2',
        oneshot: false,
        tags: ['tomo'],
      }),
    );
    expect(text).toEqual({ title: 'La Zarpa', subtitle: 'Tomo 2 · 2012 – 2019' });
  });

  it('decide número por las páginas cuando no hay etiqueta', () => {
    const text = getOfflineRecordText(
      record({
        title: 'Nº 4',
        seriesTitle: 'Otra serie',
        number: '4',
        oneshot: false,
        tags: [],
        pages: Array.from({ length: 20 }, (_, index) => ({
          number: index + 1,
          fileName: `${index + 1}.jpg`,
          mediaType: 'image/jpeg',
        })),
      }),
    );
    expect(text).toEqual({ title: 'Otra serie', subtitle: 'Nº 4' });
  });

  it('respeta un oneshot guardado sin número ni tomo', () => {
    const text = getOfflineRecordText(
      record({
        title: 'Único',
        seriesTitle: 'Único (2020)',
        number: '1',
        oneshot: true,
        tags: ['tomo'],
      }),
    );
    expect(text).toEqual({ title: 'Único', subtitle: '2020' });
  });

  it('enseña el título tal cual en una descarga antigua sin los campos nuevos', () => {
    const text = getOfflineRecordText(record({ title: 'La Zarpa (2012-2019)' }));
    expect(text).toEqual({ title: 'La Zarpa (2012-2019)' });
  });
});
