import { describe, expect, test } from 'bun:test';
import { createSignal, readObservations, TTL_MS } from './signal.mjs';
const T = Date.parse('2026-12-04T12:00:00.000Z');
const sample = (clock, id = 123, league = 1) => ({ result: { games: [{ match_id: id, league_id: league, scoreboard: { duration: clock } }] } });

describe('live signal freshness and safety', () => {
  test('turns off after Steam returns no games and requires two new samples after an error', () => {
    const s = createSignal();
    s.ingest(sample(100), T);
    s.ingest(sample(130), T + 30_000);
    expect(s.read(T + 30_000).state).toBe('live_reported');
    s.ingest({ result: { games: [] } }, T + 60_000);
    expect(s.read(T + 60_000).state).toBe('none');
    s.ingest(sample(190), T + 90_000);
    s.ingest(sample(220), T + 120_000);
    expect(s.read(T + 120_000).state).toBe('live_reported');
    s.fail();
    expect(s.read(T + 120_001).state).toBe('unknown');
    s.ingest(sample(250), T + 150_000);
    expect(s.read(T + 150_000).state).toBe('unknown');
    s.ingest(sample(280), T + 180_000);
    expect(s.read(T + 180_000).state).toBe('live_reported');
  });
  test('needs two distinct observations, a positive advancing clock, and a valid league', () => {
    const s = createSignal();
    s.ingest(sample(100), T); expect(s.read(T).state).toBe('unknown');
    s.ingest(sample(130), T + 30_000); expect(s.read(T + 30_000).state).toBe('live_reported');
    s.ingest(sample(130), T + 60_000); expect(s.read(T + 60_000).state).toBe('none');
    s.ingest(sample(160, 123, 0), T + 90_000); expect(s.read(T + 90_000).state).toBe('none');
  });
  test('unknown for errors, invalid data, expired results, and missing baseline', () => {
    const s = createSignal(); s.ingest(sample(100), T); s.ingest(sample(130), T + 30_000);
    expect(s.read(T + 30_000 + TTL_MS).state).toBe('unknown');
    s.fail(); expect(s.read(T + 31_000).state).toBe('unknown');
    s.ingest(sample(160), T + 60_000); expect(s.read(T + 60_000).state).toBe('unknown');
    s.ingest({ result: {} }, T + 90_000); expect(s.read(T + 90_000).state).toBe('unknown');
    s.ingest(sample(220), T + 120_000); expect(s.read(T + 120_000).state).toBe('unknown');
  });
  test('rejects bad IDs, duplicates, jumps, changed IDs and wrong observation intervals', () => {
    expect(readObservations({result:{games:[{match_id: Number.MAX_SAFE_INTEGER + 1, league_id: 1, scoreboard: {duration:1}}]}}).size).toBe(0);
    expect(readObservations({result:{games:[...sample(10).result.games, ...sample(20).result.games]}}).size).toBe(0);
    const s=createSignal(); s.ingest(sample(10),T); s.ingest(sample(1000),T+30_000); expect(s.read(T+30_000).state).toBe('none');
    s.ingest(sample(1030, 456),T+60_000); expect(s.read(T+60_000).state).toBe('none');
    s.ingest(sample(1060, 456),T+61_000); expect(s.read(T+61_000).state).toBe('unknown');
  });
});
