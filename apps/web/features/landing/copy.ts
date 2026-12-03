/* LANDING-01B · every word the page says, in one place. English first (same decision as Landing V0).
   Honest by construction: no "AI-powered", no "best pick", no rank promises — FORBIDDEN_CLAIMS is
   enforced against the rendered text by Landing01B.test.tsx. */

import type { LiveLabels, ShowcaseCopy } from "@/features/esports-live";

export const CTA_LABEL = "Sign in with Steam";

export const HERO = {
  eyebrow: "Draft coach for Dota 2",
  headlineLead: "Draft data in.",
  headlineAccent: "Your next call out.",
  sub: "GG Copilot reads your draft and shows one call, with the evidence beside it.",
  secondary: "Watch a draft play out",
  reassurance: "Private beta: you sign in with your Steam account.",
  illustrative: "Illustrative draft",
} as const;

export const NAV_LINKS = [
  { href: "#memory", label: "Memory" },
  { href: "#counterfactual", label: "For you" },
  { href: "#proposition", label: "What you get" },
  { href: "#live", label: "LIVE" },
] as const;

/** The bridge from the Hero's one call to the Memory Strip. The strip's own words stay in its scenes. */
export const MEMORY = {
  kicker: "After the draft",
  title: "The call is made. GG Copilot keeps it.",
} as const;

/** The payoff of the Memory Strip: the same draft, read by an aggregate and then through the player's model. Fixture copy. */
export const COUNTERFACTUAL = {
  kicker: "With your model",
  title: "The same draft, read for you.",
  illustrative: "Illustrative draft. The readings show how the product explains a change, not a promise about any game.",
  modes: { generic: "Generic meta", mixed: "Generic meta + your model", personal: "For you" },
  model: { kicker: "Your player model", idle: "Not read by generic meta.", active: "Read for this draft." },
  stages: {
    generic: { kicker: "Generic meta", line: "Good for this draft.", note: "What a strong aggregate would tell anyone in this spot." },
    context: { kicker: "Your model joins", line: "Now it knows who is drafting.", note: "What GG Copilot kept about how you play, applied to this draft." },
    reinterpret: { kicker: "Same evidence, read again", line: "The lane that looked like a risk has your games behind it.", note: "Viper is the same Viper. What it means for you is not." },
    reorder: { kicker: "The order moves", line: "One call gains evidence that holds.", note: "The others have none of yours behind them." },
    personal: { kicker: "For you", line: "Good for this draft. Better for how you play.", note: "Puck, with its condition in view." },
  },
} as const;

/** The block after the Counterfactual: what the visitor gets while drafting. The live stage is the proof; the rules say it in words. */
export const PROPOSITION = {
  kicker: "What you get",
  title: "One call, with the reasons beside it.",
  lede: "A draft played out in four moments. Step through it, or let it run once.",
  replay: "Replay",
  stepperLabel: "Draft moments",
  pointsLabel: "What GG Copilot does",
  illustrative: "Illustrative draft. The numbers show how the product reads a draft, not a promise about any game.",
  points: [
    { id: "reads", title: "Reads the draft and you", body: "Bans, picks, who is revealed, the position you are filling and how you have played." },
    { id: "ranks", title: "Shows three calls", body: "Each one with the signals that put it there: counter, synergy, position." },
    { id: "honest", title: "Says when it is unsure", body: "With thin evidence it shows a neutral starting view and marks it as one." },
  ],
} as const;

/** GG Copilot LIVE, the companion product: one block after the Coach story, before the close. It never takes the Coach's
 *  place: no ActionPrimary, a quiet link. The match on its stage is synthetic and says so. */
export const LIVE_SECTION = {
  kicker: "Also from GG Copilot",
  title: "GG Copilot LIVE: pro Dota 2, while it is played.",
  lede: "Score, maps and the full draft of each pro series in one view, with the source of every figure in sight.",
} as const;

export const LIVE_SHOWCASE: ShowcaseCopy = {
  wordmark: "GG Copilot",
  product: "LIVE",
  points: ["Live series with picks and bans", "Schedule and tournaments", "Results with their source"],
  cta: "Explore GG Copilot LIVE",
  demoPill: "DEMO · SYNTHETIC DATA",
  demoNote: "Example series: teams, tournament and score are made up. It shows how LIVE reads a series, not a real match.",
  availability: "LIVE is part of the private beta: you sign in with your Steam account to open it. It is not public yet.",
  loading: "Loading an example series…",
  emptyTitle: "No series to show right now",
  emptyHint: "When a series is live or scheduled it will appear here.",
};

export const LIVE_SHOWCASE_LABELS: LiveLabels = {
  toneText: { live: "LIVE", unconfirmed: "IN GAME · UNCONFIRMED", demo: "LIVE · EXAMPLE" },
  toneLabel: {
    live: "Live match",
    unconfirmed: "Match seen in game, not confirmed",
    demo: "Example of a live match with synthetic data, not a real match",
  },
  kindText: { live: "Series in progress", upcoming: "Next series", result: "Latest result" },
  tbd: "TBD",
  versus: "vs",
  scoreLabel: (a, b) => `Score ${a} to ${b}`,
  mapsLabel: "Maps in the series",
  mapWord: "Map",
  mapWon: (n, team) => `Map ${n}: won by ${team}`,
  mapLive: (n) => `Map ${n}: live`,
  mapUnconfirmed: (n) => `Map ${n}: seen in game, unconfirmed`,
  mapPending: (n) => `Map ${n}: pending`,
  mapNoData: (n) => `Map ${n}: no data`,
  picksLabel: "Picks in this game",
  picksOf: (team) => `Picks by ${team}`,
  matchLabel: (kind, a, b) => `${kind}: ${a} against ${b}`,
  scheduleTbc: "Time to be confirmed",
};

/** The closing block. The door in is the real one: Steam sign-in. Without an invitation, the waitlist is one link away. */
export const ENTRY = {
  kicker: "Private beta",
  title: "Take it into your next draft.",
  lede: "GG Copilot sees the draft, remembers how you play and shows why a call moved. You sign in with your Steam account: your pool and your teams are saved to it.",
  note: "Access is by invitation while the beta lasts.",
  waitlist: "Not invited yet? Join the waitlist",
} as const;

export const FOOTER = {
  notAffiliated: "GG Copilot is an independent project, not affiliated with or endorsed by Valve.",
} as const;

/** Claims the landing must never make. Enforced against rendered text by test. */
export const FORBIDDEN_CLAIMS: readonly RegExp[] = [
  /ai[- ]powered/i,
  /\bbest pick/i,
  /\boptimal/i,
  /guarantee/i,
  /\bclimb/i,
  /rank gains?/i,
  /\bmmr\b/i,
  /dota\s*plus/i,
  /grows with you/i,
  /automatic(ally)?\s+(ranked\s+)?captur/i,
  /\bthousands of players\b/i,
  /\btrusted by\b/i,
];
