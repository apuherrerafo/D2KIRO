// Draft: picks y bans del scoreboard, y héroes observados en el array principal players.
import type { BySide, Draft, HeroId, PlayerHeroAssignment, ScoreboardDraft, Side } from "../contracts";
import type { Reject } from "./rejection";
import { compact, nonEmpty, nonEmptyList, optionalHero, records } from "./values";
import type { Raw } from "./values";

const PICKS_PER_SIDE = 5;

export type Boards = BySide<Raw>;

function heroList(boards: Boards, side: Side, key: "picks" | "bans", path: string, reject: Reject): readonly HeroId[] | undefined {
  const board = boards[side];
  if (board === undefined) return undefined;
  const heroes: HeroId[] = [];
  for (const entry of records(board, key, `${path}.${side}`, reject)) {
    const hero = optionalHero(entry.record, "hero_id", entry.path, reject);
    if (hero !== undefined) heroes.push(hero);
  }
  return nonEmptyList(heroes);
}

function bySide(boards: Boards, key: "picks" | "bans", path: string, reject: Reject): BySide<readonly HeroId[]> | undefined {
  return nonEmpty(
    compact<BySide<readonly HeroId[]>>({
      radiant: heroList(boards, "radiant", key, path, reject),
      dire: heroList(boards, "dire", key, path, reject),
    }),
  );
}

function availabilityOf(scoreboard: ScoreboardDraft | undefined): Draft["availability"] {
  if (scoreboard === undefined) return { status: "partial", reason: "players_array_only" };
  const complete =
    scoreboard.picks?.radiant?.length === PICKS_PER_SIDE && scoreboard?.picks?.dire?.length === PICKS_PER_SIDE;
  return complete ? { status: "available" } : { status: "partial", reason: "draft_in_progress" };
}

export function steamDraft(
  boards: Boards | undefined,
  playerHeroes: readonly PlayerHeroAssignment[],
  path: string,
  reject: Reject,
): Draft | undefined {
  const scoreboard =
    boards &&
    nonEmpty(
      compact<ScoreboardDraft>({
        picks: bySide(boards, "picks", path, reject),
        bans: bySide(boards, "bans", path, reject),
      }),
    );
  const heroes = nonEmptyList(playerHeroes);
  if (scoreboard === undefined && heroes === undefined) return undefined;
  return compact<Draft>({ availability: availabilityOf(scoreboard), scoreboard, playerHeroes: heroes });
}
