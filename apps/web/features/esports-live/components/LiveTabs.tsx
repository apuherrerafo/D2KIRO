import Link from "next/link";
import { ESPORTS_LIVE_PATH, PAGE_COPY, VIEW_TABS } from "../constants";
import { EL } from "../styles";
import type { LiveView, SyntheticMode } from "../types";

/** Enlace de cada sección. Conserva el modo de la demostración para que revisar un estado no se pierda al navegar. */
export function viewHref(view: LiveView, mode: SyntheticMode): string {
  const params = new URLSearchParams();
  if (view !== "live") params.set("view", view);
  if (mode !== "ok") params.set("sim", mode);
  const query = params.toString();
  if (query === "") return ESPORTS_LIVE_PATH;
  return `${ESPORTS_LIVE_PATH}?${query}`;
}

/** <Dominio><Cosa>: secciones de LIVE como enlaces reales (cada una con su URL), con el patrón activo del NavBar. */
export function LiveTabs({ current, mode }: { current: LiveView; mode: SyntheticMode }) {
  return (
    <nav aria-label={PAGE_COPY.tabsLabel} className={EL.tabs} data-testid="live-tabs">
      {VIEW_TABS.map((tab) => (
        <Link aria-current={tab.view === current ? "page" : undefined} className={EL.tab} data-view={tab.view} href={viewHref(tab.view, mode)} key={tab.view}>
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

const VIEWS: readonly LiveView[] = ["live", "upcoming", "results", "tournaments"];

export function parseLiveView(value: string | null | undefined): LiveView {
  if (value && (VIEWS as readonly string[]).includes(value)) return value as LiveView;
  return "live";
}
