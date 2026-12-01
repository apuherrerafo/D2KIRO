"use client";

import { useState } from "react";
import { useLiveLabels } from "../labels-context";
import { safeTeamLogo } from "../media";
import { EL } from "../styles";
import type { Team } from "../types";

type MarkSize = "sm" | "md" | "lg";

function TeamLogo({ onError, src }: { onError: () => void; src: string | null }) {
  if (src === null) return null;
  // eslint-disable-next-line @next/next/no-img-element -- host validado contra la allowlist del CDN de Steam (media.ts)
  return <img alt="" className={EL.markImg} decoding="async" loading="lazy" onError={onError} referrerPolicy="no-referrer" src={src} />;
}

/** <Dominio><Cosa>: marca de equipo. El logo validado o, si no hay o falla, un monograma neutro con la sigla.
 *  Nunca un escudo ni un color inventados para el equipo. */
export function TeamMark({ size = "md", team }: { size?: MarkSize; team: Team | null }) {
  const [failed, setFailed] = useState<string | null>(null);
  const logo = safeTeamLogo(team?.logoUrl);
  const shown = logo !== null && failed !== logo ? logo : null;

  function handleError() {
    setFailed(logo);
  }

  if (team === null) {
    return (
      <span aria-hidden="true" className={EL.mark} data-logo="tbd" data-size={size}>
        ?
      </span>
    );
  }
  return (
    <span aria-hidden="true" className={EL.mark} data-logo={shown === null ? "monogram" : "image"} data-size={size}>
      {team.tag}
      <TeamLogo onError={handleError} src={shown} />
    </span>
  );
}

export function TeamName({ team }: { team: Team | null }) {
  const labels = useLiveLabels();
  if (team === null) return <span className={EL.teamName} data-tbd="true">{labels.tbd}</span>;
  return <span className={EL.teamName}>{team.name}</span>;
}
