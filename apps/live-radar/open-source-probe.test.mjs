import { test, expect } from 'bun:test';
import { inspectMatches } from './open-source-probe.mjs';

const now = Date.parse('2026-12-05T00:00:00Z');
const item = {id:'abc:1',leagueName:'Sample tournament',startsAt:'2026-12-06T00:00:00Z',teams:[{name:'Alpha'},{name:'Bravo'}]};
test('finds future tournaments without certifying source freshness or cross-provider identity', () => {
  const result = inspectMatches([item], now);
  expect(result).toMatchObject({received:1,eligible:1,upstreamFreshness:'unknown',tournaments:[{name:'Sample tournament',matches:1}]});
});
test('rejects expired dates, missing teams and duplicate identities', () => {
  const rows=[item,{...item,startsAt:'2026-12-04T00:00:00Z'},{...item,id:'bad',teams:[{name:'Alpha'},null]}];
  expect(() => inspectMatches(rows,now)).toThrow('duplicate_id');
  const result=inspectMatches([{...item,id:'past',startsAt:'2026-12-04T00:00:00Z'},{...item,id:'bad',teams:[{name:'Alpha'},null]}],now);
  expect(result).toMatchObject({received:2,eligible:0,excluded:{not_future:1,missing_fields:1}});
});
