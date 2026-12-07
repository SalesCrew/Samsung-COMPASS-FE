import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {loadComponent} from './render-component.mjs';
import {monthLevelLabel} from '../app/lib/groups.ts';
import {closingFixtures} from '../app/lib/monthlyClosing.ts';
const {MonthlyReportSummary}=await import(await loadComponent(new URL('../app/components/MonthlyReportSummary.tsx',import.meta.url)));

const real=(group,overrides)=>({...closingFixtures(group).at(-1),reportId:'2f0c1d7e-real',publicationId:'2f0c1d7e-real-r2',revision:2,...overrides});
const render=report=>renderToStaticMarkup(createElement(MonthlyReportSummary,{report,reports:[report],unread:false,latestUnread:null,comparison:false,onDetails(){},onLatest(){}}));

test('month levels follow the awarded points',()=>{
 assert.equal(monthLevelLabel(3),'SEC Pro');assert.equal(monthLevelLabel(2),'SEC+');assert.equal(monthLevelLabel(1),'SEC');
 assert.equal(monthLevelLabel(0),null);assert.equal(monthLevelLabel(null),null);
});

test('a corrected closing shows the level of its points, not its stale text tier',()=>{
 // Mirrors IM September 2026: the later original corrected 2 to 3 points, the stored text tier stayed Silber.
 const html=render(real('IM',{month:'2026-09',sellout:94.271,softbonus:100,tier:'silver',points:3}));
 assert.match(html,/SEC Pro · 3 Monatspunkte/);
 assert.doesNotMatch(html,/Silber|Gold|Bronze/);
 assert.match(render(real('HE',{tier:'bronze',points:1})),/SEC · 1 Monatspunkt</);
 assert.match(render(real('HE',{tier:'silver',points:2})),/SEC\+ · 2 Monatspunkte/);
});

test('real ST closings are not labelled Demo; synthetic ones still are',()=>{
 const st=closingFixtures('ST').at(-1);
 const live=render({...st,reportId:'9a41c2d0-real',publicationId:'9a41c2d0-real-r1'});
 assert.match(live,/softbonus-overview-context/);
 assert.doesNotMatch(live,/Demo/);
 assert.match(render(st),/softbonus-overview-context"><span>Qualitative Leistung<\/span><span>[^<]+<i aria-hidden="true"><\/i>Demo<\/span>/);
});

const {PointsRules}=await import(await loadComponent(new URL('../app/components/PointsRules.tsx',import.meta.url)));
const {SEC_GROUPS}=await import('../app/lib/groups.ts');

test('the points info states the confirmed rule: one value below 90 % is SEC, 95 % counts for SEC Pro',()=>{
 const html=renderToStaticMarkup(createElement(PointsRules,{group:SEC_GROUPS.find(g=>g.id==='IM'),onClose(){}}));
 assert.match(html,/<h4>SEC<\/h4><p>Sell-out <b>&lt; 90%<\/b> deines Ziels<br\/><span>ODER<\/span> Softbonus <b>&lt; 90%<\/b>/);
 assert.match(html,/<h4>SEC Pro<\/h4><p>Sell-out <b>≥ 95%<\/b> deines Ziels<br\/><span>UND<\/span> Softbonus <b>≥ 95%<\/b>/);
 assert.doesNotMatch(html,/noch nicht geklärt|Gold|Silber|Bronze/);
});
