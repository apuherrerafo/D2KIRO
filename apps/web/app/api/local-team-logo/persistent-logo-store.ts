import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { safeCalendarLogo } from "@/features/landing/components/public-calendar";

type Logo = { bytes: Uint8Array<ArrayBuffer>; type: string };
const TTL = 7 * 24 * 60 * 60 * 1000;
const TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

export function createPersistentLogoLoader(dir: string, download: (url: string) => Promise<Logo>) {
  return async (url: string): Promise<Logo> => {
    const safe = safeCalendarLogo(url);
    const team = safe && new URL(safe).pathname.match(/^\/images\/team\/image\/(\d+)\//)?.[1];
    if (!safe || !team) throw new Error("invalid logo URL");
    const hash = createHash("sha256").update(safe).digest("hex");
    const path = join(dir, `${team}-${hash}.json`);
    try {
      const info = await stat(path);
      if (info.size <= 1_400_000 && Date.now() - info.mtimeMs < TTL) {
        const saved: unknown = JSON.parse(await readFile(path, "utf8"));
        if (saved && typeof saved === "object" && "type" in saved && "data" in saved && typeof saved.type === "string" && TYPES.has(saved.type) && typeof saved.data === "string") {
          const bytes = Uint8Array.from(Buffer.from(saved.data, "base64"));
          if (bytes.length > 0 && bytes.length <= 1_000_000) return { bytes, type: saved.type };
        }
      }
    } catch { /* Cache miss; fetch the validated source. */ }
    const image = await download(safe);
    if (!TYPES.has(image.type) || image.bytes.length === 0 || image.bytes.length > 1_000_000) throw new Error("invalid image");
    const temporary = `${path}.${randomUUID()}.tmp`;
    try {
      await mkdir(dir, { recursive: true });
      await writeFile(temporary, JSON.stringify({ type: image.type, data: Buffer.from(image.bytes).toString("base64") }), { flag: "wx" });
      await rename(temporary, path);
    } catch { await rm(temporary, { force: true }).catch(() => {}); }
    return image;
  };
}
