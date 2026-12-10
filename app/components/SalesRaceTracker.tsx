import type { SECGroup } from '../lib/groups';
import { publicationDate } from '../lib/monthlyClosing';
import { countedCategories, longDate, percent, raceStatus, shortDate, weightLabel, type SalesRace } from '../lib/salesRace';
import './salesRace.css';

const number = (n: number) => n.toLocaleString('de-AT', { maximumFractionDigits: 1 });

/** Sales races sit below the weekly trackers. Without an imported race nothing is rendered. */
export function SalesRaceTracker({ groupId, races, calendarDay, realData = false }: { groupId: SECGroup['id']; races: readonly SalesRace[]; calendarDay: string; realData?: boolean }) {
  if (!races.length) return null;
  return <>{races.map((race, index) => <SalesRaceCard key={race.id} groupId={groupId} race={race} id={index === 0 ? groupId + '-section-sales-race' : undefined} calendarDay={calendarDay} realData={realData} />)}</>;
}

function SalesRaceCard({ groupId, race, id, calendarDay, realData }: { groupId: SECGroup['id']; race: SalesRace; id?: string; calendarDay: string; realData: boolean }) {
  const titleId = groupId + '-sales-race-' + race.id + '-title';
  const status = raceStatus(race, calendarDay);
  const categories = countedCategories(race);
  const overall = percent(race.market.overall);
  const counted = percent(race.market.cutoff);
  const weights = categories.map(c => weightLabel(c.weight) && `${c.label} ${weightLabel(c.weight)}`).filter(Boolean).join(' · ');
  const weighted = categories.some(c => { const r = race.market.results.find(x => x.key === c.key); return r && r.sellout !== null && r.actual !== null && r.sellout !== r.actual; });
  return <section id={id} className="configured-card current-targets sales-race" aria-labelledby={titleId} tabIndex={-1} data-sales-race={race.department} data-race-state={status.state}>
    <header className="current-targets-heading"><div><h2 id={titleId}>Sales Race</h2><p>{race.name}</p></div><span className="current-targets-cadence sales-race-badge">On-top-Ziel</span></header>
    <p className="sales-race-period" data-state={status.state}><span>Aktionszeitraum <time dateTime={race.startsOn}>{shortDate(race.startsOn)}</time> – <time dateTime={race.endsOn}>{longDate(race.endsOn)}</time></span><b>{status.label}</b></p>
    <dl className="current-targets-update"><div><dt>Letzte Aktualisierung</dt><dd><time dateTime={race.publishedAt}>{publicationDate(race.publishedAt)}</time></dd></div><div><dt>Datenstand</dt><dd><time dateTime={race.asOf}>{longDate(race.asOf)}</time></dd></div></dl>
    <div className="sales-race-overall">
      <div><span className="sales-race-overall-label">Gesamterreichung</span>{weights && <small>gewichtet · {weights}</small>}</div>
      <strong className="current-target-achievement" data-result-available={overall !== null} data-threshold-reached={overall !== null && overall >= 100}>{overall === null ? 'Noch kein Ist' : number(overall) + '%'}</strong>
    </div>
    {overall !== null && <div className="sales-race-meter" role="img" aria-label={`${number(overall)} % des Sales-Race-Ziels erreicht`}><i style={{ width: Math.max(0, Math.min(100, overall)) + '%' }} /></div>}
    <div className="current-targets-block">
      <div className="current-targets-columns" aria-hidden="true"><span>Kategorie / Ist</span><span>Race-Ziel</span></div>
      <ul aria-label={'Sales Race · ' + race.name}>{categories.map(category => {
        const result = race.market.results.find(r => r.key === category.key);
        const achievement = percent(result?.achievement ?? null);
        return <li key={category.key} data-race-category={category.key}><div className="current-target-row sales-race-row">
          <span className="current-target-name"><span className="current-target-label">{category.label}{weightLabel(category.weight) && <small className="sales-race-weight"> · {weightLabel(category.weight)}</small>}</span>
            <span className="current-target-actual">{result?.actual == null ? 'Ist noch ausstehend' : <>Ist <b>{number(result.actual)} {category.unit}</b>{result.sellout !== null && result.sellout !== result.actual && <> · verkauft {number(result.sellout)}</>}</>}</span></span>
          <span className="current-target-value"><strong><span className="sr-only">Race-Ziel </span>{result?.target == null ? 'Noch offen' : <>{number(result.target)} <small>{category.unit}</small></>}</strong>{achievement !== null && <span className="current-target-achievement" data-threshold-reached={achievement >= 100}>{number(achievement)}%<span className="sr-only"> des Race-Ziels erreicht</span></span>}</span>
        </div></li>;
      })}</ul>
      {!categories.length && <p className="current-targets-empty">Für deinen Markt liegen noch keine Race-Ziele vor.</p>}
    </div>
    <p className="current-targets-note">{[
      realData ? 'Stand laut Samsung Sales-Race-Tracker.' : 'Demo · synthetische Werte.',
      weighted ? 'Ist = gewerteter Sell-out laut Samsung, „verkauft“ zeigt die Stückzahl.' : '',
      overall !== null && counted !== null && counted < overall ? `Gewertet werden höchstens ${number(counted)} %.` : '',
    ].filter(Boolean).join(' ')}</p>
  </section>;
}
