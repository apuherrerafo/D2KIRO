"use client";

import { usePathname } from "next/navigation";
import { RouteSkeleton } from "@/components/app-shell/RouteSkeleton";
import { PublicPageSkeleton } from "@/features/public-content/PublicPageSkeleton";

export default function Loading() {
  const pathname = usePathname();
  if (["/", "/about", "/faq", "/how-it-works", "/methodology", "/blog", "/contact", "/privacy", "/terms", "/matches"].includes(pathname)) return <PublicPageSkeleton />;
  return <RouteSkeleton label="Cargando…" testId="route-loading" visuallyHiddenLabel />;
}
