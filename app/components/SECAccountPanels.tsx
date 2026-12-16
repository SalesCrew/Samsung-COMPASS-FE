'use client';
import { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import type { AdminRemote } from './AdminWorkbench';
import { AdminSelect } from './AdminSelect';
import { SEC_GROUPS, DA_SETTINGS, type SECGroup, type DASetting } from '../lib/groups';
import type { SECAccount, AdminData } from '../lib/secApi';

const ROLES: { value: SECAccount['role']; label: string; description: string }[] = [
 { value: 'sec', label: 'SEC', description: 'Sieht nur die eigenen Daten.' },
 { value: 'supervisor', label: 'Supervisor', description: 'Sieht alle Divisionen, ändert nichts.' },
 { value: 'department_admin', label: 'Abteilungsadmin', description: 'Verwaltet die freigegebenen Abteilungen.' },
 { value: 'app_admin', label: 'App-Admin', description: 'Voller Zugriff auf alles.' },
];
const roleLabel = (role: SECAccount['role']) => ROLES.find(r => r.value === role)?.label ?? role;

export function AdminAccounts({request,refresh,accounts,data,profile}:{request:AdminRemote['request'];refresh:()=>Promise<void>;accounts:SECAccount[];data:AdminData;profile:SECAccount}){
 const[editing,setEditing]=useState<SECAccount|null>(null);const[email,setEmail]=useState('');const[name,setName]=useState('');const[role,setRole]=useState<SECAccount['role']>('sec');const[departments,setDepartments]=useState<SECGroup['id'][]>([profile.department_ids[0]??'HE']);const[person,setPerson]=useState('');const[setting,setSetting]=useState<DASetting>('full');const[active,setActive]=useState(true);const[error,setError]=useState('');const[password,setPassword]=useState('');const[busy,setBusy]=useState(false);
 const[saved,setSaved]=useState(false);const[copied,setCopied]=useState(false);
 const[query,setQuery]=useState('');const[roleFilter,setRoleFilter]=useState('all');
 const needle=query.trim().toLocaleLowerCase('de-AT');const filtering=Boolean(needle)||roleFilter!=='all';
 const visible=accounts.filter(a=>(roleFilter==='all'||a.role===roleFilter)&&(!needle||(a.display_name+' '+a.email).toLocaleLowerCase('de-AT').includes(needle)));
 const formRef=useRef<HTMLFormElement>(null);
 useEffect(()=>{if(!saved)return;const t=window.setTimeout(()=>setSaved(false),2500);return()=>window.clearTimeout(t);},[saved]);
 useEffect(()=>{if(!copied)return;const t=window.setTimeout(()=>setCopied(false),2000);return()=>window.clearTimeout(t);},[copied]);
 const allowed=SEC_GROUPS.filter(g=>profile.role==='app_admin'||profile.department_ids.includes(g.id));
 const roleOptions=ROLES.filter(r=>profile.role==='app_admin'||r.value==='sec');
 function edit(account:SECAccount|null){
  setEditing(account);setEmail(account?.email??'');setName(account?.display_name??'');setRole(account?.role??'sec');setDepartments(account?.department_ids.length?account.department_ids:[allowed[0].id]);setPerson(account?.person_id??'');setSetting(account?.setting??'full');setActive(account?.active??true);setPassword('');setError('');setSaved(false);setCopied(false);
  // When the form sits above the list (narrow screens), bring it back into view.
  const form=formRef.current;if(!form)return;const top=form.getBoundingClientRect().top;
  if(top<0||top>window.innerHeight-120)form.scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
 }
 const linkedPeople=data.people.filter(p=>data.assignments.some(a=>a.person_id===p.id&&departments.includes(a.department_id)));
 async function save(event:React.FormEvent){event.preventDefault();setBusy(true);setError('');setPassword('');setSaved(false);try{const body={email,display_name:name,role,department_ids:role==='supervisor'?[]:role==='sec'?departments.slice(0,1):departments,primary_department:role==='supervisor'?null:departments[0]??null,person_id:role==='sec'?person||null:null,setting:role==='supervisor'?'full':setting,active};const result=await request<{initialPassword?:string;account:SECAccount}>(editing?'/admin/accounts/'+editing.user_id:'/admin/accounts',body,editing?{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:undefined);setEditing(result.account);if(result.initialPassword)setPassword(result.initialPassword);else setSaved(true);await refresh();}catch(e){setError(e instanceof Error?e.message:'Speichern fehlgeschlagen.');}finally{setBusy(false);}}
 async function reset(){if(!editing)return;setBusy(true);setError('');setSaved(false);try{const result=await request<{initialPassword:string}>('/admin/accounts/'+editing.user_id+'/reset-password',{});setPassword(result.initialPassword);await refresh();}catch(e){setError(e instanceof Error?e.message:'Zurücksetzen fehlgeschlagen.');}finally{setBusy(false);}}
 const roleHint=ROLES.find(r=>r.value===role)?.description;
 const canSubmit=['app_admin','supervisor'].includes(role)||departments.length>0;
 const isSelf=editing?.user_id===profile.user_id;
 return <div className="admin-two-col sec-management">
  <section className="admin-panel sec-account-panel"><header className="panel-heading"><div><span>ZUGÄNGE</span><h2>{accounts.length} Konten</h2></div><button className="admin-subtle" onClick={()=>edit(null)}>Neues Konto</button></header>
   <div className="sec-account-tools"><label className="sec-account-search"><Search size={15} aria-hidden="true"/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Name oder E-Mail suchen" aria-label="Konten durchsuchen"/></label><AdminSelect compact ariaLabel="Nach Rolle filtern" value={roleFilter} onChange={setRoleFilter} options={[{value:'all',label:'Alle Rollen'},...ROLES.map(r=>({value:r.value,label:r.label}))]}/>{filtering&&<span className="sec-account-count" role="status">{visible.length} von {accounts.length}</span>}</div>
   <div className="sec-account-list">{visible.map(a=><button key={a.user_id} className={[editing?.user_id===a.user_id?'active':'',a.active?'':'is-inactive'].join(' ').trim()||undefined} onClick={()=>edit(a)}><span className="sec-account-who"><strong>{a.display_name||a.email}</strong><small>{a.email}</small></span><span className="sec-account-role">{roleLabel(a.role)}</span><span className="sec-account-depts">{a.department_ids.join(' · ')||'Alle'}</span><span className="sec-account-flags">{!a.active&&<i className="is-off">Deaktiviert</i>}{a.is_test&&<i>Test</i>}</span></button>)}{visible.length===0&&<p className="sec-account-empty">Keine Konten für diese Suche.</p>}</div></section>
  <form ref={formRef} className="admin-panel sec-account-form" onSubmit={save} aria-labelledby="sec-account-form-title">
   <header className="panel-heading"><div><span>KONTO</span><h2 id="sec-account-form-title">{editing?(editing.display_name||editing.email):'Neues Konto'}</h2>{editing&&<p>{editing.email}</p>}</div></header>
   {password&&<div className="sec-initial-password" role="status"><span>Startpasswort</span><code>{password}</code><div><button type="button" className="admin-subtle" onClick={()=>{void navigator.clipboard.writeText(password).then(()=>setCopied(true));}}>{copied?'Kopiert':'Kopieren'}</button><button type="button" className="admin-subtle" onClick={()=>setPassword('')}>Ausblenden</button></div><p>Persönlich übergeben. Beim ersten Login muss es geändert werden.</p></div>}
   <div className="sec-account-fields">
    <label>Name<input value={name} onChange={e=>setName(e.target.value)} maxLength={150} required autoComplete="off"/></label>
    {!editing&&<label>E-Mail<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="off"/></label>}
    <label>Rolle<AdminSelect ariaLabel="Kontorolle" describedBy="sec-account-role-hint" value={role} onChange={v=>{setRole(v as SECAccount['role']);if(v==='sec')setDepartments(departments.slice(0,1));}} options={roleOptions.map(r=>({value:r.value,label:r.label,description:r.description}))}/>{roleHint&&<small id="sec-account-role-hint" className="sec-field-hint">{roleHint}</small>}</label>
    {role!=='supervisor'&&<label>{role==='sec'?'Abteilung':'Primärer Bereich'}<AdminSelect ariaLabel={role==='sec'?'Abteilung':'Primärer Bereich'} value={departments[0]??''} onChange={v=>{setDepartments(role==='sec'?[v as SECGroup['id']]:[v as SECGroup['id'],...departments.filter(d=>d!==v)]);setPerson('');}} options={allowed.map(g=>({value:g.id,label:g.id+' · '+g.description}))}/></label>}
    {role==='department_admin'&&<fieldset className="sec-scope-chips"><legend>Freigegebene Abteilungen</legend><div>{allowed.map(g=><label key={g.id} title={g.description}><input type="checkbox" checked={departments.includes(g.id)} onChange={e=>setDepartments(e.target.checked?[...departments,g.id]:departments.filter(d=>d!==g.id))}/>{g.id}</label>)}</div></fieldset>}
    {role==='sec'&&<label>Verknüpfte SEC-ID<AdminSelect ariaLabel="Verknüpfte SEC-ID" searchable value={person} onChange={setPerson} options={[{value:'',label:'Noch nicht zugeordnet'},...linkedPeople.map(p=>({value:p.id,label:p.external_id+' · '+(p.name||'Ohne Namen')}))]}/></label>}
    {role==='sec'&&departments[0]==='DA'&&<label>DA-Setting<AdminSelect ariaLabel="DA-Setting" value={setting} onChange={v=>setSetting(v as DASetting)} options={DA_SETTINGS.map(s=>({value:s.value,label:s.label}))}/></label>}
    <label className="sec-access-row"><span><strong>Zugang aktiv</strong><small>{active?'Kann sich anmelden.':'Gesperrt, die Daten bleiben erhalten.'}</small></span><input type="checkbox" role="switch" checked={active} onChange={e=>setActive(e.target.checked)}/></label>
   </div>
   {error&&<p className="admin-error" role="alert">{error}</p>}
   <div className="sec-account-submit">
    <button className="admin-primary" disabled={busy||!canSubmit}>{busy?'Speichern…':saved?'Gespeichert':editing?'Änderungen speichern':'Konto erstellen'}</button>
    {editing?(!isSelf&&<button type="button" className="sec-text-button" disabled={busy} onClick={()=>void reset()}>Startpasswort zurücksetzen</button>):<p>Das Startpasswort erscheint danach einmal hier. Es geht keine E-Mail raus.</p>}
   </div>
  </form>
 </div>;
}
