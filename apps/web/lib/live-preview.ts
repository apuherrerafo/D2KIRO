export function isLivePreviewEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NODE_ENV === "development" || (env.GGCOPILOT_STAGING_LIVE === "1" && env.RAILWAY_ENVIRONMENT_NAME === "staging");
}
