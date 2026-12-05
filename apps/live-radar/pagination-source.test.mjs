import { expect, test } from 'bun:test';
import { fetchUpcoming } from './calendar.mjs';
test('rejects incomplete snapshots and quota exhaustion', async () => {
  const incomplete=async()=>new Response(JSON.stringify([{id:1}]),{headers:{'x-total':'2'}});
  await expect(fetchUpcoming({fetchImpl:incomplete,key:'test'})).rejects.toThrow();
  const low=async()=>new Response('[]',{headers:{'x-rate-limit-remaining':'20'}});
  await expect(fetchUpcoming({fetchImpl:low,key:'test'})).rejects.toThrow();
});
test('returns a complete snapshot and never follows remote redirects', async () => {
  let options; const mock=async(_url,init)=>{options=init;return new Response(JSON.stringify([{id:1}]),{headers:{'x-total':'1'}})};
  expect(await fetchUpcoming({fetchImpl:mock,key:'test'})).toEqual([{id:1}]);
  expect(options.redirect).toBe('error');
});
test('cancels an oversized response while reading it', async () => {
  let cancelled=false;
  const body=new ReadableStream({start(controller){controller.enqueue(new Uint8Array(5_000_001));},cancel(){cancelled=true;}},{highWaterMark:0});
  await expect(fetchUpcoming({fetchImpl:async()=>new Response(body),key:'test'})).rejects.toThrow('too_large');
  expect(cancelled).toBe(true);
});
test('rejects a changed second multi-page scan even when the total is unchanged', async () => {
  let calls=0;
  const fetchImpl=async url=>{
    calls++;
    const page=Number(new URL(url).searchParams.get('page'));
    const rows=page===1 ? Array.from({length:100},(_,i)=>({id:i+1})) : [{id:calls>2?102:101}];
    return new Response(JSON.stringify(rows),{headers:{'x-total':'101'}});
  };
  await expect(fetchUpcoming({fetchImpl,key:'test'})).rejects.toThrow('unstable_snapshot');
  expect(calls).toBe(4);
});
test('accepts stable multi-page scans and limits repeated calls for one page', async () => {
  let calls=0;
  const fetchImpl=async url=>{
    calls++;
    const page=Number(new URL(url).searchParams.get('page'));
    return new Response(JSON.stringify(page===1?Array.from({length:100},(_,i)=>({id:i+1})):[{id:101}]),{headers:{'x-total':'101'}});
  };
  expect((await fetchUpcoming({fetchImpl,key:'test'})).length).toBe(101);
  expect(calls).toBe(4);
});
