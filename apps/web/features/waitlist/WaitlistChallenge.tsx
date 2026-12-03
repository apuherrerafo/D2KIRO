"use client";

import { useEffect, useRef, useState } from "react";
import { TURNSTILE_ACTION } from "@/lib/waitlist-turnstile";
import { SIGNUP_COPY } from "./constants";

// La casilla de Cloudflare Turnstile. Sin clave no pinta nada ni carga nada de terceros.

const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
// Pasado este tiempo sin casilla se avisa: un botón apagado sin explicación no sirve.
const LOAD_TIMEOUT_MS = 10_000;

interface TurnstileApi {
  render(container: HTMLElement, options: Record<string, unknown>): string;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

/** Pide el script de nuevo: una etiqueta que quedó de antes sin cargar ya no avisa de nada. */
function loadScript(onReady: () => void, onError: () => void): () => void {
  document.querySelector(`script[src="${SCRIPT_URL}"]`)?.remove();
  const script = document.createElement("script");
  script.src = SCRIPT_URL;
  script.async = true;
  script.addEventListener("load", onReady);
  script.addEventListener("error", onError);
  document.head.appendChild(script);
  return () => {
    script.removeEventListener("load", onReady);
    script.removeEventListener("error", onError);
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
      if (widgetId !== null || container.current === null) return;
      // Un bloqueador puede responder con un script vacío.
      if (window.turnstile === undefined) return fail();
      try {
        widgetId = window.turnstile.render(container.current, {
          sitekey: siteKey,
          action: TURNSTILE_ACTION,
          callback: solve,
          "expired-callback": expire,
          "error-callback": fail,
        });
      } catch {
        fail();
      }
    }
    function giveUp() {
      if (widgetId === null) fail();
    }
    let unload: (() => void) | null = null;
    if (window.turnstile === undefined) unload = loadScript(draw, fail);
    else draw();
    const timer = window.setTimeout(giveUp, LOAD_TIMEOUT_MS);
    return () => {
      window.clearTimeout(timer);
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
