"use client";

import { useEffect, useRef, useState } from "react";
import { ActionQuiet } from "@/design/canonical/primitives";
import SpecularButton from "@/components/app-shell/SpecularButton";
import { WaitlistSignupPanel } from "@/features/waitlist";
import { WaitlistOfferPreview } from "./WaitlistOfferPreview";
import "./waitlist-offer-preview.css";
import copilotPlayer from "@/public/brand/copilot-player.jpg";

export function LandingWaitlist({ siteKey }: { siteKey: string | null }) {
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLDivElement>(null);
  const origin = useRef<DOMRect | null>(null);
  const closing = useRef(false);

  useEffect(() => {
    if (!open || !panel.current) return;
    const dialog = panel.current;
    dialog.showModal();
    const start = origin.current;
    const end = dialog.getBoundingClientRect();
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || dialog.closest('[data-motion="reduced"]');
    if (start && end.width > 0 && end.height > 0 && !reduced && typeof dialog.animate === "function") {
      dialog.animate(
        [
          { transform: `translate(${start.left - end.left}px, ${start.top - end.top}px) scale(${start.width / end.width}, ${start.height / end.height})`, borderRadius: "32px" },
          { transform: "translate(0, 0) scale(1, 1)", borderRadius: "20px" },
        ],
        { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" },
      );
      dialog.querySelector<HTMLElement>(".ld-waitlist-dialog-content")?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 100, easing: "ease-out" });
    }
    dialog.querySelector<HTMLInputElement>('input[type="email"]')?.focus();
  }, [open]);

  function handleOpen() { closing.current = false; origin.current = trigger.current?.querySelector("button")?.getBoundingClientRect() ?? null; setOpen(true); }
  function handleClose() {
    const dialog = panel.current;
    if (!dialog || closing.current) return;
    closing.current = true;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || dialog.closest('[data-motion="reduced"]');
    if (reduced || typeof dialog.animate !== "function") { dialog.close(); return; }
    dialog.dataset.closing = "true";
    const animation = dialog.animate([{ opacity: 1, transform: "translateY(0) scale(1)" }, { opacity: 0, transform: "translateY(10px) scale(.98)" }], { duration: 240, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" });
    animation.finished.then(() => { if (dialog.open) dialog.close(); }).catch(() => {});
  }
  function handleClosed() { closing.current = false; setOpen(false); }

  return (
    <div ref={trigger} className="ld-hero-waitlist" data-open={open}>
      <SpecularButton size="lg" radius={18} intensity={1.8} idleIntensity={0.7} thickness={2} glow={1.4} shineSize={16} autoAnimate speed={0.2} followMouse proximity={250} onClick={handleOpen}>Join the waitlist</SpecularButton>
      {open && (
        <dialog ref={panel} className="ld-hero-waitlist-panel" aria-labelledby="ld-waitlist-title" onClose={handleClosed} onCancel={(event) => { event.preventDefault(); handleClose(); }}>
          <div className="ld-waitlist-close"><ActionQuiet onPress={handleClose}>Close</ActionQuiet></div>
          <div className="ld-waitlist-dialog-content">
            <div className="ld-waitlist-form-column">
              {process.env.NODE_ENV === "development" && <WaitlistOfferPreview />}
              {process.env.NODE_ENV !== "development" && <><p className="ld-kicker">GGCOPILOT · EARLY ACCESS</p><h2 id="ld-waitlist-title">Join the waitlist</h2><p>Leave your email and confirm it to join the ggcopilot waitlist.</p><WaitlistSignupPanel siteKey={siteKey} /></>}
            </div>
            <div className="ld-waitlist-visual">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="ld-waitlist-visual-image" src={copilotPlayer.src} alt="" />
            </div>
          </div>
        </dialog>
      )}
    </div>
  );
}
