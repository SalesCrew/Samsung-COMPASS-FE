import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {countedCategories,raceLabel,raceStatus,salesRaceFixtures,percent} from '../app/lib/salesRace.ts';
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

test('the race block mirrors the target card: period, days left, stand, overall and each counted category',()=>{
 const html=renderToStaticMarkup(createElement(SalesRaceTracker,{groupId:'IM',races:[race({name:'IM SEC Sales Race 2026 Q4 Synthetic Promo'})],calendarDay:'2026-12-10'}));
 assert.match(html,/<h2 id="IM-sales-race-r1-title">Sales Race<\/h2>/);
 assert.match(html,/<p><time dateTime="2026-12-01">01\.12\.<\/time>–<time dateTime="2027-01-03">03\.01\.2027<\/time><span class="sales-race-name">Q4 Synthetic Promo<\/span><\/p>/);
 assert.match(html,/class="current-targets-cadence">Noch 24 Tage</);
 assert.match(html,/Datenstand<\/dt><dd><time dateTime="2026-12-07">07\.12\.2026/);
 assert.match(html,/Gesamt<\/span><strong class="current-target-achievement" data-threshold-reached="false">39,3%/);
 assert.match(html,/data-race-category="wear-tws".*120%/);
 // Accessory has neither weight nor target: it does not count and is not shown.
 assert.doesNotMatch(html,/Accessory/);
 assert.match(html,/id="IM-section-sales-race"/);
 // Only figures: no file explanations, weights or other markets in the SEC view.
 assert.doesNotMatch(html,/Synthetic Market|gewichtet|verkauft|Samsung|On-top|current-targets-note/);
});

test('without an imported race nothing is rendered',()=>{
 assert.equal(renderToStaticMarkup(createElement(SalesRaceTracker,{groupId:'HE',races:[],calendarDay:'2026-12-10'})),'');
});

test('Ist is the counted sell-out; a finished race above target turns green',()=>{
 const he=race({department:'HE',name:'HE TV-AV Sales Race Q4',categories:[{key:'tv',label:'TV',unit:'Stk.',weight:.85},{key:'av',label:'AV',unit:'Stk.',weight:.15}],
  market:{store:'X',index:1,results:[{key:'tv',target:20,sellout:25,actual:30,achievement:1.5},{key:'av',target:4,sellout:4,actual:4,achievement:1}],overall:1.425,cutoff:1}});
 const html=renderToStaticMarkup(createElement(SalesRaceTracker,{groupId:'HE',races:[he],calendarDay:'2027-01-05'}));
 assert.match(html,/Ist <b>30 Stk\.<\/b>/);assert.doesNotMatch(html,/25/);
 assert.match(html,/sales-race-name">TV-AV Q4</);
 assert.match(html,/class="current-targets-cadence">Beendet</);
 assert.match(html,/data-race-state="finished"/);
 assert.match(html,/sales-race-meter" role="img" aria-label="142,5 % des Sales-Race-Ziels erreicht" data-threshold-reached="true"><i style="width:100%"/);
});

test('race labels drop what the card already says',()=>{
 assert.equal(raceLabel('IM SEC Sales Race 2026 Q4 Xmas Promo'),'Q4 Xmas Promo');
 assert.equal(raceLabel('HE TV-AV Sales Race Q4'),'TV-AV Q4');
 assert.equal(raceLabel('Sales Race'),'');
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

test('the admin preview is compact, blocks publication on issues and names unmatched SEC markets',()=>{
 const r=race();const preview={sheet:'Result',issues:[],race:{...r,raceKey:'synthetic im promo',markets:[r.market,{...r.market,store:'Second Market',index:4}]},coverage:{matched:7,matchedStores:['Synthetic Market'],unmatched:['MM Fehlt']},previous:null};
 const ok=renderToStaticMarkup(createElement(SalesRaceImport,{remote:{request:async()=>({})},previewId:'p',filename:'IM Tracker_Synthetic.xlsx',preview}));
 assert.match(ok,/Synthetic IM Promo/);assert.match(ok,/<b>7<\/b> \/ 8 SEC-Märkte zugeordnet/);assert.match(ok,/<li>MM Fehlt<\/li>/);
 assert.match(ok,/HHP 70 % · Tablet 15 % · Wear &amp; TWS 15 %<\/dd>/);assert.doesNotMatch(ok,/Accessory 0/);
 assert.match(ok,/<summary>2 Märkte<\/summary>/);assert.match(ok,/>Veröffentlichen<\/button>/);
 const blocked=renderToStaticMarkup(createElement(SalesRaceImport,{remote:{request:async()=>({})},previewId:'p',filename:'x.xlsx',preview:{...preview,issues:[{row:9,column:'B',message:'Datenstand fehlt.'}]}}));
 assert.match(blocked,/1 Problem/);assert.match(blocked,/Zeile 9 · B: Datenstand fehlt\./);
 assert.match(blocked,/<button type="button" class="admin-primary" disabled="">/);
 const live=renderToStaticMarkup(createElement(SalesRaceImport,{remote:{request:async()=>({})},previewId:'p',filename:'x.xlsx',preview:{...preview,previous:{asOf:'2026-12-07',publishedAt:'2026-12-09T08:30:00Z',status:'published',sameFile:true}}}));
 assert.match(live,/disabled="">Bereits veröffentlicht/);
 const hidden=renderToStaticMarkup(createElement(SalesRaceImport,{remote:{request:async()=>({})},previewId:'p',filename:'x.xlsx',preview:{...preview,previous:{asOf:'2026-12-07',publishedAt:'2026-12-09T08:30:00Z',status:'hidden',sameFile:true}}}));
 assert.match(hidden,/>Wieder anzeigen</);
 const older=renderToStaticMarkup(createElement(SalesRaceImport,{remote:{request:async()=>({})},previewId:'p',filename:'x.xlsx',preview:{...preview,previous:{asOf:'2026-12-14',publishedAt:'2026-12-15T08:30:00Z',status:'published',sameFile:false}}}));
 assert.match(older,/Älter als der aktuelle Stand vom 14\.12\.2026/);
});
