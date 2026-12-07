import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {loadComponent} from './render-component.mjs';
import {currentTargets,targetProgressHistory} from '../app/lib/weeklyTargets.ts';
import {previousMonth} from '../app/lib/monthlyClosing.ts';
const {CurrentMonthTargets}=await import(await loadComponent(new URL('../app/components/CurrentMonthTargets.tsx',import.meta.url)));

const metric=(target,actual)=>[{key:'flagship',label:'Flagship / Premium',unit:'Stück',target,actual}];
const stand=(id,month,asOf,updatedAt,target,actual)=>({id,groupId:'IM',setting:'full',month,asOf,updatedAt,metrics:metric(target,actual)});
// Mirrors the IM delivery: final November tracker on 02.12., December tracker dated 30.11. on 07.12.
const november=[stand('n1','2026-11','2026-11-16','2026-11-23T16:00:00Z',123,37),stand('n2','2026-11','2026-11-29','2026-12-02T11:15:00Z',123,138)];
const december=stand('d1','2026-12','2026-11-30','2026-12-07T13:05:00Z',109,3);
const october=stand('o1','2026-10','2026-10-26','2026-11-02T08:00:00Z',100,90);
const render=(snapshots,calendarDay,group='IM')=>renderToStaticMarkup(createElement(CurrentMonthTargets,{groupId:group,setting:'full',calendarDay,snapshots,onView(){},realData:true}));

test('previous month is the calendar month before, across the year change',()=>{
 assert.equal(previousMonth('2026-12'),'2026-11');assert.equal(previousMonth('2027-01'),'2026-12');assert.equal(previousMonth('2026-10'),'2026-09');
});

test('the previous month shows its last delivered stand, including a final tracker published after month end',()=>{
 const all=[...november,december,october];
 assert.equal(currentTargets(all,'IM','full','2026-12-07').month,'2026-12');
 const previous=currentTargets(all,'IM','full','2026-12-07','2026-11');
 assert.equal(previous.asOf,'2026-11-29');assert.equal(previous.metrics[0].actual,138);assert.equal(previous.metrics[0].target,123);
 assert.equal(currentTargets(all,'IM','full','2026-12-01','2026-11').asOf,'2026-11-16','a stand is not shown before its publication day');
 assert.deepEqual(targetProgressHistory(all,'IM','full','2026-12-07','flagship','2026-11').map(s=>s.asOf),['2026-11-16','2026-11-29']);
 assert.equal(currentTargets(all,'IM','full','2026-12-07','2026-10'),null,'only one month back');
 assert.equal(currentTargets(all,'IM','full','2026-12-07','2027-01'),null);
});

test('Monatliche Ziele offers the previous month only when it has a stand',()=>{
 const html=render([...november,december],'2026-12-07');
 assert.match(html,/Dezember 2026 <span>· laufender Monat<\/span>/);
 assert.match(html,/class="current-targets-switch" role="group" aria-label="Monat der Ziele"/);
 assert.match(html,/<button type="button" class="is-active" aria-pressed="true">Dezember<\/button><button type="button" aria-pressed="false">November<\/button>/);
 assert.match(html,/data-target-month="2026-12"/);assert.match(html,/109/);
 const onlyCurrent=render([december],'2026-12-07');
 assert.doesNotMatch(onlyCurrent,/current-targets-switch/);
});

test('without new targets the previous month remains reachable instead of an empty card only',()=>{
 const html=render(november,'2026-12-07');
 assert.match(html,/Für Dezember 2026 liegen noch keine Monatsziele vor\./);
 assert.match(html,/aria-pressed="false">November<\/button>/);
 assert.doesNotMatch(render([],'2026-12-07'),/current-targets-switch/);
});
