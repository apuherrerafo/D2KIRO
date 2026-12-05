import { describe, expect, test } from 'bun:test';
import { classifyLeague, createRadar, parseCatalog } from './radar.mjs';

describe('independent local radar', () => {
  test('classification preserves unknown, disagreement and fallback', () => {
    const valve = new Map([[1, {tier: 2}], [2, {tier: 1}], [3, {tier: 0}]]);
    const od = new Map([[1, {tier:'amateur'}], [2, {tier:'premium'}], [3, {tier:'premium'}], [4, {tier:'professional'}]]);
    expect(classifyLeague(1, valve, od)).toEqual({classification:'pending',basis:'discrepancy'});
    expect(classifyLeague(2, valve, od).classification).toBe('pending');
    expect(classifyLeague(3, valve, od).basis).toBe('unclassified_tier');
    expect(classifyLeague(4, valve, od).basis).toBe('unknown_league');
    expect(classifyLeague(4, null, od)).toEqual({classification:'professional',basis:'opendota_fallback'});
    expect(classifyLeague(9, null, null).basis).toBe('no_catalog');
  });
  test('rejects repeated IDs and broken, truncated or shrinking catalogues', () => {
    expect(() => parseCatalog('valve', {infos:[{league_id:1,tier:2},{league_id:1,tier:2}]}, 0, 1)).toThrow();
    expect(() => parseCatalog('valve', {}, 0, 1)).toThrow();
    expect(() => parseCatalog('valve', {infos:[{league_id:1,tier:2}]}, 3, 1)).toThrow();
    expect(parseCatalog('valve', {infos:[{league_id:1,tier:2}]}, 0, 1).size).toBe(1);
  });
  test('a successful HTTP response containing null is an invalid catalogue, not an empty one', async () => {
    const r = createRadar({ now: () => 10_000, minEntries: 1, fetchCatalog: async kind => kind === 'valve' ? null : [{ leagueid: 1, tier: 'professional' }] });
    await r.refresh();
    expect(r.project().sources.valve.lastFailure).toBe('invalid_catalog');
    expect(r.project().sources.valve.usable).toBe(false);
    expect(r.project().counts.professional).toBe(1);
  });
  test('expired catalogues cease to classify and errors do not fabricate matches', async () => {
    let clock = 1_000; let failing = false;
    const r = createRadar({now: () => clock, minEntries: 1, fetchCatalog: async kind => {
      if (failing) throw new Error('offline');
      return kind === 'valve' ? {infos:[{league_id:1,tier:2}]} : [{leagueid:1,tier:'professional'}];
    }});
    await r.refresh(); expect(r.project().counts.professional).toBe(1);
    failing = true; clock += 2 * 60 * 60_000; await r.refresh();
    expect(r.project().sources.valve.usable).toBe(false);
    expect(r.project().sources.valve.lastFailure).toBe('network_or_invalid_json');
    expect(r.project().counts.professional).toBe(1); // OpenDota fallback.
    clock += 24 * 60 * 60_000; expect(r.project().sources.opendota.usable).toBe(false);
    expect(r.project().counts.professional).toBe(0);
    expect(r.project().matches).toBe('unavailable');
    expect(r.project().broadcasts).toBe('unavailable');
  });
});
