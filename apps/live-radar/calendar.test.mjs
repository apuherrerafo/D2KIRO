import { describe, expect, test } from 'bun:test';
import { createCalendar } from './calendar.mjs';

const now = Date.parse('2026-12-04T10:00:00Z');
const event = { id: 10, status: 'not_started', begin_at: '2026-12-05T11:00:00Z', league: { id: 4125,name:'DreamLeague' }, serie: { id: 11243, league_id: 4125,full_name:'Season 30 2026' }, tournament:{id:22545,league_id:4125,serie_id:11243,tier:'s'}, videogame:{id:4,slug:'dota-2'}, opponents: [{ opponent: { name: 'RISE', id: 1, image_url: 'https://cdn-api.pandascore.co/images/team/image/1/logo.png' } }, { opponent: { name: 'HULIGANI', id: 2, image_url: 'https://evil.example/images/team/image/2/logo.png' } }] };
const radar = { sources: { opendota: { usable: true } }, leagues: [{ leagueId: 20635, classification: 'professional' }] };

describe('local calendar', () => {
  test('allows valid scheduled fixtures, with safe logos and no Steam association', async () => {
    const c = createCalendar({ now: () => now, fetchFixtures: async () => [event, {...event,id:11,serie:{id:999}}, {...event,id:12,opponents:[]}, {...event,id:13,status:'running'}, {...event,id:14,opponents:[{opponent:{name:'TBD'}},{opponent:{name:'RISE'}}]}], getRadar: () => radar });
    await c.refresh();
    expect(c.project().status).toBe('available');
    expect(c.project().matches.map(x => x.id)).toEqual([10]);
    expect(c.project().matches[0].leagueId).toBeNull();
    expect(c.project().matches[0].logos).toEqual(['https://cdn-api.pandascore.co/images/team/image/1/logo.png', null]);
  });
  test('a failed refresh and expiry never serve old matches; recovery is automatic', async () => {
    let clock=now, fail=false;
    const c=createCalendar({now:()=>clock,fetchFixtures:async()=>{if(fail)throw Error('offline');return [event]},getRadar:()=>radar});
    await c.refresh(); expect(c.project().matches).toHaveLength(1);
    fail=true; clock+=300_000; await c.refresh(); expect(c.project().status).toBe('unavailable'); expect(c.project().matches).toEqual([]);
    fail=false; clock+=300_000; await c.refresh(); expect(c.project().matches).toHaveLength(1);
    clock+=600_000; expect(c.project().matches).toEqual([]); expect(c.project().status).toBe('unavailable');
  });
  test('includes explicitly scheduled TBD pairings only for a reviewed tournament', async () => {
    const tbd = { ...event, id: 15, name: 'Round 5: TBD vs TBD', opponents: [] };
    const c = createCalendar({ now: () => now, fetchFixtures: async () => [tbd, {...tbd, id: 16, serie: {id: 999}}, {...tbd, id: 17, name: 'Round 5'}], getRadar: () => radar });
    await c.refresh();
    expect(c.project().matches.map(x => x.id)).toEqual([15]);
    expect(c.project().matches[0].teams).toEqual(['TBD', 'TBD']);
    expect(c.project().matches[0].logos).toEqual([null, null]);
  });
  test('includes EPC based on provider identities without inventing a Steam league', async () => {
    const epc = { ...event, id: 21, league: {id:5576,name:'Esports Pro Circuit'}, serie:{id:11241,league_id:5576,full_name:'Season 4 2026'}, tournament:{id:22542,league_id:5576,serie_id:11241,tier:'d'}, begin_at:'2026-12-07T12:00:00Z' };
    const c = createCalendar({now:()=>now,fetchFixtures:async()=>[epc,{...epc,id:22,serie:{id:11242}},{...epc,id:23,tournament:{id:999}}],getRadar:()=>radar});
    await c.refresh();
    expect(c.project().matches.map(x=>x.id)).toEqual([21]);
    expect(c.project().matches[0]).toMatchObject({tournament:'Esports Pro Circuit Season 4 2026', leagueId:null});
    const expired=createCalendar({now:()=>Date.parse('2026-12-17T12:00:00Z'),fetchFixtures:async()=>[{...epc,begin_at:'2026-12-18T12:00:00Z'}],getRadar:()=>radar});
    await expired.refresh(); expect(expired.project().matches).toHaveLength(1);
  });
  test('calendar depends on PandaScore, not unrelated radar classification', async () => {
    let current=radar; const c=createCalendar({now:()=>now,fetchFixtures:async()=>[event],getRadar:()=>current});
    await c.refresh(); current={sources:{opendota:{usable:false}},leagues:[]}; expect(c.project().matches).toHaveLength(1); expect(c.project().status).toBe('available');
    const broken=createCalendar({now:()=>now,fetchFixtures:async()=>null,getRadar:()=>radar}); await broken.refresh(); expect(broken.project().status).toBe('unavailable');
  });
  test('discovery keeps incomplete events out of the calendar', async () => {
    const unseen={...event,id:25,league:{id:111,name:'New League'},serie:{id:222,full_name:'Season 7 2027'},tournament:{id:333,name:'Group Stage'}};
    const c=createCalendar({now:()=>now,fetchFixtures:async()=>[event,unseen],getRadar:()=>radar});
    await c.refresh();
    expect(c.project().matches.map(x=>x.id)).toEqual([10]);
    expect(c.discovery().events).toContainEqual({leagueId:111,seriesId:222,stageId:333,league:'New League',series:'Season 7 2027',stage:'Group Stage',fixtures:1,status:'needs_review',providerIntegrity:'incomplete'});
  });
  test('discovery does not expose stale or failed observations', async () => {
    let clock=now,fail=false; const c=createCalendar({now:()=>clock,fetchFixtures:async()=>{if(fail)throw Error('offline');return [event]},getRadar:()=>radar});
    await c.refresh(); expect(c.discovery().status).toBe('available');
    clock+=600_000; expect(c.discovery().status).toBe('unavailable');
    fail=true; await c.refresh(); expect(c.discovery().events).toEqual([]);
  });
  test('rejects a reviewed event with inconsistent provider references', async () => {
    const c=createCalendar({now:()=>now,fetchFixtures:async()=>[{...event,tournament:{...event.tournament,serie_id:999}}],getRadar:()=>radar});
    await c.refresh(); expect(c.project().matches).toEqual([]);
  });
});
