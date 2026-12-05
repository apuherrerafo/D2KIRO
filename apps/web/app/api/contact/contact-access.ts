import { isLivePreviewEnabled } from "@/lib/live-preview";

export function isContactOriginAllowed(origin: string, env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.NODE_ENV === "development") return origin === "http://localhost:3216" || origin === "http://127.0.0.1:3216";
  return isLivePreviewEnabled(env) && origin === "https://ggcopilot-live-isolated-staging.up.railway.app";
}
