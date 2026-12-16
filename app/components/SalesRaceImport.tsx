'use client';
import { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import type { AdminRemote } from './AdminWorkbench';
import { longDate, percent, shortDate, weightLabel, type SalesRaceListEntry, type SalesRacePreview } from '../lib/salesRace';
import './salesRaceAdmin.css';

const pct = (fraction: number | null) => { const value = percent(fraction); return value === null ? '–' : value.toLocaleString('de-AT', { maximumFractionDigits: 1 }) + ' %'; };
const num = (value: number | null) => value === null ? '–' : value.toLocaleString('de-AT', { maximumFractionDigits: 1 });
/** A "Type: Sales Race" workbook: checked on the server, shown here, published separately from weekly stands. */
export function SalesRaceImport({ remote, previewId, filename, preview, onPublished }: { remote?: AdminRemote; previewId: string; filename: string; preview: SalesRacePreview; onPublished?: () => void }) {
  const [busy, setBusy] = useState(false), [result, setResult] = useState(''), [error, setError] = useState('');
  const race = preview.race, coverage = preview.coverage, previous = preview.previous;
  const alreadyLive = previous?.sameFile && previous.status === 'published';
  const reshow = previous?.sameFile && previous.status === 'hidden';
  const olderThanLive = !!race && !!previous && previous.status === 'published' && !previous.sameFile && previous.asOf > race.asOf;
  const total = coverage ? coverage.matched + coverage.unmatched.length : 0;
  async function publish() {
    if (!remote || !race) return;
    setBusy(true); setError(''); setResult('');
    try {
      await remote.request('/sales-races/' + previewId + '/publish', {});
      setResult(`Veröffentlicht für ${coverage?.matched ?? 0} SEC-Märkte`);
      onPublished?.();
    } catch (e) { setError(e instanceof Error ? e.message : 'Veröffentlichung fehlgeschlagen.'); }
    finally { setBusy(false); }
  }
  return <section className="admin-card sales-race-import" aria-labelledby="sales-race-import-title" data-testid="sales-race-import">
    <div className="admin-section-head"><div><span className="admin-step">SALES RACE · {race?.department ?? 'Datei'}</span><h2 id="sales-race-import-title">{race?.name ?? 'Sales-Race-Datei'}</h2><p className="admin-muted sales-race-file">{filename}</p></div><Trophy size={22} /></div>
    {race && <dl className="sales-race-facts">
      <div><dt>Zeitraum</dt><dd>{shortDate(race.startsOn)}–{longDate(race.endsOn)}</dd></div>
      <div><dt>Datenstand</dt><dd>{longDate(race.asOf)}</dd></div>
      <div><dt>Kategorien</dt><dd>{race.categories.filter(c => c.weight !== 0).map(c => c.label + ' ' + weightLabel(c.weight)).join(' · ')}</dd></div>
    </dl>}
    {preview.issues.length > 0 && <div className="sales-race-issues" role="alert"><strong>{preview.issues.length === 1 ? '1 Problem' : preview.issues.length + ' Probleme'}</strong><ul>{preview.issues.slice(0, 12).map((issue, i) => <li key={i}>{issue.row ? `Zeile ${issue.row}${issue.column ? ' · ' + issue.column : ''}: ` : ''}{issue.message}</li>)}</ul></div>}
    {coverage && <div className="sales-race-coverage" data-complete={!coverage.unmatched.length}>
      <span><b>{coverage.matched}</b> / {total} SEC-Märkte zugeordnet</span>
      {coverage.unmatched.length > 0 && <ul aria-label="SEC-Märkte ohne Race-Zeile">{coverage.unmatched.map(m => <li key={m}>{m}</li>)}</ul>}
    </div>}
    {olderThanLive && previous && <p className="admin-validation-pending">Älter als der aktuelle Stand vom {longDate(previous.asOf)}</p>}
    {race && <details className="sales-race-table"><summary>{race.markets.length} Märkte</summary>
      <div className="sales-race-table-scroll"><table><thead><tr><th scope="col">Markt</th>{race.categories.map(c => <th key={c.key} scope="col">{c.label}</th>)}<th scope="col">Gesamt</th></tr></thead>
        <tbody>{race.markets.map(market => <tr key={market.store}><th scope="row">{market.store}</th>{race.categories.map(c => { const r = market.results.find(x => x.key === c.key); return <td key={c.key}>{num(r?.actual ?? null)} / {num(r?.target ?? null)}<small>{pct(r?.achievement ?? null)}</small></td>; })}<td><b>{pct(market.overall)}</b></td></tr>)}</tbody></table></div>
    </details>}
    <div className="sales-race-actions">
      <button type="button" className="admin-primary" disabled={!remote || !race || preview.issues.length > 0 || busy || !!result || !!alreadyLive} onClick={() => void publish()}>{busy ? 'Wird veröffentlicht…' : alreadyLive ? 'Bereits veröffentlicht' : reshow ? 'Wieder anzeigen' : 'Veröffentlichen'}</button>
      {result && <span className="admin-validation-ok" role="status">{result}</span>}
    </div>
    {error && <p className="admin-validation-pending" role="alert">{error}</p>}
  </section>;
}

/** Published races of the admin's divisions; hiding removes the block for every SEC until the same file is published again. */
export function SalesRaceList({ remote, reload = 0 }: { remote: AdminRemote; reload?: number }) {
  const request = remote.request;
  const [state, setState] = useState<{ version: number; races: SalesRaceListEntry[] }>({ version: -1, races: [] }), [confirm, setConfirm] = useState(''), [error, setError] = useState(''), [hidden, setHidden] = useState(0);
  const version = reload * 1000 + hidden;
  useEffect(() => {
    const controller = new AbortController();
    // A missing table or a failed read simply hides the list; imports keep working.
    void request<{ races: SalesRaceListEntry[] }>('/admin/sales-races', undefined, { method: 'GET', signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setState({ version, races: data.races }); })
      .catch(() => { if (!controller.signal.aborted) setState({ version, races: [] }); });
    return () => controller.abort();
  }, [request, version]);
  async function hide(race: SalesRaceListEntry) {
    setError('');
    try { await request('/admin/sales-races/hide', { department: race.department, raceKey: race.raceKey }); setConfirm(''); setHidden(n => n + 1); }
    catch (e) { setError(e instanceof Error ? e.message : 'Ausblenden fehlgeschlagen.'); }
  }
  const races = state.races;
  if (!races?.length) return null;
  return <section className="admin-card sales-race-list" aria-labelledby="sales-race-list-title">
    <div className="admin-section-head"><div><span className="admin-step">SALES RACES</span><h2 id="sales-race-list-title">Veröffentlicht</h2></div><Trophy size={22} /></div>
    <ul>{races.map(race => <li key={race.id}>
      <div><strong>{race.name.toUpperCase().startsWith(race.department) ? race.name : `${race.department} · ${race.name}`}</strong><span className="admin-muted">{shortDate(race.startsOn)}–{longDate(race.endsOn)} · Stand {longDate(race.asOf)}</span></div>
      <span className="sales-race-chip" data-state={race.status === 'hidden' ? 'hidden' : race.visible ? 'visible' : 'ended'}>{race.status === 'hidden' ? 'Ausgeblendet' : race.visible ? 'Sichtbar' : 'Beendet'}</span>
      {race.status === 'published' && race.visible && (confirm === race.id
        ? <span className="sales-race-confirm"><button type="button" className="admin-quiet-button" onClick={() => setConfirm('')}>Abbrechen</button><button type="button" className="admin-primary" onClick={() => void hide(race)}>Wirklich ausblenden</button></span>
        : <button type="button" className="admin-quiet-button" onClick={() => setConfirm(race.id)}>Ausblenden</button>)}
    </li>)}</ul>
    {error && <p className="admin-validation-pending" role="alert">{error}</p>}
  </section>;
}
