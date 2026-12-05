// These are already validated, expiring projections, never raw provider responses.
const unavailable = () => ({status:'unavailable', acquiredAt:null, matches:[], broadcasts:'unavailable', selectedSource:null});
function usable(source, now) {
  const acquired = typeof source?.acquiredAt === 'string' ? Date.parse(source.acquiredAt) : NaN;
  return source?.status === 'available' && Number.isFinite(acquired) && acquired <= now && now - acquired < 600_000 && Array.isArray(source.matches) && source.matches.length <= 500;
}
export function selectCalendar(primary, fallback, now = Date.now()) {
  if (usable(primary, now)) return {...primary, selectedSource:'primary'};
  if (usable(fallback, now)) return {...fallback, selectedSource:'fallback'};
  return unavailable();
}
