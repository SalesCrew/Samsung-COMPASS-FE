'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { secRequest, SECAPIError } from '../lib/secApi';
import { readRecoveryLink, recoveryClient, newPasswordProblem, RECOVERY_LINK_INVALID, RECOVERY_LINK_MISSING, type RecoveryLink } from '../lib/passwordRecovery';
import { SECMFA } from './SECMFA';
import './secApplication.css';

type Phase = 'loading' | 'form' | 'mfa' | 'done' | 'invalid';

/** Second half of "Passwort vergessen": the page the e-mailed link opens. */
export function PasswordRecovery() {
  const client = useMemo(() => recoveryClient(), []);
  const link = useRef<RecoveryLink>({ kind: 'missing' });
  const verified = useRef(false);
  const [phase, setPhase] = useState<Phase>('loading');
  const [invalid, setInvalid] = useState(RECOVERY_LINK_INVALID);
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const found = readRecoveryLink(window.location.search, window.location.hash);
    link.current = found;
    // Keep the one-time token out of the address bar, history and any later referrer.
    if (window.location.search || window.location.hash) window.history.replaceState(null, '', window.location.pathname);
    async function start() {
      if (found.kind === 'token') return setPhase('form');
      if (found.kind === 'session') {
        const result = await client.auth.setSession({ access_token: found.accessToken, refresh_token: found.refreshToken });
        if (!active) return;
        if (result.error || !result.data.session) { setPhase('invalid'); return; }
        verified.current = true; setPhase('form'); return;
      }
      setInvalid(found.kind === 'missing' ? RECOVERY_LINK_MISSING : RECOVERY_LINK_INVALID);
      setPhase('invalid');
    }
    void start();
    return () => { active = false; };
  }, [client]);

  async function save() {
    setBusy(true); setError('');
    try {
      const { data } = await client.auth.getSession();
      if (!data.session) { setPhase('invalid'); return; }
      await secRequest('/auth/recovery-password', { method: 'POST', headers: { Authorization: 'Bearer ' + data.session.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ newPassword: next }) });
      await client.auth.signOut({ scope: 'local' }).catch(() => undefined);
      setNext(''); setConfirm(''); setPhase('done');
    } catch (e) {
      if (e instanceof SECAPIError && e.code === 'MFA_REQUIRED') { setPhase('mfa'); return; }
      if (e instanceof SECAPIError && (e.code === 'RECOVERY_EXPIRED' || e.code === 'AUTH_REQUIRED')) { setInvalid(RECOVERY_LINK_INVALID); setPhase('invalid'); return; }
      setPhase('form'); setError(e instanceof Error ? e.message : 'Passwort konnte nicht gespeichert werden.');
    } finally { setBusy(false); }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const problem = newPasswordProblem(next, confirm);
    if (problem) { setError(problem); return; }
    if (!verified.current && link.current.kind === 'token') {
      setBusy(true); setError('');
      const result = await client.auth.verifyOtp({ type: 'recovery', token_hash: link.current.tokenHash });
      setBusy(false);
      if (result.error || !result.data.session) { setInvalid(RECOVERY_LINK_INVALID); setPhase('invalid'); return; }
      verified.current = true;
    }
    await save();
  }

  if (phase === 'loading') return <div className="sec-access-shell"><p role="status">Link wird geprüft…</p></div>;
  if (phase === 'mfa') return <SECMFA required client={client} onDone={() => void save()} onCancel={() => { void client.auth.signOut({ scope: 'local' }); setInvalid('Das Zurücksetzen wurde abgebrochen. Du kannst jederzeit einen neuen Link anfordern.'); setPhase('invalid'); }} />;
  if (phase === 'done') return <main className="sec-access-shell"><div className="sec-access-card"><span className="sec-access-brand">SAMSUNG · SEC</span><h1>Passwort gespeichert</h1><p className="sec-access-success" role="status">Dein neues Passwort ist aktiv. Aus Sicherheitsgründen wurdest du auf allen Geräten abgemeldet.</p><Link className="sec-access-button" href="/">Zur Anmeldung</Link></div></main>;
  if (phase === 'invalid') return <main className="sec-access-shell"><div className="sec-access-card"><span className="sec-access-brand">SAMSUNG · SEC</span><h1>Link nicht mehr gültig</h1><p role="alert">{invalid}</p><Link className="sec-access-button" href="/?passwort-vergessen">Neuen Link anfordern</Link></div></main>;
  return <main className="sec-access-shell"><form className="sec-access-card" onSubmit={submit}><KeyRound size={24} aria-hidden="true" /><h1>Neues Passwort festlegen</h1><p>Wähle ein Passwort mit mindestens 12 Zeichen. Danach meldest du dich damit neu an.</p><label>Neues Passwort<input type="password" value={next} onChange={e => setNext(e.target.value)} required minLength={12} maxLength={128} autoComplete="new-password" /></label><label>Neues Passwort wiederholen<input type="password" value={confirm} onChange={e => setConfirm(e.target.value)} required minLength={12} maxLength={128} autoComplete="new-password" /></label>{error && <p className="sec-access-error" role="alert">{error}</p>}<button className="sec-access-primary" disabled={busy}>{busy ? 'Speichern…' : 'Passwort speichern'}</button></form></main>;
}
