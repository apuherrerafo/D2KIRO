import { ESPORTS_LIVE_PATH, PAGE_COPY } from "../constants";
import { EL } from "../styles";
import type { LiveView, SyntheticMode, Tournament } from "../types";

function ModeField({ mode }: { mode: SyntheticMode }) {
  if (mode === "ok") return null;
  return <input name="sim" type="hidden" value={mode} />;
}

/** <Dominio><Cosa>: filtro por torneo. Un formulario GET normal: funciona sin JavaScript y deja la URL compartible. */
export function TournamentFilter({ mode, selected, tournaments, view }: { mode: SyntheticMode; selected: string | null; tournaments: readonly Tournament[]; view: LiveView }) {
  if (tournaments.length === 0) return null;
  return (
    <form action={ESPORTS_LIVE_PATH} className={EL.filter} data-testid="tournament-filter" method="get">
      <input name="view" type="hidden" value={view} />
      <ModeField mode={mode} />
      <label className="ap-field">
        <span className="ap-label">{PAGE_COPY.tournamentFilter}</span>
        <select className="ap-select" defaultValue={selected ?? ""} name="t">
          <option value="">{PAGE_COPY.allTournaments}</option>
          {tournaments.map((tournament) => (
            <option key={tournament.id} value={tournament.id}>
              {tournament.name}
            </option>
          ))}
        </select>
      </label>
      <button className="ap-btn ap-btn--compact" type="submit">
        Filtrar
      </button>
    </form>
  );
}
