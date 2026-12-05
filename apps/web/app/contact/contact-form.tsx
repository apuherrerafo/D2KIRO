"use client";

import { useEffect, useRef, useState, type FormEvent, type SyntheticEvent } from "react";
import { ActionQuiet } from "@/design/canonical/primitives";
import SpecularButton from "@/components/app-shell/SpecularButton";
import copilotPlayer from "@/public/brand/copilot-player.jpg";

export function ContactForm() {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLDivElement>(null);
  const origin = useRef<DOMRect | null>(null);
  const closing = useRef(false);

  useEffect(() => {
    if (!open || !dialog.current) return;
    const panel = dialog.current;
    panel.showModal();
    const start = origin.current;
    const end = panel.getBoundingClientRect();
    if (start && end.width && end.height && !window.matchMedia("(prefers-reduced-motion: reduce)").matches && typeof panel.animate === "function") {
      panel.animate([{ transform: `translate(${start.left - end.left}px, ${start.top - end.top}px) scale(${start.width / end.width}, ${start.height / end.height})`, borderRadius: "32px" }, { transform: "translate(0, 0) scale(1, 1)", borderRadius: "20px" }], { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" });
      panel.querySelector<HTMLElement>(".ld-waitlist-dialog-content")?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 100, easing: "ease-out" });
    }
    panel.querySelector<HTMLInputElement>("#contact-name")?.focus();
  }, [open]);

  function handleOpen() { closing.current = false; setStatus("idle"); origin.current = trigger.current?.querySelector("button")?.getBoundingClientRect() ?? null; setOpen(true); }
  function handleClose() {
    const panel = dialog.current;
    if (!panel || closing.current || status === "sending") return;
    closing.current = true;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || typeof panel.animate !== "function") { panel.close(); return; }
    panel.dataset.closing = "true";
    const animation = panel.animate([{ opacity: 1, transform: "translateY(0) scale(1)" }, { opacity: 0, transform: "translateY(10px) scale(.98)" }], { duration: 240, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" });
    animation.finished.then(() => { if (panel.open) panel.close(); }).catch(() => {});
  }
  function handleCancel(event: SyntheticEvent<HTMLDialogElement>) { event.preventDefault(); handleClose(); }
  function handleClosed() { closing.current = false; setOpen(false); }
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;
    const data = new FormData(event.currentTarget);
    setStatus("sending");
    try {
      const response = await fetch("/api/contact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: data.get("name"), email: data.get("email"), message: data.get("message") }) });
      if (!response.ok) { setStatus("error"); return; }
      setStatus("sent");
    } catch { setStatus("error"); }
  }

  return <div ref={trigger} className="contact-trigger">
    <SpecularButton size="lg" radius={18} intensity={1.8} idleIntensity={0.7} thickness={2} glow={1.4} shineSize={16} autoAnimate speed={0.2} followMouse proximity={250} onClick={handleOpen}>Contact us</SpecularButton>
    {open && <dialog ref={dialog} className="ld-hero-waitlist-panel contact-dialog" aria-labelledby="contact-dialog-title" onClose={handleClosed} onCancel={handleCancel}>
      <div className="ld-waitlist-close"><ActionQuiet onPress={handleClose}>Close</ActionQuiet></div>
      <div className="ld-waitlist-dialog-content">
        <div className="ld-waitlist-form-column">
          <p className="ld-kicker">GGCOPILOT · CONTACT</p>
          <h2 id="contact-dialog-title">Send us a message.</h2>
          {status === "sent" && <p role="status">Your message has been sent. Thank you for getting in touch.</p>}
          {status !== "sent" && <><p>Questions, ideas, or feedback? We’d love to hear from you.</p>
            <form className="contact-form" onSubmit={handleSubmit}>
              <label htmlFor="contact-name">Name</label><input id="contact-name" name="name" type="text" autoComplete="name" placeholder="Your name" maxLength={100} required />
              <label htmlFor="contact-email">Email</label><input id="contact-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" maxLength={254} required />
              <label htmlFor="contact-message">Message</label><textarea id="contact-message" name="message" rows={4} placeholder="How can we help?" maxLength={4000} required />
              {status === "error" && <p role="alert">We couldn’t send your message. Please try again later.</p>}
              <button type="submit" disabled={status === "sending"}>{status === "sending" ? "Sending…" : "Send message"}</button>
            </form></>}
        </div>
        <div className="ld-waitlist-visual">{/* eslint-disable-next-line @next/next/no-img-element */}<img className="ld-waitlist-visual-image" src={copilotPlayer.src} alt="" /></div>
      </div>
    </dialog>}
  </div>;
}
