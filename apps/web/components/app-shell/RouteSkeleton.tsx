import { AsciiBackground } from "./AsciiBackground";

type RouteSkeletonProps = { label: string; testId: string; visuallyHiddenLabel?: boolean };

export function RouteSkeleton({ label, testId, visuallyHiddenLabel = false }: RouteSkeletonProps) {
  return (
    <main className="ap-route-skeleton" data-testid={testId} aria-busy="true">
      <AsciiBackground />
      <p className={visuallyHiddenLabel ? "ap-skeleton-status ap-skeleton-status-hidden" : "ap-skeleton-status"} role="status">{label}</p>
      <div className="ap-route-skeleton-shapes" aria-hidden="true">
        <span className="ap-skeleton-shape ap-skeleton-eyebrow" />
        <span className="ap-skeleton-shape ap-skeleton-heading" />
        <span className="ap-skeleton-shape ap-skeleton-description" />
        <div className="ap-skeleton-cards"><span className="ap-skeleton-shape" /><span className="ap-skeleton-shape" /><span className="ap-skeleton-shape" /></div>
      </div>
    </main>
  );
}
