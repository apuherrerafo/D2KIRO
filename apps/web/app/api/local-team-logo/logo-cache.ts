type Logo = { bytes: Uint8Array<ArrayBuffer>; type: string };
const MAX_ENTRIES = 128;
const TTL_MS = 60 * 60 * 1000;

export function createLogoCache(load: (url: string) => Promise<Logo>, clock: () => number = Date.now) {
  const cache = new Map<string, { image: Logo; expires: number }>();
  const pending = new Map<string, Promise<Logo>>();
  return { async get(url: string): Promise<Logo> {
    const saved = cache.get(url);
    if (saved && saved.expires > clock()) { cache.delete(url); cache.set(url, saved); return saved.image; }
    cache.delete(url);
    const existing = pending.get(url);
    if (existing) return existing;
    const promise = load(url).then(image => {
      if (cache.size >= MAX_ENTRIES) { const first = cache.keys().next().value; if (first !== undefined) cache.delete(first); }
      cache.set(url, { image, expires: clock() + TTL_MS });
      return image;
    }).finally(() => pending.delete(url));
    pending.set(url, promise);
    return promise;
  } };
}
