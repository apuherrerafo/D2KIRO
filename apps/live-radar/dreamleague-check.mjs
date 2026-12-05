// Local-only research rule for DreamLeague 30. Never confirms what a stream displays.
const LEAGUE = 20635;
const MAX_AGE = 90_000;
function clocks(snapshot, now) {
  if (!snapshot || !Number.isSafeInteger(snapshot.at) || snapshot.at > now || now - snapshot.at >= MAX_AGE || !Array.isArray(snapshot.games) || snapshot.games.length > 10000) return null;
  const result=new Map();
  for (const g of snapshot.games) {
    if (!g || !Number.isSafeInteger(g.league_id) || g.league_id<=0) return null;
    if (g?.league_id !== LEAGUE) continue;
    if (typeof g.match_id !== 'string' || !/^[1-9]\d{0,19}$/.test(g.match_id) || !Number.isFinite(g.time) || g.time < 0 || result.has(g.match_id)) return null;
    result.set(g.match_id,g.time);
  }
  return result;
}
export function checkDreamleague({previous,current,channel,now}) {
  let match='unknown', stream='unknown';
  const old=clocks(previous,now), latest=clocks(current,now);
  const gap=current?.at-previous?.at;
  if (old && latest && gap>=15_000 && gap<=60_000) {
    if (latest.size===0) match='none';
    else for (const [id,time] of latest) {
      const before=old.get(id);
      if (before!==undefined && time>0 && time>before && time-before<=gap/1000+60) {match='reported'; break;}
    }
  }
  if (channel && Number.isSafeInteger(channel.observedAt) && channel.observedAt<=now && now-channel.observedAt<MAX_AGE && channel.login==='esl_dota2' && typeof channel.live==='boolean') {
    if (!channel.live) stream='offline';
    else if (typeof channel.title==='string' && channel.title.length>0 && channel.title.length<=500) {
      stream=/\b(highlights?|replays?|vods?)\b/i.test(channel.title) ? 'excluded' : 'candidate';
    }
  }
  return {match,channel:stream,matchStream:'unverified'};
}
