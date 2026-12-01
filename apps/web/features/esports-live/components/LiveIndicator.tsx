"use client";

import { useLiveLabels } from "../labels-context";
import { EL } from "../styles";
import type { LiveTone } from "../types";

/** <Dominio><Cosa>: estado «en vivo». Texto + punto + borde, nunca el rojo de error ni `role=alert`.
 *  `demo` se dibuja discontinuo para que un ejemplo sintético no se lea como una partida real. */
export function LiveIndicator({ tone = "live" }: { tone?: LiveTone }) {
  const labels = useLiveLabels();
  return (
    <span aria-label={labels.toneLabel[tone]} className={EL.indicator} data-testid="live-indicator" data-tone={tone} role="img">
      <span aria-hidden="true" className={EL.dot} />
      <span aria-hidden="true">{labels.toneText[tone]}</span>
    </span>
  );
}
