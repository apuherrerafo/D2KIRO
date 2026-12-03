"use client";

import { HeroIcon } from "@/design/canonical/hero-media";
import { DETAIL_COPY, LIVE_LABELS_ES, MAP_STATUS_TEXT } from "../constants";
import { bansBySide, formatClock, formatNetWorth, leadBarPercent, orDash, picksBySide, teamName } from "../selectors";
import { sideLabel } from "../side";
import { EL } from "../styles";
import type { DraftStep, MapDetail, PlayerLine, Series, SideIndex } from "../types";
import { TeamMark } from "./TeamMark";

const SIDES: readonly SideIndex[] = [0, 1];
const EXPECTED_PICKS = 5;
const TBD = LIVE_LABELS_ES.tbd;

function mapStatusText(map: MapDetail, series: Series): string {
  if (map.status !== "FINISHED") return MAP_STATUS_TEXT[map.status];
  if (map.winner === null) return MAP_STATUS_TEXT.FINISHED;
  return `Ganó ${teamName(series.teams[map.winner], TBD)}`;
}

function durationText(map: MapDetail, series: Series): string {
  if (map.durationSec !== null) return formatClock(map.durationSec);
  if (map.status === "LIVE") return `${formatClock(series.mapClockSec)} ${DETAIL_COPY.inProgress}`;
  if (map.status === "UNCONFIRMED") return `${formatClock(series.mapClockSec)} ${DETAIL_COPY.lastReported}`;
  return "—";
}

function killsText(map: MapDetail): string {
  if (map.kills === null) return "—";
  return `${map.kills[0]} - ${map.kills[1]}`;
}

export function leadText(map: MapDetail, series: Series): string {
  const lead = map.netWorthLead;
  if (lead === null) return DETAIL_COPY.notReported;
  if (lead === 0) return DETAIL_COPY.even;
  const leader: SideIndex = lead > 0 ? 0 : 1;
  return `${teamName(series.teams[leader], TBD)} +${formatNetWorth(Math.abs(lead))}`;
}

function LeadBar({ lead }: { lead: number | null }) {
  if (lead === null || lead === 0) return null;
  return (
    <span aria-hidden="true" className={EL.leadBar} data-side={lead > 0 ? "left" : "right"}>
      <i style={{ width: `${leadBarPercent(lead)}%` }} />
    </span>
  );
}

export function MapSummary({ map, series }: { map: MapDetail; series: Series }) {
  return (
    <dl className={EL.summary} data-testid="map-summary">
      <div>
        <dt>{DETAIL_COPY.status}</dt>
        <dd>{mapStatusText(map, series)}</dd>
      </div>
      <div>
        <dt>{DETAIL_COPY.duration}</dt>
        <dd>{durationText(map, series)}</dd>
      </div>
      <div>
        <dt>{DETAIL_COPY.kills}</dt>
        <dd>{killsText(map)}</dd>
      </div>
      <div data-testid="gold-lead">
        <dt>{DETAIL_COPY.goldLead}</dt>
        <dd>{leadText(map, series)}</dd>
        <LeadBar lead={map.netWorthLead} />
      </div>
    </dl>
  );
}

function DraftHero({ banned, step }: { banned: boolean; step: DraftStep }) {
  return (
    <li className={EL.hero} data-action={step.action}>
      <HeroIcon alt={step.hero} banned={banned} hero={step.heroId ?? step.hero} name={step.hero} size={banned ? "md" : "lg"} />
      <span>
        {step.order === null ? null : <span className={EL.heroOrder}>{step.order}</span>} {step.hero}
      </span>
    </li>
  );
}

function PendingPicks({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <>
      {Array.from({ length: count }, (_unused, index) => (
        <li className={EL.hero} data-action="pending" key={`pending-${index}`}>
          <span>{DETAIL_COPY.pendingPick}</span>
        </li>
      ))}
    </>
  );
}

function BanList({ bans }: { bans: DraftStep[] }) {
  if (bans.length === 0) return <p className="ap-hint">{DETAIL_COPY.noBans}</p>;
  return (
    <ul className={EL.heroList} data-kind="bans">
      {bans.map((step) => (
        <DraftHero banned key={step.order} step={step} />
      ))}
    </ul>
  );
}

function DraftColumn({ map, series, side }: { map: MapDetail; series: Series; side: SideIndex }) {
  const picks = picksBySide(map, side);
  const label = sideLabel(series, side);
  return (
    <div className="ap-stack" data-side={side}>
      <h4 className="ap-h3">
        <TeamMark size="sm" team={series.teams[side]} /> {teamName(series.teams[side], TBD)} <span className="ap-tag" data-tone="empty">{`${label.glyph} ${label.text}`}</span>
      </h4>
      <p className="ap-label">{DETAIL_COPY.picks}</p>
      <ul className={EL.heroList} data-kind="picks">
        {picks.map((step) => (
          <DraftHero banned={false} key={step.order} step={step} />
        ))}
        <PendingPicks count={EXPECTED_PICKS - picks.length} />
      </ul>
      <p className="ap-label">{DETAIL_COPY.bans}</p>
      <BanList bans={bansBySide(map, side)} />
    </div>
  );
}

function PartialNotice({ complete }: { complete: boolean }) {
  if (complete) return null;
  return (
    <p className="ap-hint" data-testid="draft-partial">
      {DETAIL_COPY.draftPartial}
    </p>
  );
}

export function DraftPanel({ map, series }: { map: MapDetail; series: Series }) {
  if (map.status === "PENDING") return <p className="ap-hint" data-testid="map-pending">{DETAIL_COPY.mapPending}</p>;
  if (map.draft === null) return <p className="ap-hint" data-testid="draft-missing">{DETAIL_COPY.draftMissing}</p>;
  return (
    <div className="ap-stack" data-testid="draft">
      <PartialNotice complete={map.draftComplete} />
      <div className={EL.draftCols}>
        {SIDES.map((side) => (
          <DraftColumn key={side} map={map} series={series} side={side} />
        ))}
      </div>
    </div>
  );
}

function PlayerRow({ line }: { line: PlayerLine }) {
  return (
    <tr>
      <td>{line.player}</td>
      <td>
        <span className={EL.hero}>
          <HeroIcon alt={line.hero} hero={line.heroId ?? line.hero} name={line.hero} size="sm" /> {line.hero}
        </span>
      </td>
      <td>{`${orDash(line.kills)}/${orDash(line.deaths)}/${orDash(line.assists)}`}</td>
      <td>{orDash(line.gpm)}</td>
      <td>{orDash(line.xpm)}</td>
      <td>{netWorthText(line.netWorth)}</td>
    </tr>
  );
}

function netWorthText(value: number | null): string {
  if (value === null) return "—";
  return formatNetWorth(value);
}

function winnerSuffix(map: MapDetail, side: SideIndex): string {
  if (map.winner === side) return DETAIL_COPY.winnerSuffix;
  return "";
}

function SideRows({ map, players, series, side }: { map: MapDetail; players: PlayerLine[]; series: Series; side: SideIndex }) {
  return (
    <tbody>
      <tr>
        <th colSpan={DETAIL_COPY.columns.length} scope="colgroup">{`${teamName(series.teams[side], TBD)}${winnerSuffix(map, side)}`}</th>
      </tr>
      {players.filter((line) => line.side === side).map((line) => (
        <PlayerRow key={`${side}-${line.player}`} line={line} />
      ))}
    </tbody>
  );
}

export function StatsPanel({ map, series }: { map: MapDetail; series: Series }) {
  if (map.players === null) {
    if (map.status === "FINISHED") return <p className="ap-hint" data-testid="stats-missing">{DETAIL_COPY.statsMissingFinished}</p>;
    return <p className="ap-hint" data-testid="stats-missing">{DETAIL_COPY.statsMissingOpen}</p>;
  }
  const players = map.players;
  return (
    <div className={EL.tableWrap} data-testid="stats">
      <table className={EL.table}>
        <thead>
          <tr>
            {DETAIL_COPY.columns.map((column) => (
              <th key={column} scope="col">{column}</th>
            ))}
          </tr>
        </thead>
        {SIDES.map((side) => (
          <SideRows key={side} map={map} players={players} series={series} side={side} />
        ))}
      </table>
    </div>
  );
}
