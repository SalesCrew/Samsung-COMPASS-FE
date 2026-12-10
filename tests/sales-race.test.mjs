import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {countedCategories,raceStatus,salesRaceFixtures,percent} from '../app/lib/salesRace.ts';
import {closingFixtures} from '../app/lib/monthlyClosing.ts';
import {SEC_GROUPS} from '../app/lib/groups.ts';
import {DEFAULT_FILTERS} from '../app/lib/dashboard.ts';
import {loadComponent} from './render-component.mjs';
const {SalesRaceTracker}=await import(await loadComponent(new URL('../app/components/SalesRaceTracker.tsx',import.meta.url)));
const {SalesRaceImport}=await import(await loadComponent(new URL('../app/components/SalesRaceImport.tsx',import.meta.url)));
const {MonthlyDashboard}=await import(await loadComponent(new URL('../app/components/MonthlyDashboard.tsx',import.meta.url)));

// Synthetic race shaped like the backend response: race frame plus the own market only.
const race=(patch={})=>({id:'r1',department:'IM',name:'Synthetic IM Promo',startsOn:'2026-12-01',endsOn:'2027-01-03',dataFrom:'2026-12-01',asOf:'2026-12-07',sourceUpdatedAt:'2026-12-08T13:10:02',publishedAt:'2026-12-09T08:30:00Z',progress:.19,
 categories:[{key:'hhp',label:'HHP',unit:'Stk.',weight:.7},{key:'tablet',label:'Tablet',unit:'Stk.',weight:.15},{key:'wear-tws',label:'Wear & TWS',unit:'Stk.',weight:.15},{key:'accessory',label:'Accessory',unit:'Stk.',weight:0}],
 market:{store:'Synthetic Market',index:3,results:[{key:'hhp',target:120,sellout:30,actual:30,achievement:.25},{key:'tablet',target:20,sellout:5,actual:5,achievement:.25},{key:'wear-tws',target:10,sellout:12,actual:12,achievement:1.2},{key:'accessory',target:0,sellout:0,actual:0,achievement:0}],overall:.3925,cutoff:.3925},...patch});

test('the race block shows period, stand, weighted overall and every counted category of the own market',()=>{
 const html=renderToStaticMarkup(createElement(SalesRaceTracker,{groupId:'IM',races:[race()],calendarDay:'2026-12-10',realData:true}));
 assert.match(html,/<h2 id="IM-sales-race-r1-title">Sales Race<\/h2>/);
 assert.match(html,/Synthetic IM Promo/);
 assert.match(html,/Aktionszeitraum <time dateTime="2026-12-01">01.12.<\/time> – <time dateTime="2027-01-03">03.01.2027<\/time>/);
 assert.match(html,/Noch 24 Tage/);
 assert.match(html,/Datenstand<\/dt><dd><time dateTime="2026-12-07">07.12.2026/);
 assert.match(html,/39,3%/);
 assert.match(html,/gewichtet · HHP 70 % · Tablet 15 % · Wear &amp; TWS 15 %/);
 assert.match(html,/data-race-category="wear-tws".*120%/);
 assert.match(html,/data-threshold-reached="true">120%/);
 // Accessory has neither weight nor target: it does not count and is not shown.
 assert.doesNotMatch(html,/Accessory/);
 assert.match(html,/id="IM-section-sales-race"/);
 assert.match(html,/Stand laut Samsung Sales-Race-Tracker/);
 assert.doesNotMatch(html,/Synthetic Market/);
});

test('without an imported race nothing is rendered',()=>{
 assert.equal(renderToStaticMarkup(createElement(SalesRaceTracker,{groupId:'HE',races:[],calendarDay:'2026-12-10'})),'');
});

test('weighted TTL differs from sold units and the 100 % cut-off is explained',()=>{
 const he=race({department:'HE',categories:[{key:'tv',label:'TV',unit:'Stk.',weight:.85},{key:'av',label:'AV',unit:'Stk.',weight:.15}],
  market:{store:'X',index:1,results:[{key:'tv',target:20,sellout:25,actual:30,achievement:1.5},{key:'av',target:4,sellout:4,actual:4,achievement:1}],overall:1.425,cutoff:1}});
 const html=renderToStaticMarkup(createElement(SalesRaceTracker,{groupId:'HE',races:[he],calendarDay:'2027-01-05',realData:true}));
 assert.match(html,/Ist <b>30 Stk\.<\/b> · verkauft 25/);
 assert.match(html,/Ist = gewerteter Sell-out laut Samsung/);
 assert.match(html,/Gewertet werden höchstens 100 %/);
 assert.match(html,/Beendet · Endstand/);
 assert.match(html,/data-race-state="finished"/);
});

test('status, rounding and counted categories',()=>{
 assert.deepEqual(raceStatus({startsOn:'2026-12-01',endsOn:'2026-12-31'},'2026-12-31'),{state:'running',label:'Letzter Tag'});
 assert.deepEqual(raceStatus({startsOn:'2026-12-01',endsOn:'2026-12-31'},'2026-12-30'),{state:'running',label:'Noch 1 Tag'});
 assert.equal(percent(.22581),22.6);assert.equal(percent(null),null);
 assert.deepEqual(countedCategories(race()).map(c=>c.key),['hhp','tablet','wear-tws']);
});

test('demo races exist only for HE, IM and Lighthouse',()=>{
 assert.deepEqual(salesRaceFixtures('HE','2026-10-12').map(r=>r.department),['HE']);
 assert.deepEqual(salesRaceFixtures('IM','2026-10-12').map(r=>r.department),['IM']);
 assert.deepEqual(salesRaceFixtures('LH','2026-10-12').map(r=>r.department),['HE','IM']);
 assert.deepEqual(salesRaceFixtures('DA','2026-10-12'),[]);assert.deepEqual(salesRaceFixtures('ST','2026-10-12'),[]);
 for(const r of salesRaceFixtures('LH','2026-10-12')){assert.ok(r.asOf>=r.startsOn&&r.asOf<=r.endsOn);assert.ok(r.publishedAt.slice(0,10)>=r.asOf);}
});

test('the dashboard places the race directly below the monthly targets',()=>{
 const group=SEC_GROUPS.find(g=>g.id==='IM'),report=closingFixtures('IM').at(-1);
 const props={group,report,reports:[report],filters:{...DEFAULT_FILTERS,kpi:'all'},calendarDay:'2026-12-10',targetSnapshots:[],unread:false,latestUnread:null,onDetails(){},onLatest(){},onOpenRules(){},rulesOpen:false,onTargetsView(){},realData:true};
 const html=renderToStaticMarkup(createElement(MonthlyDashboard,{...props,salesRaces:[race()]}));
 const targets=html.indexOf('current-targets'),sales=html.indexOf('data-sales-race="IM"'),history=html.indexOf('configured-history');
 assert.ok(targets>0&&sales>targets&&history>sales,'Monatliche Ziele → Sales Race → Verlauf');
 assert.doesNotMatch(renderToStaticMarkup(createElement(MonthlyDashboard,props)),/data-sales-race/);
 const empty=renderToStaticMarkup(createElement(MonthlyDashboard,{...props,report:null,reports:[],salesRaces:[race()]}));
 assert.match(empty,/data-sales-race="IM"/);
});

test('the admin preview blocks publication on issues and lists SEC markets without a race row',()=>{
 const r=race();const preview={sheet:'Result',issues:[],race:{...r,raceKey:'synthetic im promo',markets:[r.market,{...r.market,store:'Second Market',index:4}]},coverage:{matched:7,matchedStores:['Synthetic Market'],unmatched:['MM Fehlt']},previous:null};
 const ok=renderToStaticMarkup(createElement(SalesRaceImport,{previewId:'p',filename:'IM Tracker_Synthetic.xlsx',preview}));
 assert.match(ok,/Synthetic IM Promo/);assert.match(ok,/7 SEC-Märkte gefunden · 1 SEC-Märkte ohne Race-Zeile/);assert.match(ok,/MM Fehlt/);
 assert.match(ok,/Alle 2 Märkte ansehen/);assert.match(ok,/Lokale Vorschau/);
 const blocked=renderToStaticMarkup(createElement(SalesRaceImport,{remote:{request:async()=>({})},previewId:'p',filename:'x.xlsx',preview:{...preview,issues:[{row:9,column:'B',message:'Datenstand fehlt.'}]}}));
 assert.match(blocked,/1 Problem · Veröffentlichung gesperrt/);assert.match(blocked,/Zeile 9, Spalte B: Datenstand fehlt\./);
 assert.match(blocked,/<button type="button" class="admin-primary" disabled="">/);
 const live=renderToStaticMarkup(createElement(SalesRaceImport,{remote:{request:async()=>({})},previewId:'p',filename:'x.xlsx',preview:{...preview,previous:{asOf:'2026-12-07',publishedAt:'2026-12-09T08:30:00Z',status:'published',sameFile:true}}}));
 assert.match(live,/bereits veröffentlicht/);
});
