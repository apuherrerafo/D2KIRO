// Local research only: compares catalogue names; never writes associations or exposes secrets.
import { findTournamentCandidates } from './tournament-candidates.mjs';

const key = process.env.PANDASCORE_API_KEY;
if (!key) { console.error('PandaScore credential unavailable'); process.exit(1); }
try {
  const [pandaResponse, odResponse, radarResponse] = await Promise.all([
    fetch('https://api.pandascore.co/dota2/matches/upcoming?per_page=100&sort=begin_at', { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15_000), redirect:'error' }),
    fetch('https://api.opendota.com/api/leagues', { signal: AbortSignal.timeout(15_000), redirect:'error' }),
    fetch('http://127.0.0.1:3221/leagues', { signal: AbortSignal.timeout(5000), redirect:'error' }),
  ]);
  if (!pandaResponse.ok || !odResponse.ok || !radarResponse.ok) throw new Error('source_unavailable');
  const [fixtures, leagues, radar] = await Promise.all([pandaResponse.json(), odResponse.json(), radarResponse.json()]);
  if (!Array.isArray(fixtures) || !Array.isArray(leagues) || !Array.isArray(radar.leagues) || !radar.sources?.opendota?.usable) throw new Error('invalid_data');
  const names = new Map(leagues.filter((row) => Number.isSafeInteger(row.leagueid) && typeof row.name === 'string').map((row) => [row.leagueid, row.name]));
  const records = radar.leagues.map((row) => ({...row, name:names.get(row.leagueId)}));
  const editions = new Map();
  for (const item of fixtures) {
    if (typeof item?.league?.name !== 'string' || typeof item?.serie?.full_name !== 'string') continue;
    const fixture = {leagueName:item.league.name, seriesName:item.serie.full_name, stageName:typeof item?.tournament?.name === 'string' ? item.tournament.name : ''};
    editions.set(`${fixture.leagueName}\0${fixture.seriesName}\0${fixture.stageName}`, fixture);
  }
  const results = [...editions.values()].map((fixture) => ({...fixture,...findTournamentCandidates(fixture, records)}));
  const counts = {candidate:0,ambiguous:0,unmatched:0};
  for (const row of results) counts[row.status]++;
  console.log(JSON.stringify({providerFixtures:fixtures.length, editions:results.length, counts, candidates:results.filter((r) => r.status === 'candidate').map(({leagueName,seriesName,candidates}) => ({leagueName,seriesName,leagueId:candidates[0].leagueId,radarName:candidates[0].name})), verified:0}));
} catch { console.error('Research sources unavailable or invalid'); process.exitCode = 1; }
