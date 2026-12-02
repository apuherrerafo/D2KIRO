/* LANDING-01B · top bar. The only action here is the quiet one: the single spectral commitment of the
   first view is the hero's, so the nav never competes with it. */
import { NAV_LINKS, NAV_SIGN_IN } from "../copy";
import { ENTRY_PATH } from "./EntrySection";

function NavLinks() {
  return (
    <ul className="ld-nav-links">
      {NAV_LINKS.map((link) => <li key={link.href}><a className="ld-nav-link" href={link.href}>{link.label}</a></li>)}
    </ul>
  );
}

export function LandingNav() {
  return (
    <nav aria-label="D2 Copilot" className="ld-nav" data-testid="public-nav">
      <div className="ld-wrap ld-nav-row">
        <a className="ld-wordmark" href="#hero">D2 Copilot</a>
        <NavLinks />
        <a className="ld-nav-sign-in" href={ENTRY_PATH}>{NAV_SIGN_IN}</a>
      </div>
    </nav>
  );
}
