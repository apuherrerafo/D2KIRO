import { describe, expect, test } from 'bun:test';
import { createTwitchTournamentSource, projectTwitchTournament } from './twitch-tournament-source.mjs';

const NOW = Date.parse('2030-01-01T12:00:00Z');
const channels = ['esl_dota2ember', 'esl_dota2storm'];
const stream = (over = {}) => ({ id: '123', user_login: 'esl_dota2ember', type: 'live', game_id: '29595', title: 'LIVE: Alpha vs Beta - DreamLeague S30 - Swiss Round', started_at: new Date(NOW - 1000).toISOString(), ...over });

describe('Twitch tournament observation', () => {
  test('reports only current event channels, without asserting a match identity', () => {
    const result = projectTwitchTournament({ data: [stream()] }, channels, NOW);
    expect(result).toEqual([{ channel: 'esl_dota2ember', streamId: '123', startedAt: new Date(NOW - 1000).toISOString() }]);
  });
  test('rejects replay, another game, another edition, future streams and unrecognized channels', () => {
    const rows = [stream({ title: 'DreamLeague S30 replay' }), stream({ title: 'DreamLeague S31' }), stream({ game_id: '1' }), stream({ started_at: new Date(NOW + 1000).toISOString() })];
    for (const row of rows) expect(projectTwitchTournament({ data: [row] }, channels, NOW)).toEqual([]);
  });
  test('channel ordering stays stable even when Twitch changes the response order', () => {
    const reversed = [stream({ user_login: 'esl_dota2storm', id: '124' }), stream()];
    expect(projectTwitchTournament({ data: reversed }, channels, NOW).map(row => row.channel)).toEqual(channels);
  });
  test('invalid or duplicate records reject the observation', () => {
    expect(() => projectTwitchTournament({ data: [stream(), stream()] }, channels, NOW)).toThrow();
    expect(() => projectTwitchTournament({ data: null }, channels, NOW)).toThrow();
    expect(() => projectTwitchTournament({ data: [stream({ user_login: 'unknown' })] }, channels, NOW)).toThrow();
    expect(() => projectTwitchTournament({ data: [stream({ type: null })] }, channels, NOW)).toThrow();
  });
  test('rate limiting returns unknown and applies backoff without replaying stale data', async () => {
    let calls = 0, now = NOW;
    const fetchImpl = async url => { calls++; return String(url).includes('oauth2/token') ? Response.json({ access_token: 'fixture-only', expires_in: 3600 }) : new Response(null, { status: 429 }); };
    const source = createTwitchTournamentSource({ channels, clientId: 'fixture', clientSecret: 'fixture', clock: () => now, fetchImpl });
    expect((await source.observe()).state).toBe('unknown');
    now += 30_000;
    expect((await source.observe()).state).toBe('unknown');
    expect(calls).toBe(2);
  });
  test('missing credentials degrade to unknown without network access', async () => {
    let calls = 0;
    const source = createTwitchTournamentSource({ channels, clientId: '', clientSecret: '', clock: () => NOW, fetchImpl: async () => { calls++; throw Error(); } });
    expect((await source.observe()).state).toBe('unknown');
    expect(calls).toBe(0);
  });
  test('requests are shared, token stays private, and upstream errors invalidate data', async () => {
    let calls = 0, fail = false;
    const fetchImpl = async url => {
      calls++;
      if (String(url).includes('oauth2/token')) return Response.json({ access_token: 'fixture-only', expires_in: 3600 });
      if (fail) return new Response(null, { status: 503 });
      return Response.json({ data: [stream()] });
    };
    let now = NOW;
    const source = createTwitchTournamentSource({ channels, clientId: 'fixture', clientSecret: 'fixture', clock: () => now, fetchImpl });
    const [a,b] = await Promise.all([source.observe(), source.observe()]);
    expect(a).toEqual(b);
    expect(a.state).toBe('reported');
    expect(JSON.stringify(a)).not.toContain('fixture-only');
    expect(calls).toBe(2);
    now += 31_000; fail = true;
    expect((await source.observe()).state).toBe('unknown');
  });
  test('profile images use Twitch CDN, are cached, and do not interfere with the live signal', async () => {
    let profileCalls = 0;
    const fetchImpl = async url => {
      const name = String(url);
      if (name.includes('oauth2/token')) return Response.json({ access_token: 'fixture-only', expires_in: 3600 });
      if (name.includes('/helix/users')) { profileCalls++; return Response.json({ data: [{ login: 'esl_dota2ember', profile_image_url: 'https://static-cdn.jtvnw.net/jtv_user_pictures/example-profile_image-300x300.png' }] }); }
      return Response.json({ data: [stream()] });
    };
    const source = createTwitchTournamentSource({ channels, clientId: 'fixture', clientSecret: 'fixture', clock: () => NOW, fetchImpl });
    expect((await source.profiles()).profiles[0].channel).toBe('esl_dota2ember');
    await source.profiles();
    expect(profileCalls).toBe(1);
    expect((await source.observe()).state).toBe('reported');
  });
  test('profile requests reject untrusted image hosts', async () => {
    const fetchImpl = async url => String(url).includes('oauth2/token') ? Response.json({ access_token: 'fixture-only', expires_in: 3600 }) : String(url).includes('/helix/users') ? Response.json({ data: [{ login: 'esl_dota2ember', profile_image_url: 'https://example.com/logo.png' }] }) : Response.json({ data: [stream()] });
    const source = createTwitchTournamentSource({ channels, clientId: 'fixture', clientSecret: 'fixture', clock: () => NOW, fetchImpl });
    expect((await source.profiles()).state).toBe('unknown');
    expect((await source.observe()).state).toBe('reported');
  });

});
