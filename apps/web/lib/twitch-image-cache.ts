type TwitchImage = { bytes: Uint8Array<ArrayBuffer>; type: string };

export function createTwitchImageCache() {
  const entries = new Map<string, { expires: number; promise: Promise<TwitchImage> }>();
  return {
    get(key: string, ttl: number, load: () => Promise<TwitchImage>): Promise<TwitchImage> {
      const now = Date.now();
      for (const [name, entry] of entries) if (entry.expires <= now) entries.delete(name);
      const existing = entries.get(key);
      if (existing) return existing.promise;
      if (entries.size >= 8) return Promise.reject(new Error("image cache full"));
      const entry = { expires: Number.POSITIVE_INFINITY, promise: Promise.resolve(null as unknown as TwitchImage) };
      entry.promise = Promise.resolve().then(load).then(value => { entry.expires = Date.now() + ttl; return value; }, error => { entries.delete(key); throw error; });
      entries.set(key, entry);
      return entry.promise;
    },
  };
}

export const twitchImageCache = createTwitchImageCache();
