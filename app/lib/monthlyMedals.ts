import { rollingClosing, type GroupId, type LevelHistoryEntry, type MonthlyReport, type PointHistoryEntry } from './monthlyClosing.ts';
import type { PerformanceTier } from './groups.ts';

export type MonthlyMedal = {
  month: string; points: number | null; tier: PerformanceTier; category: string;
  division?: GroupId; market?: string; absence?: boolean; beforeStart?: boolean;
};

/** Display the awarded month, using only the already authorized historical rows. */
export function monthlyMedalHistory(history: readonly PointHistoryEntry[], selected: Pick<MonthlyReport, 'month' | 'groupId'>, levels?: readonly LevelHistoryEntry[]): MonthlyMedal[] {
  const rows: readonly LevelHistoryEntry[] = levels ?? history.map(row => ({ ...row, groupId: selected.groupId }));
  return rollingClosing(history, selected).months.map(month => {
    const candidates = rows.filter(row => row.month === month);
    const own = candidates.filter(row => row.groupId === selected.groupId);
    // A parallel division must not displace the current one. Ambiguous months
    // remain unknown, just as in the authorized historical level projection.
    const row = own.length === 1 ? own[0] : own.length === 0 && candidates.length === 1 ? candidates[0] : undefined;
    const points = row && !row.participation ? row.points : null;
    const tier = selected.groupId === 'ST' ? 'unavailable' : points === 3 ? 'gold' : points === 2 ? 'silver' : points === 1 ? 'bronze' : 'unavailable';
    const category = tier === 'gold' ? 'Gold' : tier === 'silver' ? 'Silber' : tier === 'bronze' ? 'Bronze' : points === 0 && selected.groupId !== 'ST' ? '0 P.' : '—';
    return { month, points, tier, category, division: row?.division ?? row?.groupId, market: row?.market,
      absence: row?.participation === 'absent', beforeStart: row?.participation === 'not-started' };
  });
}
