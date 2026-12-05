export type TwitchStatus = "unknown" | "offline" | "excluded" | "candidate";

// A candidate is only an active Dota channel, never a verified match or broadcast.
export function classifyTwitchStream(value: unknown): TwitchStatus {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "unknown";
  const data = (value as Record<string, unknown>).data;
  if (!Array.isArray(data) || data.length > 1) return "unknown";
  if (data.length === 0) return "offline";
  const stream = data[0];
  if (!stream || typeof stream !== "object" || Array.isArray(stream)) return "unknown";
  if (stream.user_login !== "esl_dota2" || stream.type !== "live" || typeof stream.game_id !== "string" || typeof stream.title !== "string" || !stream.title.trim() || stream.title.length > 500) return "unknown";
  if (stream.game_id !== "29595" || /\b(highlights?|replays?|vods?)\b/i.test(stream.title)) return "excluded";
  return "candidate";
}
