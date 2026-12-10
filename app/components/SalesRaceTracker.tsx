import type { SECGroup } from '../lib/groups';
import { countedCategories, longDate, percent, raceLabel, raceStatus, shortDate, type SalesRace } from '../lib/salesRace';
import './salesRace.css';

const number = (n: number) => n.toLocaleString('de-AT', { maximumFractionDigits: 1 });

/** Sales races sit below the weekly trackers. Without an imported race nothing is rendered. */
export function SalesRaceTracker({ groupId, races, calendarDay }: { groupId: SECGroup['id']; races: readonly SalesRace[]; calendarDay: string }) {
  if (!races.length) return null;
  return <>{races.map((race, index) => <SalesRaceCard key={race.id} groupId={groupId} race={race} id={index === 0 ? groupId + '-section-sales-race' : undefined} calendarDay={calendarDay} />)}</>;
}

/** Same anatomy as "Monatliche Ziele": heading, stand, one row per category. */
function SalesRaceCard({ groupId, race, id, calendarDay }: { groupId: SECGroup['id']; race: SalesRace; id?: string; calendarDay: string }) {
  const titleId = groupId + '-sales-race-' + race.id + '-title';
  const status = raceStatus(race, calendarDay);
  const categories = countedCategories(race);
  const overall = percent(race.market.overall);
  const reached = overall !== null && overall >= 100;
  const label = raceLabel(race.name);
  return <section id={id} className="configured-card current-targets sales-race" aria-labelledby={titleId} tabIndex={-1} data-sales-race={race.department} data-race-state={status.state}>
    <header className="current-targets-heading"><div><h2 id={titleId}>Sales Race</h2><p><time dateTime={race.startsOn}>{shortDate(race.startsOn)}</time>–<time dateTime={race.endsOn}>{longDate(race.endsOn)}</time>{label && <span className="sales-race-name">{label}</span>}</p></div><span className="current-targets-cadence">{status.label}</span></header>
    <dl className="current-targets-update"><div><dt>Datenstand</dt><dd><time dateTime={race.asOf}>{longDate(race.asOf)}</time></dd></div></dl>
    <div className="sales-race-overall">
      <span className="current-target-label">Gesamt</span>
      <strong className="current-target-achievement" data-threshold-reached={reached}>{overall === null ? '–' : number(overall) + '%'}</strong>
    </div>
    <div className="sales-race-meter" role="img" aria-label={overall === null ? 'Noch kein Ist' : `${number(overall)} % des Sales-Race-Ziels erreicht`} data-threshold-reached={reached}><i style={{ width: Math.max(0, Math.min(100, overall ?? 0)) + '%' }} /></div>
    <div className="current-targets-block">
      <div className="current-targets-columns" aria-hidden="true"><span>Kategorie / Ist</span><span>Ziel</span></div>
      <ul aria-label={'Sales Race · ' + race.name}>{categories.map(category => {
        const result = race.market.results.find(r => r.key === category.key);
        const achievement = percent(result?.achievement ?? null);
        return <li key={category.key} data-race-category={category.key}><div className="current-target-row sales-race-row">
          <span className="current-target-name"><span className="current-target-label">{category.label}</span>
            <span className="current-target-actual">Ist <b>{result?.actual == null ? '–' : number(result.actual) + ' ' + category.unit}</b></span></span>
          <span className="current-target-value"><strong><span className="sr-only">Ziel </span>{result?.target == null ? '–' : <>{number(result.target)} <small>{category.unit}</small></>}</strong>{achievement !== null && <span className="current-target-achievement" data-threshold-reached={achievement >= 100}>{number(achievement)}%<span className="sr-only"> erreicht</span></span>}</span>
        </div></li>;
      })}</ul>
      {!categories.length && <p className="current-targets-empty">Noch keine Ziele für deinen Markt.</p>}
    </div>
  </section>;
}
