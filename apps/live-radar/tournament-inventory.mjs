// Observes PandaScore's validated discovery snapshot; does not infer cross-provider identities.
const TTL = 600_000;
const positiveId = value => Number.isSafeInteger(value) && value > 0;
const safeName = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 100 && !/[\x00-\x1f\x7f]/.test(value);
export function createTournamentInventory({now = Date.now, store = null} = {}) {
  let observedAt = null, current = new Map(), valid = false;
  if (store) {
    const saved = store.load();
    if (saved.length <= 500) for (const item of saved) {
      const stamp=Date.parse(item.firstSeenAt);
      if (/^[1-9]\d{0,14}:[1-9]\d{0,14}:[1-9]\d{0,14}$/.test(item.id) && Number.isFinite(stamp) && stamp <= now()) current.set(item.id,{firstSeenAt:new Date(stamp).toISOString()});
    }
  }
  function observe(snapshot) {
    const time = now();
    const acquired = typeof snapshot?.acquiredAt === 'string' ? Date.parse(snapshot.acquiredAt) : NaN;
    if (snapshot?.status !== 'available' || !Number.isFinite(acquired) || acquired > time || time - acquired >= TTL || (observedAt !== null && acquired < observedAt) || !Array.isArray(snapshot.events) || snapshot.events.length > 500) {
      valid = false; return false;
    }
    const next = new Map();
    for (const e of snapshot.events) {
      if (!e || ![e.leagueId,e.seriesId,e.stageId].every(positiveId) || ![e.league,e.series,e.stage].every(safeName) || !Number.isSafeInteger(e.fixtures) || e.fixtures < 1 || e.fixtures > 500 || e.providerIntegrity !== 'consistent') { valid = false; return false; }
      const key = `${e.leagueId}:${e.seriesId}:${e.stageId}`;
      if (next.has(key)) { valid = false; return false; }
      next.set(key, {leagueId:e.leagueId,seriesId:e.seriesId,stageId:e.stageId,league:e.league.trim(),series:e.series.trim(),stage:e.stage.trim(),fixtures:e.fixtures,firstSeenAt:current.get(key)?.firstSeenAt ?? snapshot.acquiredAt,lastSeenAt:snapshot.acquiredAt});
    }
    try { if (store) {
      store.save([...next].map(([id, value])=>({id, firstSeenAt:value.firstSeenAt})), snapshot.acquiredAt);
      for (const saved of store.load()) if (next.has(saved.id)) next.get(saved.id).firstSeenAt = saved.firstSeenAt;
    } }
    catch { valid = false; return false; }
    current = next; observedAt = acquired; valid = true; return true;
  }
  function project() {
    const time=now();
    if (!valid || observedAt === null || time < observedAt || time - observedAt >= TTL) return {status:'unavailable',source:'pandascore',acquiredAt:null,events:[]};
    return {status:'available',source:'pandascore',acquiredAt:new Date(observedAt).toISOString(),events:[...current.values()]};
  }
  return {observe,project};
}
