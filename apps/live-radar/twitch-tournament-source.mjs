// Research signal only. A Twitch title reports an event; it does not prove the video content or a specific match.
const ID = /^[1-9]\d{0,24}$/;
const CHANNEL = /^[a-z0-9_]{4,25}$/;
const EVENT = /\bdream\s*league\b/i;
const SEASON = /\b(?:s(?:eason)?\s*)30\b/i;
const REPLAY = /\b(?:highlights?|replays?|reruns?|rebroadcasts?|vods?)\b/i;

export function projectTwitchTournament(body, channels, now) {
  if (!body || !Array.isArray(body.data) || body.data.length > channels.length || !Number.isFinite(now)) throw Error('invalid_observation');
  const permitted = new Set(channels);
  const seen = new Set();
  const result = [];
  for (const row of body.data) {
    if (!row || typeof row !== 'object' || typeof row.user_login !== 'string' || !CHANNEL.test(row.user_login) || !permitted.has(row.user_login) || seen.has(row.user_login) || typeof row.id !== 'string' || !ID.test(row.id) || typeof row.type !== 'string' || typeof row.game_id !== 'string' || typeof row.title !== 'string' || row.title.length > 500 || typeof row.started_at !== 'string') throw Error('invalid_observation');
    seen.add(row.user_login);
    const start = Date.parse(row.started_at);
    if (!Number.isFinite(start)) throw Error('invalid_observation');
    if (row.type !== 'live' || row.game_id !== '29595' || start > now || !EVENT.test(row.title) || !SEASON.test(row.title) || REPLAY.test(row.title)) continue;
    result.push({ channel: row.user_login, streamId: row.id, startedAt: new Date(start).toISOString() });
  }
  return result.sort((a, b) => channels.indexOf(a.channel) - channels.indexOf(b.channel));
}

async function boundedJson(response) {
  if (!response.ok || !response.body) throw Error(response.status === 429 ? 'rate_limited' : 'upstream_error');
  const reader = response.body.getReader();
  let size = 0, text = '';
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 32_768) { await reader.cancel(); throw Error('too_large'); }
    text += decoder.decode(value, { stream: true });
  }
  return JSON.parse(text + decoder.decode());
}

export function createTwitchTournamentSource({ channels, clientId, clientSecret, fetchImpl = fetch, clock = Date.now }) {
  if (!Array.isArray(channels) || channels.length < 1 || channels.length > 5 || new Set(channels).size !== channels.length || channels.some(c => typeof c !== 'string' || !CHANNEL.test(c))) throw Error('invalid_channels');
  let token = null, tokenUntil = 0, cached = null, cacheUntil = 0, pending = null;
  let profileCache = null, profileUntil = 0, profilePending = null;
  async function refresh() {
    const startedAt = clock();
    if (!clientId || !clientSecret) return { state: 'unknown', channels: [] };
    try {
      if (!token || startedAt >= tokenUntil) {
        const auth = await boundedJson(await fetchImpl('https://id.twitch.tv/oauth2/token', {
          method: 'POST', redirect: 'error', signal: AbortSignal.timeout(5000),
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, grant_type: 'client_credentials' }),
        }));
        if (typeof auth.access_token !== 'string' || !auth.access_token || auth.access_token.length > 4096 || !Number.isFinite(auth.expires_in) || auth.expires_in <= 60) throw Error('invalid_token');
        token = auth.access_token;
        tokenUntil = startedAt + Math.min(auth.expires_in - 60, 3600) * 1000;
      }
      const url = new URL('https://api.twitch.tv/helix/streams');
      for (const channel of channels) url.searchParams.append('user_login', channel);
      const response = await fetchImpl(url, { redirect: 'error', signal: AbortSignal.timeout(5000), headers: { Authorization: `Bearer ${token}`, 'Client-Id': clientId } });
      if (response.status === 401) { token = null; tokenUntil = 0; }
      const entries = projectTwitchTournament(await boundedJson(response), channels, startedAt);
      return { state: entries.length ? 'reported' : 'none', observedAt: new Date(startedAt).toISOString(), expiresAt: new Date(startedAt + 60_000).toISOString(), channels: entries };
    } catch (error) {
      if (error instanceof Error && error.message === 'rate_limited') cacheUntil = clock() + 60_000;
      return { state: 'unknown', channels: [] };
    }
  }
  async function observe() {
      if (cached && clock() < cacheUntil) return cached;
      pending ??= refresh().then(result => {
        cached = result;
        cacheUntil = Math.max(cacheUntil, clock() + (result.state === 'unknown' ? 10_000 : 30_000));
        return result;
      }).finally(() => { pending = null; });
      return pending;
  }
  return {
    observe,
    async profiles() {
      if (profileCache && clock() < profileUntil) return profileCache;
      profilePending ??= (async () => {
        await observe();
        if (!token) return { state: 'unknown', profiles: [] };
        try {
          const url = new URL('https://api.twitch.tv/helix/users');
          for (const channel of channels) url.searchParams.append('login', channel);
          const response = await fetchImpl(url, { redirect: 'error', signal: AbortSignal.timeout(5000), headers: { Authorization: `Bearer ${token}`, 'Client-Id': clientId } });
          const body = await boundedJson(response);
          if (!Array.isArray(body.data) || body.data.length > channels.length) throw Error('invalid_profiles');
          const seen = new Set();
          const profiles = body.data.map(row => {
            if (!row || !channels.includes(row.login) || seen.has(row.login) || typeof row.profile_image_url !== 'string') throw Error('invalid_profiles');
            seen.add(row.login);
            const image = new URL(row.profile_image_url);
            if (image.protocol !== 'https:' || image.host !== 'static-cdn.jtvnw.net' || image.username || image.password || image.search || image.hash || !/^\/jtv_user_pictures\/[a-zA-Z0-9_-]+-profile_image-\d+x\d+\.(?:png|jpe?g)$/i.test(image.pathname)) throw Error('invalid_profiles');
            return { channel: row.login, image: image.href };
          });
          profileCache = { state: 'reported', profiles };
          profileUntil = clock() + 6 * 60 * 60 * 1000;
          return profileCache;
        } catch { profileUntil = clock() + 60_000; profileCache = { state: 'unknown', profiles: [] }; return profileCache; }
      })().finally(() => { profilePending = null; });
      return profilePending;
    },
  };
}
