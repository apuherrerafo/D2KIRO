// ggcopilot LIVE · fixture SINTÉTICO. Equipos, torneos, jugadores y resultados son ficticios. Es la única fuente de datos
// de LIVE en este repo hasta que exista una fuente real certificada; todo lo que se dibuja desde aquí lleva el rótulo
// «datos sintéticos». Los nombres de héroe son reales (los retratos salen del catálogo canónico del producto).
import type { BestOf, DraftStep, LiveSnapshot, MapDetail, PlayerLine, ReviewNote, Series, SeriesFlag, SideIndex, SourceRef, Team, Tournament, Verification } from "./types";

export const SYNTHETIC_NOW_ISO = "2026-12-05T16:00:00Z";

function team(id: string, name: string, tag: string): Team {
  return { id, name, tag };
}

export const TEAMS = {
  aurora: team("aurora", "Aurora", "AUR"),
  borealis: team("borealis", "Borealis", "BOR"),
  cinder: team("cinder", "Cinder", "CIN"),
  drift: team("drift", "Drift", "DRF"),
  ember: team("ember", "Ember", "EMB"),
  falcon: team("falcon", "Falcon", "FAL"),
  gale: team("gale", "Gale", "GAL"),
  harbor: team("harbor", "Harbor", "HAR"),
  ignis: team("ignis", "Ignis", "IGN"),
  nebula: team("nebula", "Nebula Gaming", "NEB"),
  zephyr: team("zephyr", "Zephyr", "ZEP"),
  quartz: team("quartz", "Quartz", "QTZ"),
  academy: team("aurora-academy", "Aurora Academy", "AUA"),
} as const;

export const TOURNAMENTS: Tournament[] = [
  { id: "sm4", name: "Synthetic Masters IV" },
  { id: "sm", name: "Synthetic Masters" },
  { id: "fc", name: "Fixture Cup" },
  { id: "gtsc", name: "Gran Torneo Sin Cobertura" },
];

function src(provider: SourceRef["provider"], originalId: string): SourceRef {
  return { provider, originalId };
}

const PLAYER_NAMES = ["Nova", "Kite", "Ruan", "Sable", "Tove", "Iris", "Pax", "Dune", "Lyra", "Orin"];
const SIDES: readonly SideIndex[] = [0, 1];

function draftFrom(bans: [string[], string[]], picks: [string[], string[]]): DraftStep[] {
  const steps: DraftStep[] = [];
  let order = 1;
  const phases: ReadonlyArray<["ban" | "pick", [string[], string[]]]> = [["ban", bans], ["pick", picks]];
  for (const [action, lists] of phases) {
    const length = Math.max(lists[0].length, lists[1].length);
    for (let index = 0; index < length; index += 1) {
      for (const side of SIDES) {
        const hero = lists[side][index];
        if (hero) {
          steps.push({ order, side, action, hero });
          order += 1;
        }
      }
    }
  }
  return steps;
}

function playersFrom(picks: [string[], string[]], winner: SideIndex | null, seed: number): PlayerLine[] {
  const lines: PlayerLine[] = [];
  for (const side of SIDES) {
    picks[side].forEach((hero, index) => {
      const bonus = winner === side ? 60 : 0;
      lines.push({
        side,
        player: PLAYER_NAMES[side * 5 + index] ?? `P${index}`,
        hero,
        kills: (seed * 7 + index * 3 + side * 5) % 14,
        deaths: (seed * 5 + index * 2 + side * 3) % 9,
        assists: (seed * 3 + index * 4 + side) % 19,
        gpm: 380 + bonus + ((seed + index * 41) % 260),
        xpm: 450 + bonus + ((seed + index * 37) % 220),
        netWorth: 14000 + bonus * 60 + ((seed * 130 + index * 2300) % 16000),
      });
    });
  }
  return lines;
}

interface MapSeed {
  number: number;
  winner: SideIndex | null;
  durationSec: number | null;
  kills: [number, number] | null;
  lead: number | null;
  bans: [string[], string[]];
  picks: [string[], string[]];
  complete: boolean;
  status: MapDetail["status"];
  seed: number;
}

function mapFrom(seed: MapSeed): MapDetail {
  const hasPlayers = seed.complete && seed.status === "FINISHED";
  return {
    number: seed.number,
    status: seed.status,
    winner: seed.winner,
    durationSec: seed.durationSec,
    kills: seed.kills,
    netWorthLead: seed.lead,
    draft: draftFrom(seed.bans, seed.picks),
    draftComplete: seed.complete,
    players: hasPlayers ? playersFrom(seed.picks, seed.winner, seed.seed) : null,
  };
}

/** Mapa sin detalle: el proveedor reportó solo el resultado. */
function bareMap(number: number, winner: SideIndex, durationSec: number | null = null): MapDetail {
  return { number, status: "FINISHED", winner, durationSec, kills: null, netWorthLead: null, draft: null, draftComplete: false, players: null };
}

function pendingMap(number: number, status: MapDetail["status"] = "PENDING"): MapDetail {
  return { number, status, winner: null, durationSec: null, kills: null, netWorthLead: null, draft: null, draftComplete: false, players: null };
}

interface SeriesInput {
  id: string;
  status: Series["status"];
  t: string | null;
  a: Team | null;
  b: Team | null;
  bo: BestOf | null;
  at: string | null;
  started?: string | null;
  score?: [number, number] | null;
  currentMap?: number | null;
  clock?: number | null;
  v: Verification;
  sources: SourceRef[];
  review?: ReviewNote[];
  flags?: SeriesFlag[];
  maps?: MapDetail[];
  stream?: string | null;
}

function series(input: SeriesInput): Series {
  return {
    id: input.id,
    status: input.status,
    tournamentId: input.t,
    teams: [input.a, input.b],
    bestOf: input.bo,
    scheduledAt: input.at,
    startedAt: input.started ?? null,
    score: input.score ?? null,
    currentMap: input.currentMap ?? null,
    mapClockSec: input.clock ?? null,
    verification: input.v,
    sources: input.sources,
    review: input.review ?? [],
    flags: input.flags ?? [],
    maps: input.maps ?? [],
    streamUrl: input.stream ?? null,
    sidesKnown: false,
  };
}

const { aurora, borealis, cinder, drift, ember, falcon, gale, harbor, ignis, nebula, zephyr, quartz, academy } = TEAMS;

const LIVE_BANS: [string[], string[]] = [
  ["Terrorblade", "Medusa", "Phantom Assassin", "Tinker", "Puck", "Spectre", "Lion"],
  ["Invoker", "Faceless Void", "Chaos Knight", "Disruptor", "Pangolier", "Dazzle", "Marci"],
];

const liveMap1 = mapFrom({
  number: 1, status: "FINISHED", winner: 0, durationSec: 2412, kills: [31, 24], lead: 8200, bans: LIVE_BANS,
  picks: [["Anti-Mage", "Sniper", "Legion Commander", "Ogre Magi", "Crystal Maiden"], ["Juggernaut", "Shadow Fiend", "Mars", "Rubick", "Witch Doctor"]],
  complete: true, seed: 3,
});
const liveMap2 = mapFrom({
  number: 2, status: "LIVE", winner: null, durationSec: null, kills: [9, 7], lead: 1800, bans: LIVE_BANS,
  picks: [["Luna", "Tidehunter", "Lich"], ["Slark", "Earth Spirit"]],
  complete: false, seed: 5,
});
const doneMap1 = mapFrom({
  number: 1, status: "FINISHED", winner: 0, durationSec: 2096, kills: [38, 19], lead: 14500,
  bans: [["Terrorblade", "Timbersaw", "Void Spirit", "Hoodwink", "Snapfire", "Bane", "Oracle"], ["Storm Spirit", "Lifestealer", "Bristleback", "Weaver", "Axe", "Enigma", "Lina"]],
  picks: [["Phantom Lancer", "Leshrac", "Centaur Warrunner", "Hoodwink", "Dark Willow"], ["Drow Ranger", "Sniper", "Beastmaster", "Vengeful Spirit", "Shadow Shaman"]],
  complete: true, seed: 8,
});
const doneMap2 = mapFrom({
  number: 2, status: "FINISHED", winner: 0, durationSec: 1873, kills: [27, 22], lead: 6100,
  bans: [["Invoker", "Morphling", "Tiny", "Zeus", "Viper", "Mirana", "Batrider"], ["Juggernaut", "Troll Warlord", "Magnus", "Nyx Assassin", "Ursa", "Clockwerk", "Tusk"]],
  picks: [["Razor", "Queen of Pain", "Underlord", "Silencer", "Warlock"], ["Naga Siren", "Ember Spirit", "Dragon Knight", "Keeper of the Light", "Jakiro"]],
  complete: true, seed: 11,
});

export const SERIES: Series[] = [
  // ---- En vivo ----
  series({
    id: "s-live-1", status: "LIVE", t: "sm", a: aurora, b: borealis, bo: 3, at: "2026-12-05T15:45:00Z", started: "2026-12-05T15:48:00Z",
    score: [1, 0], currentMap: 2, clock: 1118, v: "CROSS_CONFIRMED",
    sources: [src("manual", "m-101"), src("pandascore", "601"), src("steam", "5000000001")],
    maps: [liveMap1, liveMap2, pendingMap(3)], stream: "https://streams.example.invalid/synthetic-masters/aurora-borealis",
  }),
  series({
    id: "s-live-2", status: "LIVE", t: null, a: falcon, b: harbor, bo: 3, at: "2026-12-05T15:45:00Z", started: "2026-12-05T15:48:00Z",
    score: [0, 0], currentMap: 1, clock: 704, v: "REVIEW", sources: [src("steam", "5000000004")],
    review: [{ withKey: "manual:m-201", codes: ["HARD_IDS_AND_TIME", "AMBIGUOUS_CANDIDATES"] }, { withKey: "manual:m-202", codes: ["HARD_IDS_AND_TIME", "AMBIGUOUS_CANDIDATES"] }],
    flags: ["REVIEW_PENDING"], maps: [pendingMap(1, "LIVE")],
  }),
  series({
    id: "s-live-3", status: "LIVE", t: null, a: cinder, b: drift, bo: 5, at: "2026-12-05T15:30:00Z", started: "2026-12-05T15:54:00Z",
    score: [1, 1], currentMap: 3, clock: 352, v: "REVIEW", sources: [src("steam", "5000000002")],
    review: [{ withKey: "pandascore:602", codes: ["NAME_MATCH_NOT_IDENTITY", "TOURNAMENT_NOT_CORROBORATED"] }],
    flags: ["REVIEW_PENDING"], maps: [bareMap(1, 0), bareMap(2, 1), pendingMap(3, "LIVE"), pendingMap(4), pendingMap(5)],
  }),
  series({
    id: "s-live-4", status: "LIVE", t: null, a: gale, b: ignis, bo: 1, at: "2026-12-05T15:05:00Z", started: "2026-12-05T15:05:00Z",
    score: [0, 0], currentMap: 1, clock: 3300, v: "PROVIDER_REPORTED", sources: [src("steam", "5000000005")],
    flags: ["STALE_LIVE"], maps: [pendingMap(1, "LIVE")],
  }),
  series({
    id: "s-live-5", status: "LIVE", t: null, a: null, b: null, bo: 1, at: "2026-12-05T15:56:00Z", started: "2026-12-05T15:56:00Z",
    score: [0, 0], currentMap: 1, clock: 240, v: "PROVIDER_REPORTED", sources: [src("steam", "5000000003")],
    flags: ["TEAMS_MISSING"], maps: [pendingMap(1, "LIVE")],
  }),

  // ---- Próximas ----
  series({ id: "s-up-1", status: "SCHEDULED", t: "sm", a: cinder, b: gale, bo: 3, at: "2026-12-06T12:00:00Z", v: "CROSS_CONFIRMED", sources: [src("manual", "m-102"), src("pandascore", "603")], stream: "https://streams.example.invalid/synthetic-masters/cinder-gale" }),
  series({ id: "s-up-2", status: "SCHEDULED", t: "sm", a: academy, b: ember, bo: 3, at: "2026-12-09T12:00:00Z", v: "PROVIDER_REPORTED", sources: [src("pandascore", "605")] }),
  series({ id: "s-up-3", status: "SCHEDULED", t: "sm4", a: aurora, b: ember, bo: 3, at: "2026-12-09T12:00:00Z", v: "MANUAL_VERIFIED", sources: [src("manual", "m-107")] }),
  series({ id: "s-up-4", status: "SCHEDULED", t: "sm", a: gale, b: falcon, bo: 3, at: "2026-12-11T12:00:00Z", v: "PROVIDER_REPORTED", sources: [src("pandascore", "607")] }),
  series({ id: "s-up-5", status: "SCHEDULED", t: "sm4", a: ignis, b: harbor, bo: 3, at: "2026-12-11T12:00:00Z", v: "MANUAL_VERIFIED", sources: [src("manual", "m-109")] }),
  series({ id: "s-up-6", status: "SCHEDULED", t: "gtsc", a: zephyr, b: quartz, bo: 5, at: "2026-12-12T15:00:00Z", v: "MANUAL_VERIFIED", sources: [src("manual", "m-301")] }),
  series({ id: "s-up-7", status: "SCHEDULED", t: "gtsc", a: zephyr, b: null, bo: 3, at: "2026-12-13T15:00:00Z", v: "MANUAL_VERIFIED", sources: [src("manual", "m-302")] }),
  series({
    id: "s-up-8", status: "SCHEDULED", t: "fc", a: cinder, b: drift, bo: 5, at: "2026-12-05T15:30:00Z", v: "REVIEW", sources: [src("pandascore", "602")],
    review: [{ withKey: "steam:5000000002", codes: ["NAME_MATCH_NOT_IDENTITY", "TOURNAMENT_NOT_CORROBORATED"] }], flags: ["REVIEW_PENDING"],
  }),
  series({
    id: "s-up-9", status: "SCHEDULED", t: "sm4", a: falcon, b: harbor, bo: 3, at: "2026-12-05T15:00:00Z", v: "REVIEW", sources: [src("manual", "m-201")],
    review: [{ withKey: "steam:5000000004", codes: ["HARD_IDS_AND_TIME", "AMBIGUOUS_CANDIDATES"] }], flags: ["REVIEW_PENDING"],
  }),
  series({ id: "s-up-10", status: "SCHEDULED", t: "sm4", a: nebula, b: gale, bo: 1, at: "2026-12-02T12:00:00Z", v: "MANUAL_VERIFIED", sources: [src("manual", "m-105")], flags: ["OVERDUE"] }),
  series({ id: "s-up-11", status: "POSTPONED", t: "sm", a: borealis, b: harbor, bo: 3, at: null, v: "PROVIDER_REPORTED", sources: [src("pandascore", "611")] }),

  // ---- Resultados ----
  series({
    id: "s-res-1", status: "FINISHED", t: "sm4", a: borealis, b: drift, bo: 3, at: "2026-12-03T10:00:00Z", started: "2026-12-03T10:04:00Z",
    score: [2, 0], v: "CROSS_CONFIRMED", sources: [src("manual", "m-104"), src("opendota", "s52")], maps: [doneMap1, doneMap2],
    stream: "https://streams.example.invalid/synthetic-masters-iv/borealis-drift",
  }),
  series({ id: "s-res-2", status: "FINISHED", t: "sm4", a: nebula, b: gale, bo: 1, at: "2026-12-02T12:00:00Z", score: [1, 0], v: "PROVIDER_REPORTED", sources: [src("opendota", "s53")], maps: [bareMap(1, 0, 2655)] }),
  series({
    id: "s-res-3", status: "FINISHED", t: "sm4", a: aurora, b: cinder, bo: 3, at: "2026-12-04T10:00:00Z", score: [2, 1], v: "REVIEW", sources: [src("opendota", "s51")],
    review: [{ withKey: "pandascore:801", codes: ["CONTRADICTION", "BESTOF_MISMATCH(3!=5)", "HARD_IDS_AND_TIME"] }], flags: ["REVIEW_PENDING"],
    maps: [bareMap(1, 0), bareMap(2, 1), bareMap(3, 0)],
  }),
  series({
    id: "s-res-3b", status: "FINISHED", t: "sm", a: aurora, b: cinder, bo: 5, at: "2026-12-04T10:05:00Z", score: [3, 2], v: "REVIEW", sources: [src("pandascore", "801")],
    review: [{ withKey: "opendota:s51", codes: ["CONTRADICTION", "BESTOF_MISMATCH(3!=5)", "HARD_IDS_AND_TIME"] }], flags: ["REVIEW_PENDING"],
    maps: [bareMap(1, 0), bareMap(2, 1), bareMap(3, 0), bareMap(4, 1), bareMap(5, 0)],
  }),
  series({ id: "s-h2h-1", status: "FINISHED", t: "sm", a: aurora, b: borealis, bo: 3, at: "2026-11-14T12:00:00Z", score: [1, 2], v: "PROVIDER_REPORTED", sources: [src("opendota", "s31")], maps: [bareMap(1, 0, 2310), bareMap(2, 1, 2744), bareMap(3, 1, 3011)] }),
  series({ id: "s-h2h-2", status: "FINISHED", t: "sm", a: borealis, b: aurora, bo: 1, at: "2026-10-30T14:00:00Z", score: [1, 0], v: "PROVIDER_REPORTED", sources: [src("opendota", "s22")], maps: [bareMap(1, 0, 2230)] }),
  series({ id: "s-h2h-3", status: "FINISHED", t: "sm", a: drift, b: borealis, bo: 3, at: "2026-11-21T10:00:00Z", score: [0, 2], v: "CROSS_CONFIRMED", sources: [src("opendota", "s40"), src("manual", "m-090")], maps: [bareMap(1, 1, 2001), bareMap(2, 1, 2188)] }),
];

export const SYNTHETIC_SNAPSHOT: LiveSnapshot = {
  generatedAt: SYNTHETIC_NOW_ISO,
  origin: "synthetic",
  tournaments: TOURNAMENTS,
  series: SERIES,
};
