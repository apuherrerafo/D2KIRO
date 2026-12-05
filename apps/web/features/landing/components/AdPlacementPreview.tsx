import "./ad-placement-preview.css";

/** Local design preview only. This does not load an ad network or collect data. */
export function AdPlacementPreview({ placement }: { placement: "hero" | "gallery" | "live" }) {
  if (placement === "hero") return (
    <aside className="ld-ad-preview ld-wrap ld-ad-preview--hero" aria-label="1xBet advertisement example">
      <a className="ld-ad-example" href="https://1xbet.pe/es" target="_blank" rel="noopener noreferrer sponsored" aria-label="Explore 1xBet Peru (opens in a new tab)">
        <div className="ld-ad-example__brand"><strong><span>1X</span>BET</strong><small>SPORTS &amp; ESPORTS</small></div>
        <div className="ld-ad-example__copy"><span>THE GAME GOES FURTHER</span><strong>Every match<br />has a story.</strong><span>Explore sports and esports with 1xBet.</span></div>
        <div className="ld-ad-example__end"><span className="ld-ad-example__cta">Explore 1xBet <span aria-hidden="true">↗</span></span><small>18+ · Example creative</small></div>
      </a>
    </aside>
  );
  return (
    <aside className="ld-ad-preview ld-wrap" aria-label="Advertisement placement preview">
      <div className="ld-ad-preview__heading"><span>Advertisement</span><span>Preview {placement === "gallery" ? "01" : "02"}</span></div>
      <div className="ld-ad-preview__slot">
        <span className="ld-ad-preview__mark" aria-hidden="true">AD</span>
        <div><strong>Advertising space</strong><span>Example placement · No live ad</span></div>
        <span className="ld-ad-preview__format">Responsive banner</span>
      </div>
    </aside>
  );
}
