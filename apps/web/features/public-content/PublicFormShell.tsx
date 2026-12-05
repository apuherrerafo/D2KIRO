import type { ReactNode } from "react";
import { AsciiBackground } from "@/components/app-shell/AsciiBackground";
import { LandingNav } from "@/features/landing/components/LandingNav";
import { LandingFooter } from "@/features/landing/components/LandingFooter";
import "@/features/landing/landing.css";
import "./public-content.css";

export function PublicFormShell({ children }: { children: ReactNode }) {
  return <div className="pc-page pc-form-page" data-theme="dark">
    <div className="pc-background" aria-hidden="true"><AsciiBackground minAspect={1.15} /></div>
    <LandingNav />
    {children}
    <LandingFooter />
  </div>;
}
