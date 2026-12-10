'use client';
import { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import type { AdminRemote } from './AdminWorkbench';
import { longDate, percent, shortDate, weightLabel, type SalesRaceListEntry, type SalesRacePreview } from '../lib/salesRace';
import './salesRaceAdmin.css';

const pct = (fraction: number | null) => { const value = percent(fraction); return value === null ? '–' : value.toLocaleString('de-AT', { maximumFractionDigits: 1 }) + ' %'; };
const num = (value: number | null) => value === null ? '–' : value.toLocaleString('de-AT', { maximumFractionDigits: 1 });
const stamp = (iso: string) => new Intl.DateTimeFormat('de-AT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Vienna' }).format(new Date(iso));

/** A "Type: Sales Race" workbook: checked on the server, shown here, published separately from weekly stands. */
export function SalesRaceImport({ remote, previewId, filename, preview, onPublished }: { remote?: AdminRemote; previewId: string; filename: string; preview: SalesRacePreview; onPublished?: () => void }) {
  const [busy, setBusy] = useState(false), [result, setResult] = useState(''), [error, setError] = useState('');
  const race = preview.race, coverage = preview.coverage, previous = preview.previous;
  const alreadyLive = previous?.sameFile && previous.status === 'published';
  const olderThanLive = !!race && !!previous && previous.status === 'published' && !previous.sameFile && previous.asOf > race.asOf;
  async function publish() {
    if (!remote || !race) return;
    setBusy(true); setError(''); setResult('');
    try {
      const done = await remote.request<{ salesRace: { asOf: string; markets: number } }>('/sales-races/' + previewId + '/publish', {});
      setResult(`Veröffentlicht · Datenstand ${longDate(done.salesRace.asOf)} · ${coverage?.matched ?? 0} SEC-Märkte sehen den Block.`);
      onPublished?.();
    } catch (e) { setError(e instanceof Error ? e.message : 'Veröffentlichung fehlgeschlagen.'); }
    finally { setBusy(false); }
  }
  return <section className="admin-card sales-race-import" aria-labelledby="sales-race-import-title" data-testid="sales-race-import">
    <div className="admin-section-head"><div><span className="admin-step">SALES RACE · {race?.department ?? 'Datei'}</span><h2 id="sales-race-import-title">{race?.name ?? 'Sales-Race-Datei'}</h2></div><Trophy size={22} /></div>
    <p className="admin-muted">{filename} · erkannt über „Type: Sales Race“. Die Datei wird separat veröffentlicht und erscheint bei den SEC als eigener Block unter „Monatliche Ziele“. Wochenstände bleiben unverändert.</p>
    {race && <dl className="sales-race-facts">
      <div><dt>Aktionszeitraum</dt><dd>{shortDate(race.startsOn)} – {longDate(race.endsOn)}</dd></div>
      <div><dt>Datenstand (EDI)</dt><dd>{race.dataFrom ? shortDate(race.dataFrom) + ' – ' : ''}{longDate(race.asOf)}</dd></div>
      <div><dt>Samsung-Update</dt><dd>{race.sourceUpdatedAt ? longDate(race.sourceUpdatedAt) + ', ' + race.sourceUpdatedAt.slice(11, 16) : '–'}</dd></div>
      <div><dt>Zeitfortschritt</dt><dd>{pct(race.progress)}</dd></div>
      <div><dt>Kategorien</dt><dd>{race.categories.map(c => c.label + (weightLabel(c.weight) ? ' ' + weightLabel(c.weight) : '')).join(' · ')}</dd></div>
      <div><dt>Märkte in der Datei</dt><dd>{race.markets.length}</dd></div>
    </dl>}
    {preview.issues.length > 0 && <div className="sales-race-issues" role="alert"><strong>{preview.issues.length === 1 ? '1 Problem' : preview.issues.length + ' Probleme'} · Veröffentlichung gesperrt</strong><ul>{preview.issues.slice(0, 12).map((issue, i) => <li key={i}>{issue.row ? `Zeile ${issue.row}${issue.column ? ', Spalte ' + issue.column : ''}: ` : ''}{issue.message}</li>)}</ul></div>}
    {coverage && <div className="sales-race-coverage">
      <p className={coverage.unmatched.length ? 'admin-validation-pending' : 'admin-validation-ok'}>{coverage.matched} SEC-Märkte gefunden{coverage.unmatched.length ? ` · ${coverage.unmatched.length} SEC-Märkte ohne Race-Zeile` : ' · alle SEC-Märkte zugeordnet'}</p>
      {coverage.unmatched.length > 0 && <details><summary>SEC-Märkte ohne Race-Zeile ansehen</summary><p className="admin-muted">Diese Märkte sehen keinen Sales-Race-Block. Meist ist der Markt nicht Teil des Race oder anders benannt.</p><ul>{coverage.unmatched.map(m => <li key={m}>{m}</li>)}</ul></details>}
    </div>}
    {previous && <p className="admin-muted sales-race-previous">{alreadyLive ? 'Diese Datei ist bereits veröffentlicht. Erneutes Veröffentlichen ändert nichts.' : previous.sameFile ? 'Diese Datei war ausgeblendet. Veröffentlichen zeigt sie wieder an.' : `Aktuell ${previous.status === 'published' ? 'sichtbar' : 'ausgeblendet'}: Datenstand ${longDate(previous.asOf)}, veröffentlicht ${stamp(previous.publishedAt)}.`}{olderThanLive ? ' Diese Datei ist älter als der aktuelle Stand und wird nicht angezeigt.' : ''}</p>}
    {race && <details className="sales-race-table"><summary>Alle {race.markets.length} Märkte ansehen</summary>
      <div className="sales-race-table-scroll"><table><thead><tr><th scope="col">Markt</th>{race.categories.map(c => <th key={c.key} scope="col">{c.label}<small>Ist / Ziel</small></th>)}<th scope="col">Gesamt</th></tr></thead>
        <tbody>{race.markets.map(market => <tr key={market.store}><th scope="row">{market.store}</th>{race.categories.map(c => { const r = market.results.find(x => x.key === c.key); return <td key={c.key}>{num(r?.actual ?? null)} / {num(r?.target ?? null)}<small>{pct(r?.achievement ?? null)}</small></td>; })}<td><b>{pct(market.overall)}</b></td></tr>)}</tbody></table></div>
    </details>}
    <div className="sales-race-actions">
      <button type="button" className="admin-primary" disabled={!remote || !race || preview.issues.length > 0 || busy || !!result} onClick={() => void publish()}>{busy ? 'Wird veröffentlicht…' : alreadyLive ? 'Bereits veröffentlicht' : 'Sales Race veröffentlichen'}</button>
      {!remote && <span className="admin-muted">Lokale Vorschau · keine Veröffentlichung</span>}
    </div>
    {result && <p className="admin-validation-ok" role="status">{result}</p>}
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
    <div className="admin-section-head"><div><span className="admin-step">SALES RACES</span><h2 id="sales-race-list-title">Veröffentlichte Sales Races</h2></div><Trophy size={22} /></div>
    <ul>{races.map(race => <li key={race.id}>
      <div><strong>{race.department} · {race.name}</strong><span className="admin-muted">{shortDate(race.startsOn)} – {longDate(race.endsOn)} · Datenstand {longDate(race.asOf)} · {race.markets} Märkte</span></div>
      <span className="sales-race-chip" data-state={race.status === 'hidden' ? 'hidden' : race.visible ? 'visible' : 'ended'}>{race.status === 'hidden' ? 'Ausgeblendet' : race.visible ? 'Für SEC sichtbar' : 'Nicht mehr sichtbar'}</span>
      {race.status === 'published' && race.visible && (confirm === race.id
        ? <span className="sales-race-confirm"><button type="button" className="admin-quiet-button" onClick={() => setConfirm('')}>Abbrechen</button><button type="button" className="admin-primary" onClick={() => void hide(race)}>Wirklich ausblenden</button></span>
        : <button type="button" className="admin-quiet-button" onClick={() => setConfirm(race.id)}>Ausblenden</button>)}
    </li>)}</ul>
    <p className="admin-muted">Sichtbar bis 14 Tage nach Aktionsende. Zum erneuten Anzeigen dieselbe Datei wieder hochladen und veröffentlichen.</p>
    {error && <p className="admin-validation-pending" role="alert">{error}</p>}
  </section>;
}
