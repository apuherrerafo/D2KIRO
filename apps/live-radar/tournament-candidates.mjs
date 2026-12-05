// Research-only candidates: never treat names or numerical similarity as proof of identity.
function normalize(value) {
  return typeof value === 'string' ? value.normalize('NFKD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ') : '';
}

export function findTournamentCandidates(fixture, radarLeagues) {
  const league = normalize(fixture?.leagueName);
  const series = normalize(fixture?.seriesName);
  const stage = normalize(fixture?.stageName);
  if (/\b(qualifier|qualifiers|qualification|qualifying)\b/.test(`${series} ${stage}`)) return { status: 'unmatched', candidates: [], reason: 'qualifier_not_comparable' };
  const season = /\bseason\s+(\d{1,3})\b/.exec(series)?.[1];
  if (!league || !season || !Array.isArray(radarLeagues)) return { status: 'unmatched', candidates: [], reason: 'missing_event_or_season' };
  const expected = `${league} season ${Number(season)}`;
  const candidates = radarLeagues.filter((entry) => entry && Number.isSafeInteger(entry.leagueId) && entry.leagueId > 0 && entry.classification === 'professional' && normalize(entry.name) === expected)
    .map((entry) => ({ leagueId: entry.leagueId, name: entry.name, evidence: ['exact_event_and_season_name'], classificationBasis: entry.basis }));
  return { status: candidates.length === 0 ? 'unmatched' : candidates.length === 1 ? 'candidate' : 'ambiguous', candidates, reason: candidates.length ? 'name_is_not_identity_proof' : 'no_exact_match' };
}
