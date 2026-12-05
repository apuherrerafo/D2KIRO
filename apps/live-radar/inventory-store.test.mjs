import { test, expect } from 'bun:test';
import { createInventoryStore } from './inventory-store.mjs';
import { createTournamentInventory } from './tournament-inventory.mjs';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Database } from 'bun:sqlite';

const event={leagueId:1,seriesId:2,stageId:3,league:'Example',series:'S1',stage:'Group',fixtures:2,providerIntegrity:'consistent'};
test('restart retains first detection but requires fresh provider data before returning events', () => {
  let t=Date.parse('2026-12-05T00:00:00Z'); const store=createInventoryStore(':memory:');
  const snapshot=()=>({status:'available',acquiredAt:new Date(t).toISOString(),events:[event]});
  let radar=createTournamentInventory({now:()=>t,store}); radar.observe(snapshot());
  t+=60_000; radar=createTournamentInventory({now:()=>t,store});
  expect(radar.project()).toMatchObject({status:'unavailable',events:[]});
  radar.observe(snapshot());
  expect(radar.project().events[0]).toMatchObject({firstSeenAt:'2026-12-05T00:00:00.000Z',lastSeenAt:'2026-12-05T00:01:00.000Z'});
  store.close();
});
test('an absent phase is removed from the durable record', () => {
  let t=Date.parse('2026-12-05T00:00:00Z'); const store=createInventoryStore(':memory:');
  const radar=createTournamentInventory({now:()=>t,store});
  radar.observe({status:'available',acquiredAt:new Date(t).toISOString(),events:[event]});
  t+=60_000; radar.observe({status:'available',acquiredAt:new Date(t).toISOString(),events:[]});
  expect(store.load()).toEqual([]); store.close();
});
test('unchanged observations do not rewrite sqlite and a failed replacement rolls back', () => {
  const store=createInventoryStore(':memory:');
  const row={id:'1:2:3',firstSeenAt:'2026-12-05T00:00:00.000Z'};
  expect(store.save([row])).toBe(true);
  expect(store.save([row])).toBe(false);
  expect(()=>store.save([row,row])).toThrow();
  expect(()=>store.save([row,{id:'4:5:6',firstSeenAt:null}])).toThrow();
  expect(store.load()).toEqual([row]);
  store.close();
});
test('two connections cannot overwrite a newer observation with an older snapshot', () => {
  const dir=mkdtempSync(join(tmpdir(),'gg-radar-')); const path=join(dir,'radar.sqlite');
  const a=createInventoryStore(path), b=createInventoryStore(path);
  const older={id:'1:2:3',firstSeenAt:'2026-12-05T00:00:00.000Z'};
  a.save([older], '2026-12-05T00:02:00.000Z');
  expect(()=>b.save([], '2026-12-05T00:01:00.000Z')).toThrow('stale_snapshot');
  expect(a.load()).toEqual([older]);
  a.close(); b.close(); rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100});
});
test('a competing write fails safely and can recover once the lock is released', () => {
  const dir=mkdtempSync(join(tmpdir(),'gg-radar-')); const path=join(dir,'radar.sqlite');
  const store=createInventoryStore(path), other=new Database(path);
  const row={id:'1:2:3',firstSeenAt:'2026-12-05T00:00:00.000Z'};
  store.save([row], '2026-12-05T00:01:00.000Z');
  other.run('BEGIN IMMEDIATE');
  expect(()=>store.save([], '2026-12-05T00:02:00.000Z')).toThrow();
  other.run('ROLLBACK'); expect(store.load()).toEqual([row]);
  expect(store.save([], '2026-12-05T00:02:00.000Z')).toBe(true);
  store.close(); other.close(true); rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100});
});
