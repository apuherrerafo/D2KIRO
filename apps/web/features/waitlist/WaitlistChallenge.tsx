"use client";

import { useEffect, useRef, useState } from "react";
import { TURNSTILE_ACTION } from "@/lib/waitlist-turnstile";
import { SIGNUP_COPY } from "./constants";

// La casilla de Cloudflare Turnstile. Sin clave no pinta nada ni carga nada de terceros.

const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

interface TurnstileApi {
  render(container: HTMLElement, options: Record<string, unknown>): string;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

function loadScript(onReady: () => void, onError: () => void): () => void {
  let script = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_URL}"]`);
  if (script === null) {
    script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    document.head.appendChild(script);
  }
  const target = script;
  function failed() {
    target.remove(); // el próximo montaje lo vuelve a pedir
    onError();
  }
  target.addEventListener("load", onReady);
  target.addEventListener("error", failed);
  return () => {
    target.removeEventListener("load", onReady);
    target.removeEventListener("error", failed);
  };
}

interface Props {
  siteKey: string | null;
  onToken: (token: string | null) => void;
}

export function WaitlistChallenge({ siteKey, onToken }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    if (siteKey === null) return;
    let widgetId: string | null = null;
    function expire() {
      onToken(null);
    }
    function fail() {
      onToken(null);
      setBroken(true);
    }
    function solve(token: string) {
      setBroken(false);
      onToken(token);
    }
    function draw() {
      if (widgetId !== null || container.current === null || window.turnstile === undefined) return;
      widgetId = window.turnstile.render(container.current, {
        sitekey: siteKey,
        action: TURNSTILE_ACTION,
        callback: solve,
        "expired-callback": expire,
        "error-callback": fail,
      });
    }
    let unload: (() => void) | null = null;
    if (window.turnstile === undefined) unload = loadScript(draw, fail);
    draw();
    return () => {
      unload?.();
      if (widgetId !== null) window.turnstile?.remove(widgetId);
    };
  }, [siteKey, onToken]);

  if (siteKey === null) return null;
  return (
    <div>
      <div ref={container} data-testid="waitlist-challenge" />
      <p className="ap-hint" role="status" hidden={!broken}>
        {SIGNUP_COPY.challengeUnavailable}
      </p>
    </div>
  );
}
