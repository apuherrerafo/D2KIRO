import { LAUNCH_NARRATIVE } from "../copy";
import { LandingSection } from "./LandingSection";

/** Public product preview. Publishing, community and analytics integrations remain outside this surface. */
export function LaunchNarrative() {
  return (
    <LandingSection id="draft-copilot" kicker={LAUNCH_NARRATIVE.kicker} lede={LAUNCH_NARRATIVE.lede} title={LAUNCH_NARRATIVE.title}>
      <div className="ld-launch-grid" data-integration="analytics">
        {LAUNCH_NARRATIVE.cards.map((card) => (
          <article className="ld-launch-card" key={card.title}>
            <h3 className="ld-point-title">{card.title}</h3>
            <p className="ld-point-body">{card.body}</p>
          </article>
        ))}
      </div>
    </LandingSection>
  );
}
