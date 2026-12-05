import { expect, test } from 'bun:test';
import { selectCalendar } from './calendar-fallback.mjs';

const available = matches => ({status:'available', acquiredAt:'2026-12-05T00:00:00.000Z', matches, broadcasts:'unavailable'});
const unavailable = {status:'unavailable', acquiredAt:null, matches:[], broadcasts:'unavailable'};
const now = Date.parse('2026-12-05T00:01:00.000Z');

test('uses the primary schedule even when it is genuinely empty', () => {
  expect(selectCalendar(available([]), available([{id:1}]), now)).toMatchObject({status:'available',matches:[],selectedSource:'primary'});
});
test('falls back only when the primary is unavailable and does not merge', () => {
  expect(selectCalendar(unavailable, available([{id:1}]), now)).toMatchObject({status:'available',matches:[{id:1}],selectedSource:'fallback'});
  expect(selectCalendar(available([{id:2}]), available([{id:1}]), now)).toMatchObject({matches:[{id:2}],selectedSource:'primary'});
});
test('reports unavailable if both sources fail or a source has invalid shape', () => {
  expect(selectCalendar(unavailable, unavailable)).toMatchObject({status:'unavailable',matches:[],selectedSource:null});
  expect(selectCalendar({status:'available',matches:null}, unavailable)).toMatchObject({status:'unavailable',selectedSource:null});
  expect(selectCalendar(available([{id:2}]), available([{id:1}]), now + 600_000)).toMatchObject({status:'unavailable',matches:[],selectedSource:null});
  expect(selectCalendar(available([{id:2}]), unavailable, now - 120_000)).toMatchObject({status:'unavailable',matches:[],selectedSource:null});
});
