import { expect, test } from 'bun:test';
import { createCalendar } from './calendar.mjs';
const now = Date.parse('2026-12-04T10:00:00Z');
const match = {id:1,status:'not_started',begin_at:'2026-12-05T11:00:00Z',league:{id:11,name:'New League'},serie:{id:22,league_id:11,full_name:'Season 8 2026'},tournament:{id:33,league_id:11,serie_id:22,tier:'c'},videogame:{id:4,slug:'dota-2'},opponents:[{opponent:{name:'Alpha'}},{opponent:{name:'Bravo'}}]};
test('new provider tournaments appear automatically without a fabricated Steam association', async () => {
  const c=createCalendar({now:()=>now,fetchFixtures:async()=>[match],getRadar:()=>({sources:{},leagues:[]})});
  await c.refresh();
  expect(c.project().matches).toMatchObject([{id:1,tournament:'New League Season 8 2026',leagueId:null,source:'pandascore',tier:'c'}]);
});
test('missing tier, inconsistent IDs, missing names, past or cancelled matches are excluded', async () => {
  const c=createCalendar({now:()=>now,fetchFixtures:async()=>[{...match,tournament:{...match.tournament,tier:null}},{...match,id:2,tournament:{...match.tournament,serie_id:999}},{...match,id:3,league:{id:11}},{...match,id:4,begin_at:'2026-12-01T00:00:00Z'},{...match,id:5,status:'canceled'}],getRadar:()=>null});
  await c.refresh(); expect(c.project().matches).toEqual([]);
});
test('replacing a snapshot removes cancelled or rescheduled old entries', async () => {
  let rows=[match]; const c=createCalendar({now:()=>now,fetchFixtures:async()=>rows,getRadar:()=>null});
  await c.refresh(); expect(c.project().matches).toHaveLength(1);
  rows=[{...match,status:'canceled'}]; await c.refresh(); expect(c.project().matches).toEqual([]);
});
test('coverage reports exclusions using the same rules as the displayed calendar', async () => {
  let time=now;
  const c=createCalendar({now:()=>time,fetchFixtures:async()=>[match,{...match,id:2,tournament:{...match.tournament,tier:null}},{...match,id:3,status:'canceled'}]});
  await c.refresh();
  expect(c.coverage()).toMatchObject({status:'available',received:3,included:1,excluded:{unknown_tier:1,not_scheduled:1}});
  expect(c.project().matches).toHaveLength(c.coverage().included);
  time += 600_000;
  expect(c.coverage().status).toBe('unavailable');
});
test('simultaneous refreshes share one provider request', async () => {
  let calls=0, release;
  const c=createCalendar({now:()=>now,fetchFixtures:()=>{calls++;return new Promise(resolve=>{release=()=>resolve([match]);});}});
  const a=c.refresh(), b=c.refresh();
  expect(calls).toBe(1); release();
  expect(await Promise.all([a,b])).toEqual([true,true]);
});
