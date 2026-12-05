// Checks only internal PandaScore references. It cannot establish identity with Steam or another provider.
export function checkProviderIntegrity(row) {
  const ids = [row?.league?.id, row?.serie?.id, row?.tournament?.id, row?.serie?.league_id, row?.tournament?.league_id, row?.tournament?.serie_id, row?.videogame?.id];
  if (!ids.every(id => Number.isSafeInteger(id) && id > 0) || typeof row?.videogame?.slug !== 'string') return 'incomplete';
  if (row.videogame.id !== 4 || row.videogame.slug !== 'dota-2' || row.serie.league_id !== row.league.id || row.tournament.league_id !== row.league.id || row.tournament.serie_id !== row.serie.id) return 'conflict';
  return 'consistent';
}
