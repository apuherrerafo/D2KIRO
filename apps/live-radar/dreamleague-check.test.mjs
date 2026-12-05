import { expect, test } from 'bun:test';
import { checkDreamleague } from './dreamleague-check.mjs';
const t=Date.parse('2026-12-05T02:00:00Z');
const sample=(at,time=30,league=20635)=>({at,games:[{match_id:'123',league_id:league,time}]});
const channel={observedAt:t,login:'esl_dota2',live:true,title:'DreamLeague Season 30 LIVE'};
test('only labels an advancing map and approved channel as separate observations',()=>{
  const x=checkDreamleague({previous:sample(t-30000,10),current:sample(t,40),channel,now:t});
  expect(x).toMatchObject({match:'reported',channel:'candidate',matchStream:'unverified'});
});
test('blocks highlights and replay regardless of case',()=>{
  for(const title of ['HIGHLIGHTS of DreamLeague','Replay | DreamLeague','DreamLeague VOD']) {
    expect(checkDreamleague({previous:sample(t-30000),current:sample(t,60),channel:{...channel,title},now:t}).channel).toBe('excluded');
  }
});
test('unknown, stale, wrong league or unchanging clocks never assert a match',()=>{
  expect(checkDreamleague({previous:sample(t-30000,10,8),current:sample(t,40,8),channel,now:t}).match).toBe('none');
  expect(checkDreamleague({previous:sample(t-30000,30),current:sample(t,30),channel,now:t}).match).toBe('unknown');
  expect(checkDreamleague({previous:sample(t-120000,10),current:sample(t,40),channel,now:t}).match).toBe('unknown');
  expect(checkDreamleague({previous:sample(t-30000,10),current:sample(t,40),channel:null,now:t}).channel).toBe('unknown');
});
test('channel title is not proof of which concurrent match is on screen',()=>{
  expect(checkDreamleague({previous:sample(t-30000),current:sample(t,60),channel,now:t}).matchStream).toBe('unverified');
});
