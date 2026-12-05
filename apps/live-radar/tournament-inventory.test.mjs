import { expect, test } from 'bun:test';
import { createTournamentInventory } from './tournament-inventory.mjs';
let time = Date.parse('2026-12-05T01:00:00Z');
const event = {leagueId:1,seriesId:2,stageId:3,league:'Example',series:'Season 1',stage:'Group',fixtures:4,providerIntegrity:'consistent'};
const snapshot = events => ({status:'available',acquiredAt:new Date(time).toISOString(),events});
test('discovers new phases and removes absent phases on a fresh snapshot', () => {
  time=Date.parse('2026-12-05T01:00:00Z');
  const radar=createTournamentInventory({now:()=>time});
  expect(radar.observe(snapshot([event]))).toBe(true);
  time+=60_000;
  expect(radar.observe(snapshot([event,{...event,stageId:4,stage:'Final'}]))).toBe(true);
  expect(radar.project()).toMatchObject({status:'available',source:'pandascore',events:[{stageId:3,firstSeenAt:'2026-12-05T01:00:00.000Z'},{stageId:4,firstSeenAt:'2026-12-05T01:01:00.000Z'}]});
  time+=60_000; radar.observe(snapshot([{...event,stageId:4,stage:'Final'}]));
  expect(radar.project().events.map(x=>x.stageId)).toEqual([4]);
});
test('failures and expired observations are unavailable, not empty', () => {
  time=Date.parse('2026-12-05T01:00:00Z');
  const radar=createTournamentInventory({now:()=>time}); radar.observe(snapshot([event]));
  time+=600_000; expect(radar.project()).toMatchObject({status:'unavailable',events:[]});
  radar.observe(snapshot([event])); radar.observe({status:'unavailable',events:[]});
  expect(radar.project()).toMatchObject({status:'unavailable',events:[]});
});
test('rejects conflicting or duplicate provider identities and invalid timestamps', () => {
  time=Date.parse('2026-12-05T01:00:00Z');
  const radar=createTournamentInventory({now:()=>time});
  expect(radar.observe(snapshot([event,event]))).toBe(false);
  expect(radar.observe(snapshot([{...event,providerIntegrity:'conflict'}]))).toBe(false);
  expect(radar.observe({...snapshot([event]),acquiredAt:'2030-01-01T00:00:00Z'})).toBe(false);
  expect(radar.project().status).toBe('unavailable');
  expect(radar.observe(snapshot([event]))).toBe(true);
  expect(radar.observe({...snapshot([event]),acquiredAt:'2026-12-05T00:59:00.000Z'})).toBe(false);
  expect(radar.project().status).toBe('unavailable');
});
