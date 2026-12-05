/* Mounted in the root layout so the reviewed stream survives widget minimization and navigation.
   The reported or reviewed channel starts muted when the widget opens. */
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { ESPORTS_LIVE_PATH, LiveLabelsProvider } from "@/features/esports-live";
import "@/design/round-3a-labs.css";
import "@/design/canonical/tokens.css";
import "@/features/esports-live/esports-live.css";
import { LIVE_SHOWCASE_LABELS } from "../copy";
import "./live-widget.css";
import { usePublicCalendar } from "./use-public-calendar";
import { usePublicLiveMatches } from "./use-public-live-matches";
import type { PublicLiveMatches } from "./public-live-matches";
import { useVerifiedBroadcast } from "./use-verified-broadcast";
import type { BroadcastChannel } from "./verified-broadcast";

const POSITION_KEY = "ggcopilot.live.position";
const POSITION_EVENT = "ggcopilot:live-position";
let fallbackPosition = 38;
function readPosition() {
  try {
    const saved = window.localStorage.getItem(POSITION_KEY);
    if (saved !== null && saved.trim() !== "") {
      const value = Number(saved);
      if (Number.isFinite(value) && value >= 0 && value <= 100) return value;
    }
  } catch { /* Use the in-memory position when storage is unavailable. */ }
  return fallbackPosition;
}
function subscribePosition(notify: () => void) {
  window.addEventListener(POSITION_EVENT, notify);
  window.addEventListener("storage", notify);
  return () => { window.removeEventListener(POSITION_EVENT, notify); window.removeEventListener("storage", notify); };
}
function savePosition(position: number) {
  fallbackPosition = position;
  try { window.localStorage.setItem(POSITION_KEY, String(position)); } catch { /* Keep the in-memory position. */ }
  window.dispatchEvent(new Event(POSITION_EVENT));
}

const OPEN_PAGE_KEY = "ggcopilot.live.open-page";
const OPEN_PAGE_EVENT = "ggcopilot:live-open-page";
let fallbackOpenPage: string | null = null;
function readOpenPage() {
  try {
    const saved = window.localStorage.getItem(OPEN_PAGE_KEY);
    return saved && PUBLIC_PATHS.includes(saved) ? saved : null;
  } catch { return fallbackOpenPage; }
}
function subscribeOpenPage(notify: () => void) {
  window.addEventListener(OPEN_PAGE_EVENT, notify);
  window.addEventListener("storage", notify);
  return () => { window.removeEventListener(OPEN_PAGE_EVENT, notify); window.removeEventListener("storage", notify); };
}
function saveOpenPage(path: string | null) {
  fallbackOpenPage = path;
  try {
    if (path === null) window.localStorage.removeItem(OPEN_PAGE_KEY);
    else window.localStorage.setItem(OPEN_PAGE_KEY, path);
  } catch { /* Keep the in-memory state when storage is unavailable. */ }
  window.dispatchEvent(new Event(OPEN_PAGE_EVENT));
}

const PLAYING_KEY = "ggcopilot.live.playing";
const PLAYING_EVENT = "ggcopilot:live-playing";
let fallbackPlaying = false;
function readPlaying() {
  try { return window.sessionStorage.getItem(PLAYING_KEY) === "true"; }
  catch { return fallbackPlaying; }
}
function subscribePlaying(notify: () => void) {
  window.addEventListener(PLAYING_EVENT, notify);
  window.addEventListener("storage", notify);
  return () => { window.removeEventListener(PLAYING_EVENT, notify); window.removeEventListener("storage", notify); };
}
function savePlaying(playing: boolean) {
  fallbackPlaying = playing;
  try {
    if (playing) window.sessionStorage.setItem(PLAYING_KEY, "true");
    else window.sessionStorage.removeItem(PLAYING_KEY);
  } catch { /* Keep playback intent in memory if storage is unavailable. */ }
  window.dispatchEvent(new Event(PLAYING_EVENT));
}

const PUBLIC_PATHS = ["/", "/matches", "/how-it-works", "/about", "/faq", "/methodology", "/blog", "/contact", "/privacy", "/terms", "/waitlist", ESPORTS_LIVE_PATH];

/* A seated version of the original mark, with the laptop in front of the cape. */
function LiveGhost() {
  const maskId = useId();
  return (
    <span aria-hidden="true" className="lw-ghost">
      <svg viewBox="0 0 150 125" focusable="false">
        <mask id={maskId}>
          <rect width="150" height="125" fill="white" />
          <path d="M40 76c15-8 28-7 42-2 8 3 14 5 19 6" fill="none" stroke="black" strokeWidth="5" strokeLinecap="round" />
          <circle cx="101" cy="80" r="7" fill="black" />
          <path d="M91 82h46l-4 25H87z" fill="black" />
        </mask>
        <path d="M43 72c-15 3-26 11-34 25 14-6 24-6 35-3-3 9-1 16 8 18 11 3 22-2 35-5 12-3 22-2 32-4l2-23-35-13z" fill="currentColor" mask={`url(#${maskId})`} />
        <circle cx="101" cy="80" r="6" fill="currentColor" />
        <g transform="translate(-37 -12)">
          <g className="lw-eyes"><ellipse cx="133" cy="51" rx="9" ry="13" /><ellipse cx="153.5" cy="57" rx="8.5" ry="13" /></g>
          <path fill="currentColor" fillRule="evenodd" d="M165 50Q164 46 160.5 40Q157 34 151 29Q145 24 138.5 22Q132 20 126.5 20Q121 20 116 21.5Q111 23 106.5 26Q102 29 98.5 33Q95 37 84.5 57.5L74 78L80.5 75.5Q87 73 95 72.5Q103 72 109.5 73.5Q116 75 129.5 81Q143 87 144.5 87Q146 87 148.5 84.5Q151 82 155 83Q159 84 160.5 82Q162 80 164 73.5Q166 67 166 60.5Q166 54 165 50ZM154.5 46Q156 46 157.5 47.5Q159 49 159.5 51Q160 53 158.5 59Q157 65 154.5 66.5L152 68L149.5 65.5Q147 63 147.5 59.5Q148 56 149 52.5Q150 49 151.5 47.5Q153 46 154.5 46ZM133.5 40.5Q136 40 138 42.5Q140 45 139 50.5Q138 56 136 59Q134 62 132 62Q130 62 128 60Q126 58 127 51.5Q128 45 129.5 43Q131 41 133.5 40.5Z" />
        </g>
        <path d="M91 82h46l-4 25H87z" fill="none" stroke="currentColor" strokeWidth="4" strokeLinejoin="round" />
        <path d="M80 110h57" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
      </svg>
    </span>
  );
}

function Player({ channel }: { channel: string }) {
  const parent = window.location.hostname;
  return <iframe allow="autoplay; fullscreen" allowFullScreen className="lw-frame" src={`https://player.twitch.tv/?channel=${encodeURIComponent(channel)}&parent=${encodeURIComponent(parent)}&muted=true&autoplay=true`} title="Dota 2 stream on Twitch" />;
}

function PlayButton({ onPlay, channel, open }: { onPlay: () => void; channel: string; open: boolean }) {
  const [previewFailed, setPreviewFailed] = useState(false);
  return (
    <button aria-label="Play the stream" className="lw-play" onClick={onPlay} type="button">
      {open && !previewFailed && <img className="lw-preview" alt="" onError={() => setPreviewFailed(true)} src={`/api/local-twitch-preview?channel=${encodeURIComponent(channel)}`} />}
      <span aria-hidden="true">▶</span>
      <small>Twitch</small>
    </button>
  );
}

/* Once started the player stays mounted: minimizing only resizes it, so sound and video carry on. */
function Screen({ open, playing, onPlay, channel }: { open: boolean; playing: boolean; onPlay: () => void; channel: string }) {
  const screen = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [tooSmall, setTooSmall] = useState(false);
  const [loadingPreviewFailed, setLoadingPreviewFailed] = useState(false);
  useEffect(() => {
    if (!open || !playing || ready) return;
    const element = screen.current;
    if (!element) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let visible = false;
    function canStart() {
      const rect = element!.getBoundingClientRect();
      if (!visible || document.visibilityState !== "visible" || rect.width < 400 || rect.height < 300) return false;
      const points = [[rect.left + 2, rect.top + 2], [rect.right - 2, rect.top + 2], [rect.left + 2, rect.bottom - 2], [rect.right - 2, rect.bottom - 2], [rect.left + rect.width / 2, rect.top + rect.height / 2]];
      return points.every(([x, y]) => { const hit = document.elementFromPoint(x!, y!); return hit !== null && element!.contains(hit); });
    }
    function update() {
      const rect = element!.getBoundingClientRect();
      setTooSmall(rect.width < 400 || rect.height < 300);
      if (canStart()) {
        if (!timer) timer = setTimeout(() => { timer = undefined; if (canStart()) setReady(true); }, 250);
      } else if (timer) { clearTimeout(timer); timer = undefined; }
    }
    const options = { threshold: [0, 0.95, 1] };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.95;
      update();
    }, options);
    const resize = new ResizeObserver(update);
    const retry = setInterval(update, 1000);
    observer.observe(element);
    resize.observe(element);
    return () => { observer.disconnect(); resize.disconnect(); clearInterval(retry); if (timer) clearTimeout(timer); };
  }, [open, playing, ready]);
  return <div className="lw-screen" ref={screen}>
    {playing && ready ? <Player channel={channel} /> : playing ? <div className="lw-loading">{open && !loadingPreviewFailed && <img className="lw-preview" alt="" onError={() => setLoadingPreviewFailed(true)} src={`/api/local-twitch-preview?channel=${encodeURIComponent(channel)}`} />}<div className="lw-loading-content">{tooSmall ? <a href={`https://www.twitch.tv/${encodeURIComponent(channel)}`} target="_blank" rel="noopener noreferrer">Watch on Twitch ↗</a> : <><span className="lw-spinner" aria-hidden="true" /><span role="status">Opening stream…</span></>}</div></div> : <PlayButton onPlay={onPlay} channel={channel} open={open} />}
  </div>;
}

function UpcomingTeam({ name, logo }: { name: string; logo: string | null }) {
  const [failed, setFailed] = useState(false);
  function handleError() { setFailed(true); }
  return <span className="lw-team"><span aria-hidden="true" className="lw-team-logo">
    {logo && !failed ? <img alt="" src={logo} onError={handleError} /> : name === "TBD" ? "?" : name.slice(0, 1).toUpperCase()}
  </span><span>{name === "TBD" ? "Team TBD" : name}</span></span>;
}

function UpcomingMatches({ open, fullCalendar }: { open: boolean; fullCalendar: boolean }) {
  const calendar = usePublicCalendar(open);
  const [showComingSoon, setShowComingSoon] = useState(false);
  function handleViewAll() { setShowComingSoon(value => !value); }
  const date = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" });
  const time = new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit", timeZoneName: "short" });
  return <section className="lw-upcoming" aria-labelledby="lw-upcoming-title">
    <div className="lw-upcoming-head"><h3 id="lw-upcoming-title">Upcoming matches</h3>{fullCalendar && <Link className="lw-view-all" href="/matches">View all <span aria-hidden="true">↗</span></Link>}{!fullCalendar && <button className="lw-view-all" type="button" aria-expanded={showComingSoon} aria-controls="lw-calendar-coming-soon" onClick={handleViewAll}>View all <span aria-hidden="true">↗</span></button>}</div>
    <p id="lw-calendar-coming-soon" className="lw-coming-soon" role="status" hidden={!showComingSoon}>The full calendar is coming soon.</p>
    {calendar.status === "unavailable" && <p>Schedule unavailable. Please check back soon.</p>}
    {calendar.status === "available" && calendar.matches.length === 0 && <p>No upcoming matches available from PandaScore.</p>}
    {calendar.status === "available" && calendar.matches.length > 0 && <ol className="lw-match-list">
      {calendar.matches.slice(0, 3).map(match => <li className="lw-match" key={match.id}>
        <time className="lw-match-time" dateTime={match.startsAt}><strong>{date.format(new Date(match.startsAt))}</strong><span>{time.format(new Date(match.startsAt))}</span></time>
        <div className="lw-match-detail"><span className="lw-match-tournament">{match.tournament}</span><div className="lw-match-teams"><UpcomingTeam name={match.teams[0]} logo={match.logos[0]} /><span className="lw-match-versus">vs</span><UpcomingTeam name={match.teams[1]} logo={match.logos[1]} /></div></div>
      </li>)}
    </ol>}
    {calendar.status === "available" && <p className="lw-upcoming-note">PandaScore · Local time · Schedule subject to change</p>}
  </section>;
}

function NextTournament({ open, current }: { open: boolean; current: string }) {
  const calendar = usePublicCalendar(open);
  const normalize = (name: string) => name.trim().toLowerCase().replace(/\s+(?:19|20)\d{2}$/, "");
  const next = calendar.status === "available" ? calendar.matches.find(match => normalize(match.tournament) !== normalize(current)) : undefined;
  if (!next) return null;
  const when = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(next.startsAt));
  return <div className="lw-next"><span>Also upcoming</span><strong>{next.tournament}</strong><time dateTime={next.startsAt}>{when}</time></div>;
}

function Drawer({ open, playing, live, selected, channels, onPlay, onSelect, fullCalendar }: { open: boolean; playing: boolean; live: PublicLiveMatches; selected: BroadcastChannel | null; channels: BroadcastChannel[]; onPlay: () => void; onSelect: (channel: string) => void; fullCalendar: boolean }) {
  if (selected) return (
    <div className="lw-drawer" id="lw-drawer" inert={!open}>
      <div className="lw-fold" inert={!open}><div><header className="lw-head">
        <div className="lw-meta"><span>{selected.tournament}</span><span>LIVE</span></div>
        {selected.teams && <strong>{selected.teams[0]} vs {selected.teams[1]}</strong>}
        {!selected.teams && <strong>Tournament broadcast</strong>}

        {channels.length > 1 && <div className="lw-channel-picker" role="group" aria-label="Choose a broadcast">
          {channels.map(channel => <ChannelButton key={channel.channel} channel={channel} selected={selected.channel === channel.channel} onSelect={onSelect} />)}
        </div>}
      </header></div></div>
      <Screen key={selected.channel} channel={selected.channel} onPlay={onPlay} open={open} playing={playing} />
      <div className="lw-fold" inert={!open}><div><NextTournament open={open} current={selected.tournament} /></div></div>
      <div className="lw-fold lw-ad-fold" inert={!open}><div>
        <a className="lw-ad" href="https://1xbet.pe/es" target="_blank" rel="noopener noreferrer sponsored" aria-label="Visit 1xBet (opens in a new tab)">
          <span className="lw-ad-brand">1X<span>BET</span></span>
          <span className="lw-ad-copy"><strong>Sports &amp; esports</strong><small>Explore 1xBet <span aria-hidden="true">↗</span></small></span>
          <span className="lw-ad-note">18+ · Example ad</span>
        </a>
      </div></div>
      <div className="lw-fold" inert={!open}><div><footer className="lw-foot">
        <Link className="lw-cta" href={ESPORTS_LIVE_PATH}>Watch on ggcopilot LIVE <span aria-hidden="true">→</span></Link>
      </footer></div></div>
    </div>
  );
  return (
    <div className="lw-drawer" id="lw-drawer" inert={!open}>
      <div className="lw-fold" inert={!open}><div>
        <div className="lw-empty" role="status">
          <span className="lw-empty-kicker">GGCOPILOT LIVE</span>
          <div className="lw-empty-icon"><LiveGhost /></div>
          {live.state === "reported" && <p>Live stream not verified yet.</p>}
          {open && <UpcomingMatches open={open} fullCalendar={fullCalendar} />}
        </div>
      </div></div>
    </div>
  );
}

function ChannelLogo({ channel }: { channel: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? <span className="lw-channel-logo lw-channel-fallback" aria-hidden="true">{channel.slice(0, 1).toUpperCase()}</span> : <img className="lw-channel-logo" alt="" src={`/api/local-twitch-logo?channel=${encodeURIComponent(channel)}`} onError={() => setFailed(true)} />;
}

function ChannelButton({ channel, selected, onSelect }: { channel: BroadcastChannel; selected: boolean; onSelect: (channel: string) => void }) {
  function select() { onSelect(channel.channel); }
  return <button type="button" className="lw-channel" aria-pressed={selected} onClick={select}><ChannelLogo channel={channel.channel} />{channel.teams ? `${channel.teams[0]} vs ${channel.teams[1]}` : channel.channel}</button>;
}

export function LiveWidget({ fullCalendar = false }: { fullCalendar?: boolean }) {
  const pathname = usePathname();
  /* Preserve the same open state across public pages and reloads. */
  const openedOn = useSyncExternalStore(subscribeOpenPage, readOpenPage, () => null);
  const playing = useSyncExternalStore(subscribePlaying, readPlaying, () => false);
  const position = useSyncExternalStore(subscribePosition, readPosition, () => 38);
  const [dragging, setDragging] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState<string | null>(null);
  const [playbackChannel, setPlaybackChannel] = useState<string | null>(null);
  const drag = useRef<{ startY: number; startPosition: number; position: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const open = openedOn !== null;
  const broadcast = useVerifiedBroadcast(PUBLIC_PATHS.includes(pathname));
  const live = usePublicLiveMatches(PUBLIC_PATHS.includes(pathname));
  const channels = broadcast.state !== "unknown" ? broadcast.channels : [];
  const selected = channels.find(channel => channel.channel === selectedChannel) ?? channels[0] ?? null;
  const activePlayback = playing && selected !== null && playbackChannel === selected.channel;
  const hasLiveMatch = live.state === "reported" && live.series.length > 0;
  useEffect(() => {
    if (!selected) { if (playing) savePlaying(false); return; }
    if (open && (!playing || playbackChannel !== selected.channel)) {
      const timer = setTimeout(() => {
        setSelectedChannel(selected.channel);
        setPlaybackChannel(selected.channel);
        savePlaying(true);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [open, selected, playing, playbackChannel]);
  function handleToggle() {
    if (suppressClick.current) { suppressClick.current = false; return; }
    saveOpenPage(open ? null : pathname);
  }
  function handlePointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return;
    drag.current = { startY: event.clientY, startPosition: position, position, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function handlePointerMove(event: PointerEvent<HTMLButtonElement>) {
    const active = drag.current;
    if (!active) return;
    const distance = event.clientY - active.startY;
    if (Math.abs(distance) < 5 && !active.moved) return;
    active.moved = true;
    setDragging(true);
    active.position = Math.max(0, Math.min(100, active.startPosition + distance / window.innerHeight * 100));
    savePosition(active.position);
  }
  function handlePointerEnd() {
    if (!drag.current) return;
    suppressClick.current = drag.current.moved;
    drag.current = null;
    setDragging(false);
  }
  function handlePointerCancel() {
    drag.current = null;
    suppressClick.current = false;
    setDragging(false);
  }
  function handlePositionKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const next = Math.max(0, Math.min(100, position + (event.key === "ArrowUp" ? -5 : 5)));
    savePosition(next);
  }
  function handlePlay() {
    setSelectedChannel(selected?.channel ?? null);
    setPlaybackChannel(selected?.channel ?? null);
    savePlaying(true);
  }
  function handleSelect(channel: string) {
    setSelectedChannel(channel);
    setPlaybackChannel(channel);
    savePlaying(true);
  }
  if (!PUBLIC_PATHS.includes(pathname)) return null;
  return (
    <div className="r3-page lw-scope">
      <div className="lw-scope" data-theme="dark">
        <aside aria-label="Dota 2 LIVE" className="lw" data-live-alert={hasLiveMatch && !open} data-view={open ? "open" : "closed"} data-dragging={dragging} style={{ "--lw-position": `${position}vh` } as CSSProperties} lang="en">
          <LiveLabelsProvider labels={LIVE_SHOWCASE_LABELS}>
            <span id="lw-move-hint" className="ld-sr">Drag vertically or use the up and down arrow keys to move.</span>
            <div className="lw-shell">
              <button aria-controls="lw-drawer" aria-expanded={open} aria-label={hasLiveMatch ? "LIVE: series in progress reported by Valve" : "LIVE"} aria-describedby="lw-move-hint" className="lw-tab" onClick={handleToggle} onKeyDown={handlePositionKey} onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerEnd} onPointerCancel={handlePointerCancel} type="button">
                <LiveGhost />
                <span className="lw-label">LIVE</span>
                <span aria-hidden="true" className="lw-chevron">‹</span>
              </button>
              <Drawer live={live} selected={selected} channels={channels} onPlay={handlePlay} onSelect={handleSelect} open={open} playing={activePlayback} fullCalendar={fullCalendar} />
            </div>
          </LiveLabelsProvider>
        </aside>
      </div>
    </div>
  );
}
