import { expect, test } from 'bun:test';
import { createLiveFeed, parseLeagueIds } from './live-feed.mjs';

// Invented data only. No test touches the network or a recorded real tournament.
const START = 1_800_000_000_000;
const node = (over = {}) => ({ has_started: true, is_completed: false, series_id: '500', actual_time: START / 1000 - 600,
  team_id_1: 11, team_id_2: 22, team_1_wins: 0, team_2_wins: 0, matches: [], stream_ids: [], ...over });
const game = (over = {}) => ({ match_id: '900', series_id: '500', league_id: '7', radiant_team_id: 11, dire_team_id: 22,
  radiant_name: 'Alpha', dire_name: 'Beta', time: 100, ...over });

function harness() {
  const world = { now: START, nodes: [node()], games: [game()], history: [], down: new Set() };
  const feed = createLiveFeed({
    leagueIds: ['7'],
    clock: () => world.now,
    fetcher: async url => {
      const source = url.includes('GetLeagueData') ? 'tree' : url.includes('GetLiveGames') ? 'live' : 'history';
      if (world.down.has(source)) throw new Error('down');
      return source === 'tree' ? { info: { name: 'Test League' }, node_groups: [{ nodes: structuredClone(world.nodes) }] }
        : source === 'live' ? { games: structuredClone(world.games) } : structuredClone(world.history);
    },
  });
  const poll = async (advance = 30) => {
    world.now += advance * 1000;
    await feed.refresh();
    return feed.project();
  };
  const tick = (advance = 30) => { for (const g of world.games) g.time += advance; return poll(advance); };
  return { world, feed, poll, tick };
}

test('a series appears at once, its map only after the clock advances', async () => {
  const { poll, tick } = harness();
  const first = await poll();
  expect(first.state).toBe('reported');
  expect(first.series[0]).toMatchObject({ teams: ['Alpha', 'Beta'], score: [0, 0], map: { status: 'unknown' }, broadcast: 'unverified' });
  expect((await tick()).series[0].map).toEqual({ status: 'reported', matchId: '900' });
});

test('score updates; a finished series is removed', async () => {
  const { world, tick } = harness();
  await tick(); await tick();
  world.nodes = [node({ team_1_wins: 1, matches: [{ match_id: '900', winning_team_id: 11 }] })];
  expect((await tick()).series[0]).toMatchObject({ score: [1, 0], map: { status: 'unknown' } });
  world.nodes = [node({ is_completed: true, team_1_wins: 2 })];
  expect(await tick()).toMatchObject({ state: 'none', series: [] });
});

test('a lagging live list cannot revive a map that has a result', async () => {
  const { world, tick } = harness();
  await tick();
  world.history = [{ match_id: 900, series_id: 500, radiant_win: true, duration: 2000 }];
  const result = await tick(60);
  expect(result.series[0].map).toEqual({ status: 'unknown', matchId: null });
});

test('a counted win with no identified map leaves the map unknown', async () => {
  const { world, tick } = harness();
  await tick(); await tick();
  world.nodes = [node({ team_2_wins: 1 })];
  expect((await tick()).series[0].map.status).toBe('unknown');
});

test('the next map is reported once the previous one is identified', async () => {
  const { world, tick } = harness();
  await tick();
  world.nodes = [node({ team_1_wins: 1, matches: [{ match_id: '900', winning_team_id: 11 }] })];
  world.games = [game({ time: 2000 }), game({ match_id: '901', time: 10 })];
  await tick(); await tick();
  world.games[0].time -= 30; // the finished map stays frozen
  expect((await tick()).series[0].map).toEqual({ status: 'reported', matchId: '901' });
});

test('a frozen clock (pause or ended feed) never reports the map', async () => {
  const { poll, tick } = harness();
  await tick(); await tick();
  await poll(); await poll();
  expect((await poll()).series[0].map.status).toBe('unknown');
});

test('one repeated clock sample does not flip the map to unknown', async () => {
  const { poll, tick } = harness();
  await tick(); await tick(); await tick();
  expect((await poll()).series[0].map.status).toBe('reported');
});

test.each(['tree', 'live'])('%s down gives unknown, then recovers', async source => {
  const { world, tick } = harness();
  await tick(); await tick();
  world.down.add(source);
  expect(await tick()).toMatchObject({ state: 'unknown', series: [], expiresAt: null });
  world.down.delete(source);
  expect((await tick()).state).toBe('reported');
});

test('history down does not hide matches and remembers past results', async () => {
  const { world, tick } = harness();
  world.history = [{ match_id: 900, series_id: 500, radiant_win: false, duration: 100 }];
  await tick();
  world.down.add('history');
  const result = await tick(60);
  expect(result.state).toBe('reported');
  expect(result.series[0].map.status).toBe('unknown');
});

test('data expires without new samples', async () => {
  const { world, feed, tick } = harness();
  await tick();
  world.now += 90_000;
  expect(feed.project()).toMatchObject({ state: 'unknown', series: [] });
});

test.each([
  ['row without match id', w => { w.games = [game({ match_id: undefined })]; }],
  ['duplicated row', w => { w.games = [game(), game()]; }],
  ['node without flags', w => { w.nodes = [{ series_id: '500' }]; }],
  ['open series nobody lists', w => { w.games = []; }],
  ['listed pair differs from the series', w => { w.games = [game({ dire_team_id: 33 })]; }],
  ['team name missing', w => { w.games = [game({ dire_name: '' })]; }],
  ['series open for more than 8 hours', w => { w.nodes = [node({ actual_time: START / 1000 - 9 * 3600 })]; }],
  ['live series unknown to the tournament page', w => { w.nodes = []; w.games = [game({ series_id: '777' })]; }],
])('incomplete or contradictory: %s -> unknown', async (_name, change) => {
  const { world, poll } = harness();
  change(world);
  expect(await poll()).toMatchObject({ state: 'unknown', series: [] });
});

test('none only when the tournament page has nothing open', async () => {
  const { world, poll } = harness();
  world.nodes = [node({ is_completed: true })];
  expect(await poll()).toMatchObject({ state: 'none', series: [], partial: false });
});

test('simultaneous series are reported independently', async () => {
  const { world, tick } = harness();
  world.nodes = [node(), node({ series_id: '501', team_id_1: 33, team_id_2: 44 })];
  world.games = [game(), game({ match_id: '901', series_id: '501', radiant_team_id: 44, dire_team_id: 33, radiant_name: 'Delta', dire_name: 'Gamma' })];
  await tick();
  const result = await tick();
  expect(result.series.map(s => [s.teams, s.map.matchId])).toEqual([[['Alpha', 'Beta'], '900'], [['Gamma', 'Delta'], '901']]);
});

test('a stream declared by the source is still never claimed as verified', async () => {
  const { world, tick } = harness();
  world.nodes = [node({ stream_ids: [8244] })];
  const result = await tick();
  expect(result.series[0].broadcast).toBe('unverified');
  expect(JSON.stringify(result)).not.toContain('twitch');
});

test('league ids are bounded and validated', () => {
  expect(parseLeagueIds('20635, 7')).toEqual(['20635', '7']);
  for (const bad of ['', 'x', '1,2,3,4,5,6']) expect(() => parseLeagueIds(bad)).toThrow();
});
