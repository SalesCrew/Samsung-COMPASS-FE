import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {monthlyMedalHistory} from '../app/lib/monthlyMedals.ts';
import {rollingClosing} from '../app/lib/monthlyClosing.ts';
import {categoryNodePosition,categoryRoadmapPaths,visibleCategoryHistory} from '../app/lib/categoryRoadmap.ts';
import {loadComponent} from './render-component.mjs';
const {CategoryHistoryCard}=await import(await loadComponent(new URL('../app/components/CategoryHistoryCard.tsx',import.meta.url)));

test('month awards stay independent of the rolling annual SEC level',()=>{
 const history=Array.from({length:12},(_,i)=>({month:`2026-${String(i+1).padStart(2,'0')}`,points:i===11?3:2}));
 const before=structuredClone(history),selected={month:'2026-12',groupId:'HE'};
 const annual=rollingClosing(history,selected),medals=monthlyMedalHistory(history,selected);
 assert.equal(annual.level,'SEC+');assert.equal(annual.points,25);
 assert.equal(medals.at(-1).category,'Gold');assert.equal(medals[0].category,'Silber');
 assert.deepEqual(history,before);assert.deepEqual(rollingClosing(history,selected),annual);
});

test('the selected closing always has exactly twelve chronological month medals',()=>{
 const rows=monthlyMedalHistory([{month:'2025-11',points:1},{month:'2026-10',points:3},{month:'2026-11',points:2}],{month:'2026-10',groupId:'IM'});
 assert.equal(rows.length,12);assert.equal(rows[0].month,'2025-11');assert.equal(rows.at(-1).month,'2026-10');
 assert.equal(rows[0].category,'Bronze');assert.equal(rows.at(-1).category,'Gold');assert.equal(rows[1].category,'—');
});

test('parallel divisions prefer the current source, while unique former divisions retain their badge',()=>{
 const selected={month:'2026-08',groupId:'IM'},history=[{month:'2026-08',points:2}];
 const levels=[{month:'2026-07',points:3,groupId:'HE',division:'HE',market:'Previous market'},
  {month:'2026-08',points:1,groupId:'DA'},{month:'2026-08',points:2,groupId:'IM'}];
 const rows=monthlyMedalHistory(history,selected,levels);
 assert.equal(rows.at(-1).category,'Silber');assert.equal(rows.at(-1).division,'IM');
 assert.equal(rows.at(-2).category,'Gold');assert.equal(rows.at(-2).division,'HE');assert.equal(rows.at(-2).market,'Previous market');
 const ambiguous=monthlyMedalHistory(history,selected,[...levels,{month:'2026-07',points:1,groupId:'LH'}]);
 assert.equal(ambiguous.at(-2).category,'—');
});

test('absence and confirmed pre-start circles retain dashes even when raw source points exist',()=>{
 const rows=monthlyMedalHistory([
  {month:'2026-06',points:3,participation:'not-started'},
  {month:'2026-07',points:null,sourcePoints:2,participation:'absent'},
  {month:'2026-08',points:2},
 ],{month:'2026-08',groupId:'HE'});
 assert.equal(rows.at(-3).category,'—');assert.equal(rows.at(-3).beforeStart,true);
 assert.equal(rows.at(-2).category,'—');assert.equal(rows.at(-2).absence,true);assert.equal(rows.at(-2).points,null);
 assert.equal(rows.at(-1).category,'Silber');
});

test('unknown, invalid and ambiguous awards never become a fabricated bronze medal',()=>{
 for(const points of [null,-1,4,2.5,NaN])assert.equal(monthlyMedalHistory([{month:'2026-08',points}],{month:'2026-08',groupId:'HE'}).at(-1).category,'—');
 const zero=monthlyMedalHistory([{month:'2026-08',points:0}],{month:'2026-08',groupId:'HE'}).at(-1);
 assert.equal(zero.category,'0 P.');assert.equal(zero.tier,'unavailable');assert.equal(visibleCategoryHistory([zero]).length,1);
 assert.equal(monthlyMedalHistory([],{month:'2026-08',groupId:'HE'},[{month:'2026-08',points:3,groupId:'HE'},{month:'2026-08',points:1,groupId:'HE'}]).at(-1).category,'—');
 assert.equal(monthlyMedalHistory([{month:'2026-08',points:3}],{month:'2026-08',groupId:'ST'}).at(-1).category,'—');
});

test('monthly medal labels, colour, geometry, former division and accessibility agree',()=>{
 const rows=monthlyMedalHistory([],{month:'2026-08',groupId:'LH'},[
  {month:'2026-06',points:3,groupId:'HE',division:'HE'},
  {month:'2026-07',points:2,groupId:'LH'},
  {month:'2026-08',points:1,groupId:'LH'},
 ]).slice(-3);
 const entries=rows.map(r=>({...r,id:r.month,short:r.month,label:r.month,division:r.division==='LH'?undefined:r.division}));
 const html=renderToStaticMarkup(createElement(CategoryHistoryCard,{groupId:'LH',native:true,monthlyMedals:true,entries,historyPeriod:{fromMonth:'2026-06',throughMonth:'2026-08'}}));
 assert.match(html,/<h3>Monatsmedaillen<\/h3>/);assert.match(html,/tier-gold/);assert.match(html,/tier-silver/);assert.match(html,/tier-bronze/);
 assert.match(html,/2026-06: Gold, 3 Punkte, Division HE/);assert.match(html,/data-history-division="HE"/);
 assert.doesNotMatch(html,/SEC Pro|SEC\+|erfassten Monaten|fehlt ein belegtes SEC-Level/);
 assert.equal(visibleCategoryHistory([{category:'—'},...entries]).length,3);
 assert.deepEqual(categoryNodePosition(0,3,'Gold'),categoryNodePosition(0,3,'SEC Pro'));
 assert.deepEqual(categoryNodePosition(1,3,'Silber'),categoryNodePosition(1,3,'SEC+'));
 assert.equal(categoryRoadmapPaths([{category:'Gold'},{category:'—'},{category:'Silber'}]).filter(Boolean).length,0);
});
