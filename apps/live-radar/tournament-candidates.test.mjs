import { describe, expect, test } from 'bun:test';
import { findTournamentCandidates } from './tournament-candidates.mjs';

const event = { leagueName: 'DreamLeague', seriesName: 'Season 30 2026' };
const league = { leagueId: 20635, name: 'DreamLeague Season 30', classification: 'professional', basis: 'opendota_fallback' };
describe('research-only tournament candidates', () => {
  test('event and edition yield only a candidate, never verification', () => {
    expect(findTournamentCandidates(event, [league]).status).toBe('candidate');
    expect(findTournamentCandidates(event, [league]).reason).toBe('name_is_not_identity_proof');
  });
  test('different editions, qualifiers and amateur leagues cannot match', () => {
    for (const name of ['DreamLeague Season 29', 'DreamLeague Season 30 Qualifiers', 'DreamLeague Division 2 Season 30']) expect(findTournamentCandidates(event, [{...league, name}]).status).toBe('unmatched');
    expect(findTournamentCandidates(event, [{...league, classification:'pending'}]).status).toBe('unmatched');
    expect(findTournamentCandidates({...event, stageName:'Closed Qualifiers'}, [league]).status).toBe('unmatched');
  });
  test('duplicate names stay ambiguous and missing edition stays unknown', () => {
    expect(findTournamentCandidates(event, [league, {...league, leagueId: 123}]).status).toBe('ambiguous');
    expect(findTournamentCandidates({leagueName:'DreamLeague',seriesName:'2026'}, [league]).status).toBe('unmatched');
  });
});
