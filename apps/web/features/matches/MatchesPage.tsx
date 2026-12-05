"use client";
import { useState } from "react";
import Link from "next/link";
import { AsciiBackground } from "@/components/app-shell/AsciiBackground";
import { LandingNav } from "@/features/landing/components/LandingNav";
import { LandingFooter } from "@/features/landing/components/LandingFooter";
import { usePublicCalendar } from "@/features/landing/components/use-public-calendar";
import type { CalendarMatch } from "@/features/landing/components/public-calendar";
import { paginateMatches } from "./pagination";
import "@/features/landing/landing.css";
import "./matches.css";

function Team({ name, logo }: { name: string; logo: string | null }) {
  const [failed, setFailed] = useState(false);
  function handleError() { setFailed(true); }
  return <span className="mp-team"><span className="mp-logo" aria-hidden="true">{logo && !failed ? <img src={logo} alt="" onError={handleError} /> : name === "TBD" ? "?" : name.slice(0, 1)}</span><strong>{name === "TBD" ? "Team TBD" : name}</strong></span>;
}

function MatchRow({ match }: { match: CalendarMatch }) {
  const when = new Date(match.startsAt);
  const date = new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric" }).format(when);
  const time = new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(when);
  return <li className="mp-match"><time dateTime={match.startsAt}><strong>{date}</strong><span>{time}</span></time><div className="mp-match-main"><span className="mp-tournament-name">{match.tournament}</span><div className="mp-teams"><Team name={match.teams[0]} logo={match.logos[0]} /><span className="mp-vs">vs</span><Team name={match.teams[1]} logo={match.logos[1]} /></div></div><span className="mp-upcoming-label">Upcoming</span></li>;
}

function ScheduledMatches({ matches }: { matches: CalendarMatch[] }) {
  const [requestedPage, setRequestedPage] = useState(1);
  const known = matches.filter(match => match.teams.every(team => team !== "TBD"));
  const pending = matches.filter(match => match.teams.some(team => team === "TBD"));
  const pagination = paginateMatches(known, requestedPage);
  function previousPage() { setRequestedPage(pagination.page - 1); }
  function nextPage() { setRequestedPage(pagination.page + 1); }
  const groups = new Map<string, { tournament: string; startsAt: string; count: number }>();
  for (const match of pending) {
    const key = `${match.tournament}\0${match.startsAt}`;
    const group = groups.get(key) ?? { tournament: match.tournament, startsAt: match.startsAt, count: 0 };
    group.count++; groups.set(key, group);
  }
  const date = new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short" });
  return <>
    {known.length > 0 && <ol className="mp-match-list" start={pagination.start + 1}>{pagination.items.map(match => <MatchRow match={match} key={match.id} />)}</ol>}
    {pagination.pages > 1 && <nav className="mp-pagination" aria-label="Match pages"><button type="button" onClick={previousPage} disabled={pagination.page === 1}>← Previous</button><span aria-live="polite">Page {pagination.page} of {pagination.pages}</span><button type="button" onClick={nextPage} disabled={pagination.page === pagination.pages}>Next →</button></nav>}
    {known.length === 0 && <p className="mp-empty">No upcoming matches with confirmed teams yet.</p>}
    {pending.length > 0 && <details className="mp-pending"><summary>Matches awaiting teams <span>{pending.length}</span></summary><p>These scheduled slots do not have teams announced yet.</p><ul>{[...groups.values()].map(group => <li key={`${group.tournament}:${group.startsAt}`}><div><strong>{group.tournament}</strong><time dateTime={group.startsAt}>{date.format(new Date(group.startsAt))}</time></div><span>{group.count} {group.count === 1 ? "match" : "matches"}</span></li>)}</ul></details>}
  </>;
}

function Examples() {
  return <aside className="mp-sidebar" aria-label="Example panels">
    <section className="mp-panel"><div className="mp-panel-head"><div><span className="mp-kicker">EXPLORE</span><h2>Tournaments</h2></div><span className="mp-example">EXAMPLE</span></div><p className="mp-panel-intro">A preview of how tournaments could appear here.</p><ul className="mp-example-list"><li><div><strong>Example tournament A</strong><span>Tier and dates to be confirmed</span></div></li><li><div><strong>Example tournament B</strong><span>Tier and dates to be confirmed</span></div></li></ul><p className="mp-panel-foot">Illustrative layout · Not connected</p></section>
    <section className="mp-panel"><div className="mp-panel-head"><div><span className="mp-kicker">DISCOVER</span><h2>Bookmaker ratings</h2></div><span className="mp-example">EXAMPLE</span></div><p className="mp-panel-intro">A possible comparison layout. No bookmakers have been rated.</p><ul className="mp-example-list"><li><div><strong>Bookmaker A</strong><span>Rating unavailable</span></div><span>— / 5</span></li><li><div><strong>Bookmaker B</strong><span>Rating unavailable</span></div><span>— / 5</span></li></ul><p className="mp-panel-foot">Illustrative layout · Not connected</p></section>
  </aside>;
}

export function MatchesPage() {
  const calendar = usePublicCalendar(true);
  return <div className="r3-page ld-root" lang="en"><div className="ld-theme mp-page" data-theme="dark"><div className="ld-hero mp-background" aria-hidden="true"><AsciiBackground minAspect={1.15} /></div><LandingNav /><main className="mp-main"><div className="mp-breadcrumb"><Link href="/">Home</Link><span aria-hidden="true">/</span><span>Matches</span></div><header className="mp-hero"><span className="mp-kicker">GGCOPILOT LIVE · DOTA 2</span><h1>Stay close to the game.</h1><p>Find upcoming Dota 2 matches reported by PandaScore.</p><span className="mp-preview">LOCAL PREVIEW</span></header><div className="mp-layout"><section className="mp-panel mp-calendar" aria-labelledby="mp-calendar-title"><div className="mp-panel-head"><div><span className="mp-kicker">THE SCHEDULE</span><h2 id="mp-calendar-title">Upcoming matches</h2></div><span className="mp-source">PandaScore · Local time</span></div><p className="mp-panel-intro">Scheduled matches reported by PandaScore. Times and teams may change.</p>{calendar.status === "unavailable" && <p className="mp-empty" role="status">Schedule unavailable right now. Please check back soon.</p>}{calendar.status === "available" && calendar.matches.length === 0 && <p className="mp-empty" role="status">No upcoming matches available from PandaScore.</p>}{calendar.status === "available" && calendar.matches.length > 0 && <ScheduledMatches matches={calendar.matches} />}</section><Examples /></div></main><LandingFooter /></div></div>;
}
