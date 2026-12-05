"use client";

import Link from "next/link";
import type { MouseEvent, ReactNode } from "react";

export function HomeLink({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  function returnToTop(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || window.location.pathname !== "/") return;
    event.preventDefault();
    if (window.location.hash) window.history.replaceState(window.history.state, "", "/");
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  return <Link href="/" className={className} aria-label={label} onClick={returnToTop}>{children}</Link>;
}
