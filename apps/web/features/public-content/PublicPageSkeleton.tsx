import { LandingNav } from "@/features/landing/components/LandingNav";
import "@/features/landing/landing.css";
import "./public-content.css";

export function PublicPageSkeleton() {
  return <div className="pc-page" data-theme="dark" lang="en">
    <LandingNav />
    <main className="pc-content pc-loading" aria-busy="true">
      <p className="ap-skeleton-status-hidden" role="status">Loading page</p>
      <div className="pc-loading-shapes" aria-hidden="true">
        <span className="ap-skeleton-shape ap-skeleton-eyebrow" />
        <span className="ap-skeleton-shape ap-skeleton-heading" />
        <span className="ap-skeleton-shape ap-skeleton-description" />
        <div className="ap-skeleton-cards"><span className="ap-skeleton-shape" /><span className="ap-skeleton-shape" /><span className="ap-skeleton-shape" /></div>
      </div>
    </main>
  </div>;
}
