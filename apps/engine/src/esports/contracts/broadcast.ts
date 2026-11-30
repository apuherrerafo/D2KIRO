// Transmisión de una serie. Tener una URL no certifica reproducción ni permisos de embed.
export type BroadcastPlatform = "twitch" | "youtube" | "other";

export interface Broadcast {
  readonly url: string;
  readonly embedUrl?: string;
  // Sólo cuando la plataforma es identificable.
  readonly platform?: BroadcastPlatform;
  readonly language?: string;
  readonly official?: boolean;
  readonly main?: boolean;
}
