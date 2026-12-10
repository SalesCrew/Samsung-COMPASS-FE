import type { SECGroup } from './groups.ts';

/** One sales race as the backend delivers it to a SEC: the race frame plus only the own market's row. */
export type SalesRaceCategory = { key: string; label: string; unit: string; weight: number | null };
export type SalesRaceResult = { key: string; target: number | null; sellout: number | null; actual: number | null; achievement: number | null };
export type SalesRace = {
  id: string; department: 'HE' | 'IM'; name: string; startsOn: string; endsOn: string; dataFrom: string | null; asOf: string;
  sourceUpdatedAt: string | null; publishedAt: string; progress: number | null; categories: SalesRaceCategory[];
  market: { store: string; index: number | null; results: SalesRaceResult[]; overall: number | null; cutoff: number | null };
};
/** Admin preview of an uploaded race file (all markets, before publication). */
export type SalesRacePreview = {
  sheet: string; issues: { row: number; column: string; message: string }[];
  race: (Omit<SalesRace, 'id' | 'publishedAt' | 'market'> & { raceKey: string; markets: SalesRace['market'][] }) | null;
  coverage: { matched: number; matchedStores: string[]; unmatched: string[] } | null;
  previous: { asOf: string; publishedAt: string; status: 'published' | 'hidden'; sameFile: boolean } | null;
};
export type SalesRaceListEntry = { id: string; department: 'HE' | 'IM'; name: string; raceKey: string; startsOn: string; endsOn: string; asOf: string; publishedAt: string; status: 'published' | 'hidden'; filename: string; markets: number; visible: boolean };

const day = (iso: string) => Date.parse(iso.slice(0, 10) + 'T12:00:00Z');
export const shortDate = (iso: string) => new Intl.DateTimeFormat('de-AT', { day: '2-digit', month: '2-digit', timeZone: 'UTC' }).format(new Date(day(iso))).replace(/\.?$/, '.');
export const longDate = (iso: string) => new Intl.DateTimeFormat('de-AT', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(new Date(day(iso)));

/** Percent with one decimal, from the file's fraction (0.2191 → 21.9). */
export const percent = (fraction: number | null) => fraction === null || !Number.isFinite(fraction) ? null : Math.round(fraction * 1000) / 10;

/** Categories without weight and without any target (e.g. IM Accessory at 0 %) do not count and stay hidden. */
export function countedCategories(race: Pick<SalesRace, 'categories' | 'market'>) {
  return race.categories.filter(category => {
    const result = race.market.results.find(r => r.key === category.key);
    return category.weight !== 0 || (result?.target ?? 0) > 0 || (result?.actual ?? 0) !== 0;
  });
}

export function raceStatus(race: Pick<SalesRace, 'startsOn' | 'endsOn'>, calendarDay: string) {
  const left = Math.round((day(race.endsOn) - day(calendarDay)) / 86400000);
  if (left < 0) return { state: 'finished' as const, label: 'Beendet' };
  if (left === 0) return { state: 'running' as const, label: 'Letzter Tag' };
  return { state: 'running' as const, label: left === 1 ? 'Noch 1 Tag' : `Noch ${left} Tage` };
}

/** Samsung names repeat what the card already says ("IM SEC Sales Race 2026 Q4 Xmas Promo" → "Q4 Xmas Promo"). */
export function raceLabel(name: string) {
  return name.replace(/^\s*(HE|IM|MX|LH)\b/i, '').replace(/\bSEC\b|\bSales\s*Race\b|\b20\d\d\b/gi, ' ').replace(/\s+/g, ' ').replace(/^[\s·:_-]+|[\s·:_-]+$/g, '').trim();
}

export const weightLabel = (weight: number | null) => weight === null ? null : `${Math.round(weight * 1000) / 10} %`;

/** Deliberately synthetic demo races for the UI preview; never real stores or figures. */
export function salesRaceFixtures(group: SECGroup['id'], calendarDay: string): SalesRace[] {
  const month = calendarDay.slice(0, 7), [y, m] = month.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  const asOf = new Date(Math.max(day(month + '-01'), day(calendarDay) - 5 * 86400000)).toISOString().slice(0, 10);
  const base = { startsOn: month + '-01', endsOn: last, dataFrom: month + '-01', asOf, sourceUpdatedAt: asOf + 'T13:10:00', publishedAt: asOf.slice(0, 8) + String(Math.min(28, Number(asOf.slice(8)) + 1)).padStart(2, '0') + 'T09:00:00Z', progress: .4 };
  const he: SalesRace = { ...base, id: 'demo-race-he', department: 'HE', name: 'HE TV-AV Sales Race Demo', categories: [{ key: 'tv', label: 'TV', unit: 'Stk.', weight: .85 }, { key: 'av', label: 'AV', unit: 'Stk.', weight: .15 }],
    market: { store: 'Demo-Markt', index: 1, results: [{ key: 'tv', target: 64, sellout: 21, actual: 29, achievement: 29 / 64 }, { key: 'av', target: 14, sellout: 9, actual: 9, achievement: 9 / 14 }], overall: .85 * 29 / 64 + .15 * 9 / 14, cutoff: .85 * 29 / 64 + .15 * 9 / 14 } };
  const im: SalesRace = { ...base, id: 'demo-race-im', department: 'IM', name: 'IM SEC Sales Race Demo Promo', categories: [{ key: 'hhp', label: 'HHP', unit: 'Stk.', weight: .7 }, { key: 'tablet', label: 'Tablet', unit: 'Stk.', weight: .15 }, { key: 'wear-tws', label: 'Wear & TWS', unit: 'Stk.', weight: .15 }, { key: 'accessory', label: 'Accessory', unit: 'Stk.', weight: 0 }],
    market: { store: 'Demo-Markt', index: 1, results: [{ key: 'hhp', target: 95, sellout: 41, actual: 41, achievement: 41 / 95 }, { key: 'tablet', target: 32, sellout: 17, actual: 17, achievement: 17 / 32 }, { key: 'wear-tws', target: 44, sellout: 47, actual: 47, achievement: 47 / 44 }, { key: 'accessory', target: 0, sellout: 0, actual: 0, achievement: 0 }],
      overall: .7 * 41 / 95 + .15 * 17 / 32 + .15 * 47 / 44, cutoff: .7 * 41 / 95 + .15 * 17 / 32 + .15 * 47 / 44 } };
  return group === 'HE' ? [he] : group === 'IM' ? [im] : group === 'LH' ? [he, im] : [];
}
