'use client';
import { useCallback, useEffect, useState } from 'react';
import type { AdminRemote } from './AdminWorkbench';
import type { SECAccount, AdminData } from '../lib/secApi';
import { ShieldCheck } from 'lucide-react';
import { AdminSelect } from './AdminSelect';

type PrivacyRequest={id:string;user_id:string;kind:string;message:string;status:string;created_at:string;due_at:string;response:string|null;identity_checked_at:string|null};
const kinds=[{value:'access',label:'Auskunft'},{value:'correction',label:'Berichtigung'},{value:'erasure',label:'Löschung'},{value:'restriction',label:'Einschränkung'},{value:'objection',label:'Widerspruch'},{value:'portability',label:'Datenübertragbarkeit'}];
export function PersonalPrivacy({request}:{request:AdminRemote['request']}){
 const[kind,setKind]=useState('access');const[message,setMessage]=useState('');const[requests,setRequests]=useState<PrivacyRequest[]>([]);const[notice,setNotice]=useState('');const[busy,setBusy]=useState(false);
 const load=useCallback(async()=>{const result=await request<{requests:PrivacyRequest[]}>('/privacy/requests');setRequests(result.requests);},[request]);
 useEffect(()=>{void request<{requests:PrivacyRequest[]}>('/privacy/requests').then(r=>setRequests(r.requests)).catch(e=>setNotice(e.message));},[request]);
 async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);try{await request('/privacy/requests',{kind,message});setMessage('');setNotice('Anfrage eingegangen. Die Bearbeitungsfrist ist ein Monat.');await load();}catch(e){setNotice(e instanceof Error?e.message:'Anfrage fehlgeschlagen.');}finally{setBusy(false);}}
 async function exportOwn(){setBusy(true);try{const result=await request('/privacy/export');const url=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='meine-sec-daten.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){setNotice(e instanceof Error?e.message:'Export fehlgeschlagen.');}finally{setBusy(false);}}
 return <section className="sec-access-card sec-account-settings"><h2>Meine Daten</h2><p>Du kannst deine gespeicherten Daten herunterladen oder eine Datenschutzanfrage stellen. Für eine vollständige Auskunft kann die Administration weitere erforderliche Unterlagen bereitstellen.</p><button disabled={busy} onClick={()=>void exportOwn()}>Meine Daten herunterladen</button><form onSubmit={submit}><label>Anliegen<AdminSelect ariaLabel="Datenschutzanliegen" value={kind} onChange={setKind} options={kinds}/></label><label>Nachricht<textarea value={message} onChange={e=>setMessage(e.target.value)} maxLength={4000} required/></label><button className="sec-access-primary" disabled={busy}>Anfrage senden</button></form>{notice&&<p role="status">{notice}</p>}<div>{requests.map(r=><article key={r.id}><strong>{kinds.find(k=>k.value===r.kind)?.label} · {r.status}</strong><p>Frist: {new Date(r.due_at).toLocaleDateString('de-AT')}</p>{r.response&&<p>{r.response}</p>}</article>)}</div></section>;
}
type Security={settings:{require_admin_mfa:boolean};retention:{category:string;months:number;approved:boolean;legal_basis:string|null}[];holds:{id:string;reason:string;released_at:string|null}[]};
type AuditEvent={id:string;action:string;created_at:string;department_id:string|null};
const STATUS:Record<string,string>={open:'Offen',in_review:'In Bearbeitung',fulfilled:'Erledigt',declined:'Abgelehnt'};
const RETENTION:Record<string,string>={operational_reporting:'Laufende Auswertungen',payout_evidence:'Prämiennachweise',security_audit:'Sicherheitsprotokoll',technical_details:'Technische Details'};
const ACTIONS:Record<string,string>={
 'account.created':'Konto angelegt','account.updated':'Konto geändert','account.password_reset':'Startpasswort zurückgesetzt','account.password_recovered':'Passwort per E-Mail neu gesetzt',
 'import.staged':'Import als Entwurf gespeichert','import.published':'Import veröffentlicht','import.rejected':'Import verworfen','sales_race.published':'Sales Race veröffentlicht',
 'configuration.saved':'KPI-Version gespeichert','roster.imported':'Personenliste hochgeladen','identity.roster_provisioned':'Konten aus Personenliste angelegt','identity.aliases_updated':'Namenszuordnung geändert',
 'notice.acknowledged':'Hinweis bestätigt','security.updated':'Sicherheitseinstellung geändert','retention.approved':'Aufbewahrungsfrist freigegeben','legal_hold.updated':'Löschsperre geändert',
 'assignment.archived':'Zuordnung archiviert','assignment.restored':'Zuordnung wiederhergestellt','source-comments.backfilled':'Kommentare nachgetragen',
 'history.participation_start_confirmed':'Startdatum bestätigt','history.scope_confirmed':'Verlaufsumfang bestätigt','history.points_imported':'Punkte übernommen','history.division_confirmed':'Division bestätigt',
 'history.absence_confirmed':'Abwesenheit bestätigt','history.market_periods_confirmed':'Marktzeiträume bestätigt','history.dashboard_lineage_confirmed':'Dashboard-Verlauf bestätigt',
};
const retentionLabel=(category:string)=>RETENTION[category]??category;
const dateLabel=(iso:string)=>new Date(iso).toLocaleDateString('de-AT',{day:'2-digit',month:'2-digit',year:'numeric'});
function deadline(r:PrivacyRequest){
 const label='Frist '+dateLabel(r.due_at);
 if(r.status==='fulfilled'||r.status==='declined')return{label,tone:''};
 const days=Math.ceil((new Date(r.due_at).getTime()-Date.now())/86400000);
 return days<0?{label:label+' · '+(-days)+(days===-1?' Tag':' Tage')+' überfällig',tone:'is-late'}:days===0?{label:label+' · heute fällig',tone:'is-soon'}:{label:label+' · noch '+days+(days===1?' Tag':' Tage'),tone:days<=7?'is-soon':''};
}
export function AdminPrivacy({request,profile,data}:{request:AdminRemote['request'];profile:SECAccount;data:AdminData}){
 const[requests,setRequests]=useState<PrivacyRequest[]>([]);const[security,setSecurity]=useState<Security|null>(null);const[events,setEvents]=useState<AuditEvent[]>([]);const[error,setError]=useState('');const[response,setResponse]=useState<Record<string,string>>({});const[verified,setVerified]=useState<Record<string,boolean>>({});const[busy,setBusy]=useState(false);const[category,setCategory]=useState('operational_reporting');const[months,setMonths]=useState(36);const[basis,setBasis]=useState('');const[holdPerson,setHoldPerson]=useState('');const[reason,setReason]=useState('');
 const load=useCallback(async()=>{const [r,a]=await Promise.all([request<{requests:PrivacyRequest[]}>('/privacy/requests'),request<{events:AuditEvent[]}>('/admin/audit')]);setRequests(r.requests);setEvents(a.events);if(profile.role==='app_admin')setSecurity(await request<Security>('/admin/security'));},[request,profile.role]);
 useEffect(()=>{let active=true;Promise.all([request<{requests:PrivacyRequest[]}>('/privacy/requests'),request<{events:AuditEvent[]}>('/admin/audit'),profile.role==='app_admin'?request<Security>('/admin/security'):Promise.resolve(null)]).then(([r,a,s])=>{if(active){setRequests(r.requests);setEvents(a.events);setSecurity(s);}}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[request,profile.role]);
 async function run(fn:()=>Promise<unknown>){setBusy(true);setError('');try{await fn();await load();}catch(e){setError(e instanceof Error?e.message:'Änderung fehlgeschlagen.');}finally{setBusy(false);}}
 const openCount=requests.filter(r=>r.status==='open'||r.status==='in_review').length;
 const latest=[...events].sort((a,b)=>b.created_at.localeCompare(a.created_at)).slice(0,25);
 const activeHolds=security?.holds.filter(h=>!h.released_at)??[];
 const personLabel=(id:string)=>data.people.find(p=>p.id===id)?.external_id??id;
 return <div className={'sec-privacy-admin'+(security?'':' no-security')}>
  {error&&<p className="admin-error sec-privacy-error" role="alert">{error}</p>}
  <section className="admin-panel sec-privacy-requests"><header className="panel-heading"><div><span>BETROFFENENRECHTE</span><h2>Datenschutzanfragen</h2><p>Eine Statusänderung löscht keine Daten.</p></div>{requests.length>0&&<span className={'sec-pill'+(openCount?' is-open':'')}>{openCount?openCount+' offen':'Alles erledigt'}</span>}</header>
   {requests.length?<div className="sec-request-list">{requests.map(r=>{const due=deadline(r);const checked=verified[r.id]??Boolean(r.identity_checked_at);const send=(status:string)=>void run(()=>request('/privacy/requests/'+r.id,undefined,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({status,response:response[r.id]??r.response??'',identityChecked:checked})}));
    return <article className="sec-request" key={r.id}>
     <header><div><strong>{kinds.find(k=>k.value===r.kind)?.label??r.kind}</strong><span className={'sec-pill is-'+r.status}>{STATUS[r.status]??r.status}</span></div><small className={due.tone}>{due.label}</small></header>
     <p className="sec-request-message">{r.message}</p>
     <label className="sec-request-answer">Antwort<textarea value={response[r.id]??r.response??''} onChange={e=>setResponse({...response,[r.id]:e.target.value})} maxLength={10000} placeholder="Was wurde gemacht oder warum abgelehnt?"/></label>
     <footer><label className="sec-check"><input type="checkbox" checked={checked} onChange={e=>setVerified({...verified,[r.id]:e.target.checked})}/>Identität geprüft</label>
      <div className="sec-request-actions"><button type="button" className="admin-subtle" disabled={busy} onClick={()=>send('in_review')}>In Bearbeitung</button><button type="button" className="admin-subtle sec-danger" disabled={busy} onClick={()=>send('declined')}>Begründet ablehnen</button><button type="button" className="admin-primary" disabled={busy||!checked} title={checked?undefined:'Erst die Identität prüfen'} onClick={()=>send('fulfilled')}>Abschließen</button></div></footer>
    </article>;})}</div>:<div className="sec-empty"><ShieldCheck size={22} aria-hidden="true"/><strong>Keine Anfragen</strong><p>Anfragen von SEC erscheinen hier mit ihrer Frist.</p></div>}
  </section>
  {security&&<section className="admin-panel sec-privacy-security"><header className="panel-heading"><div><span>ZUGRIFF & AUFBEWAHRUNG</span><h2>Sicherheit</h2></div></header>
   <div className="sec-setting-row"><div><strong>MFA für Administratoren</strong><small>{security.settings.require_admin_mfa?'Admins bestätigen jede Anmeldung mit einem Authenticator-Code.':'Freiwillig. Vor dem Einschalten unter „Mein Konto“ einen Authenticator einrichten.'}</small></div><span className={'sec-pill'+(security.settings.require_admin_mfa?' is-fulfilled':'')}>{security.settings.require_admin_mfa?'Pflicht':'Freiwillig'}</span><button type="button" className="admin-subtle" disabled={busy} onClick={()=>void run(()=>request('/admin/security',{requireAdminMfa:!security.settings.require_admin_mfa}))}>{security.settings.require_admin_mfa?'Pflicht aufheben':'Verpflichtend machen'}</button></div>
   <div className="sec-subsection"><h3>Aufbewahrungsfristen</h3><p className="admin-muted">Vorschläge gelten erst nach dokumentierter Freigabe. Es läuft keine automatische Löschung; vor jeder Löschung Rechtsansprüche und Sperren prüfen.</p>
    <ul className="sec-retention-list">{security.retention.map(r=><li key={r.category}><span>{retentionLabel(r.category)}</span><span>{r.months} Monate</span><span className={'sec-pill'+(r.approved?' is-fulfilled':'')}>{r.approved?'Freigegeben':'Vorschlag'}</span></li>)}</ul>
    <div className="sec-inline-form"><label>Kategorie<AdminSelect ariaLabel="Aufbewahrungskategorie" value={category} onChange={v=>{setCategory(v);setMonths(security.retention.find(r=>r.category===v)?.months??36);}} options={security.retention.map(r=>({value:r.category,label:retentionLabel(r.category),description:r.approved?'Freigegeben':'Vorschlag'}))}/></label><label>Monate<input type="number" min={1} max={120} value={months} onChange={e=>setMonths(Number(e.target.value))}/></label><label className="is-wide">Dokumentierte Grundlage<textarea value={basis} onChange={e=>setBasis(e.target.value)} maxLength={2000} placeholder="Mindestens 10 Zeichen, z. B. Rechtsgrundlage und Zweck"/></label><button type="button" className="admin-subtle" disabled={busy||basis.trim().length<10} onClick={()=>void run(()=>request('/admin/retention',{category,months,basis}))}>Frist freigeben</button></div>
   </div>
   <div className="sec-subsection"><h3>Löschsperren</h3>
    {activeHolds.length?<ul className="sec-hold-list">{activeHolds.map(h=><li key={h.id}><span>{h.reason}</span><button type="button" className="admin-text-link" disabled={busy} onClick={()=>void run(()=>request('/admin/holds',{releaseId:h.id}))}>Sperre aufheben</button></li>)}</ul>:<p className="admin-muted">Keine aktiven Löschsperren.</p>}
    <div className="sec-inline-form"><label>SEC-ID<AdminSelect ariaLabel="Löschsperre SEC-ID" searchable value={holdPerson} onChange={setHoldPerson} options={[{value:'',label:'Person wählen'},...data.people.map(p=>({value:p.id,label:personLabel(p.id)}))]}/></label><label className="is-wide">Grund<textarea value={reason} onChange={e=>setReason(e.target.value)} maxLength={1000} placeholder="Mindestens 10 Zeichen"/></label><button type="button" className="admin-subtle" disabled={busy||!holdPerson||reason.trim().length<10} onClick={()=>void run(()=>request('/admin/holds',{personId:holdPerson,reason}))}>Löschsperre setzen</button></div>
   </div>
  </section>}
  <section className="admin-panel sec-privacy-audit"><header className="panel-heading"><div><span>AUDIT</span><h2>Letzte Änderungen</h2><p>Die {latest.length} neuesten Einträge.</p></div></header>
   {latest.length?<ol className="sec-audit-list">{latest.map(e=><li key={e.id}><time dateTime={e.created_at}>{new Date(e.created_at).toLocaleDateString('de-AT',{day:'2-digit',month:'2-digit'})}<small>{new Date(e.created_at).toLocaleTimeString('de-AT',{hour:'2-digit',minute:'2-digit'})}</small></time><span>{ACTIONS[e.action]??e.action}</span><span className="sec-audit-area">{e.department_id??'App'}</span></li>)}</ol>:<p className="admin-muted">Noch keine Einträge.</p>}
  </section>
 </div>;
}
