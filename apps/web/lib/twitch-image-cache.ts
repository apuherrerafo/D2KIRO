type TwitchImage = { bytes: Uint8Array<ArrayBuffer>; type: string };

export function createTwitchImageCache(clock: () => number = Date.now) {
  const entries = new Map<string, { expires: number; pending: boolean; promise: Promise<TwitchImage> }>();
  return {
    get(key: string, ttl: number, load: () => Promise<TwitchImage>): Promise<TwitchImage> {
      const now = clock();
      for (const [name, entry] of entries) if (entry.expires <= now) entries.delete(name);
      const existing = entries.get(key);
      if (existing) return existing.promise;
      if (entries.size >= 8) {
        const oldest = [...entries].find(([, item]) => !item.pending);
        if (!oldest) return Promise.reject(new Error("image cache full"));
        entries.delete(oldest[0]);
      }
      const entry = { expires: Number.POSITIVE_INFINITY, pending: true, promise: Promise.resolve(null as unknown as TwitchImage) };
      entry.promise = Promise.resolve().then(load).then(value => { entry.pending = false; entry.expires = clock() + ttl; return value; }, error => { entry.pending = false; entry.expires = clock() + 5000; throw error; });
      entries.set(key, entry);
      return entry.promise;
    },
  };
}

export const twitchImageCache = createTwitchImageCache();
