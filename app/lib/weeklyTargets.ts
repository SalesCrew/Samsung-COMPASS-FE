import { groupMetricBlocks, type DASetting, type MetricDefinition, type SECGroup } from './groups.ts';
import {targetPeriodForStand,type TargetPeriod} from './targetPeriod.ts';
import { calendarTimeline, previousMonth } from './monthlyClosing.ts';
import {weeklyStandInMonth} from './weeklyStandDate.ts';

export type WeeklyTarget = MetricDefinition & { target: number | null; actual: number | null; sourceAsOf?:string; sourceUpdatedAt?:string;sourceTargetPeriod?:TargetPeriod|null;comments?:import('./excelComments.ts').CellComment[] };
export type WeeklyTargetSnapshot = {
  id: string;
  groupId: SECGroup['id'];
  setting: DASetting;
  month: string;
  asOf: string;
  updatedAt: string;
  targetPeriod?:TargetPeriod;
  replayAvailableOn?: string;
  sourceGroup?: 'HE'|'IM';
  metrics: readonly WeeklyTarget[];
};

/** Each independently delivered LH block has its own active revision at a dated stand. */
export function activeWeeklyRows<T extends {assignment_id:string;month:string;revision:number;as_of?:string;payload:{sourceGroup?:string}}>(rows:readonly T[]):T[]{
 const active=new Map<string,T>();
 for(const row of rows){const key=[row.assignment_id,row.month,row.as_of,row.payload.sourceGroup??'full'].join('|');const old=active.get(key);if(!old||row.revision>old.revision)active.set(key,row);}
 return [...active.values()];
}

/** Weekly deliveries replace the cumulative month-to-date snapshot; never sum them.
 * `month` defaults to the calendar month; the previous month shows its last stand
 * delivered by the calendar day, including a final tracker published after month end. */
function deliveredTargets(snapshots: readonly WeeklyTargetSnapshot[], group: SECGroup['id'], setting: DASetting, calendarDay: string, month = calendarDay.slice(0, 7)) {
  if (!calendarTimeline(calendarDay)) return [];
  if (month !== calendarDay.slice(0, 7) && month !== previousMonth(calendarDay.slice(0, 7))) return [];
  return snapshots.filter(snapshot => snapshot.groupId === group && snapshot.setting === setting
    && snapshot.month === month && weeklyStandInMonth(snapshot.month, snapshot.asOf)
    && Number.isFinite(Date.parse(snapshot.updatedAt))
    && snapshot.asOf <= calendarDay && (snapshot.replayAvailableOn??snapshot.updatedAt.slice(0, 10)) <= calendarDay);
}

export function currentTargets(snapshots: readonly WeeklyTargetSnapshot[], group: SECGroup['id'], setting: DASetting, calendarDay: string, month = calendarDay.slice(0, 7)) {
  const ordered=deliveredTargets(snapshots, group, setting, calendarDay, month)
    .sort((a, b) => b.asOf.localeCompare(a.asOf) || Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  if(!ordered.length)return null;
  if(group!=='LH'){const current=ordered[0],period=targetPeriodForStand(current,ordered);return period&&!current.targetPeriod?{...current,targetPeriod:period}:current;}
  // LH sources arrive independently. Keep each metric's own dated stand; never add MTD values.
  const metrics=new Map<string,WeeklyTarget>();
  for(const snapshot of ordered)for(const metric of snapshot.metrics)if(!metrics.has(metric.key))metrics.set(metric.key,{...metric,sourceAsOf:snapshot.asOf,sourceUpdatedAt:snapshot.updatedAt,sourceTargetPeriod:targetPeriodForStand(snapshot,ordered.filter(s=>s.metrics.some(m=>m.key===metric.key)))});
  return {...ordered[0],metrics:[...metrics.values()].sort((a,b)=>a.key.startsWith('he-')===b.key.startsWith('he-')?0:a.key.startsWith('he-')?-1:1)};
}

export function targetAchievement(actual: number | null, target: number | null) {
  return actual !== null && target !== null && Number.isFinite(actual) && Number.isFinite(target) && target > 0
    ? Math.round(actual / target * 1000) / 10 : null;
}

/** One active revision per dated MTD stand, ordered chronologically for the selected goal. */
export function targetProgressHistory(snapshots: readonly WeeklyTargetSnapshot[], group: SECGroup['id'], setting: DASetting, calendarDay: string, key: string, month = calendarDay.slice(0, 7)) {
  const dates = new Map<string, WeeklyTargetSnapshot>();
  for (const snapshot of deliveredTargets(snapshots, group, setting, calendarDay, month)) {
    if(group==='LH'&&!snapshot.metrics.some(m=>m.key===key))continue;
    const existing = dates.get(snapshot.asOf);
    if (!existing || Date.parse(snapshot.updatedAt) > Date.parse(existing.updatedAt)) dates.set(snapshot.asOf, snapshot);
  }
  const ordered=[...dates.values()].sort((a, b) => a.asOf.localeCompare(b.asOf));
  if(!ordered.some(s=>s.metrics.some(m=>m.key===key)))return[];
  return ordered.flatMap(snapshot => {
    const metric = snapshot.metrics.find(metric => metric.key === key);
    return [{ asOf: snapshot.asOf, updatedAt: snapshot.updatedAt, targetPeriod:snapshot.targetPeriod, actual: metric?.actual??null, target: metric?.target??null, unit:metric?.unit??null, achievement: metric?targetAchievement(metric.actual, metric.target):null }];
  }).map((stand, index, history) => {
    const previous = history[index - 1];
    // Compare adjacent cumulative stands, never a missing basis or an older month.
    const difference = stand.unit===previous?.unit && stand.actual !== null && previous?.actual != null
      && Number.isFinite(stand.actual) && Number.isFinite(previous.actual)
      ? Math.round((stand.actual - previous.actual) * 10) / 10 : null;
    return { ...stand, change: difference !== null && Number.isFinite(difference) ? difference || 0 : null, previousAsOf: previous?.asOf ?? null };
  });
}

// Separate synthetic current-month inputs, not recycled published closing values.
// These dates are sample deliveries, not a promised production weekday or scheduler.
export function weeklyTargetFixtures(group: SECGroup['id'], setting: DASetting = 'full'): WeeklyTargetSnapshot[] {
  const definitions = groupMetricBlocks(group, setting).flatMap(block => block.metrics);
  const heValues: Record<string, [number, number]> = { units: [50, 21], soundbar: [18, 7], asp: [900, 918], share: [50, 47] };
  return ['2026-10', '2026-11'].flatMap(month => [1, 4, 8, 15].map(day => ({
    id: `demo-targets-${group}-${setting}-${month}-${day}`,
    groupId: group, setting, month, asOf: `${month}-${String(day).padStart(2, '0')}`,
    updatedAt: `${month}-${String(day === 4 ? 5 : day).padStart(2, '0')}T08:00:00Z`,
    metrics: definitions.map((metric, index) => {
      const localKey = metric.key.replace(/^he-/, '');
      const he = group === 'HE' || metric.key.startsWith('he-');
      const target = group === 'ST' ? 100 : he ? heValues[localKey][0] : metric.unit === '€' ? 1000 : 40 + index * 10;
      const baseline = he ? heValues[localKey][1] : metric.unit === '€' ? 970 : Math.round(target * (.35 + index % 3 * .04));
      const actual = group === 'ST' || day === 1 ? null : metric.unit === 'Stück' ? Math.round(baseline * (day === 4 ? .5 : day === 15 ? 1.5 : 1)) : day === 4 ? baseline - (metric.unit === '€' ? 15 : 2) : baseline;
      return { ...metric, target, actual };
    }),
  })));
}
