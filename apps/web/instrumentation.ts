/** Runs once per Next server instance; maintenance stays disabled unless explicitly configured. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { startWaitlistMaintenance } = await import("./lib/waitlist-maintenance");
  startWaitlistMaintenance();
}
