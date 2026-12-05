import { expect, test } from 'bun:test';
import { settleCycle } from './cycle.mjs';
test('runs independent sources and reports failures without stopping the next cycle', async () => {
  let ran=0;
  expect(await settleCycle([()=>{throw Error('private detail')},async()=>{ran++}])).toEqual([false,true]);
  expect(await settleCycle([async()=>{ran++},async()=>{throw Error('failure')}])).toEqual([true,false]);
  expect(ran).toBe(2);
});
