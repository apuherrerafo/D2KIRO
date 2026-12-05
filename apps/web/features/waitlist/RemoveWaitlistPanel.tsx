"use client";

import { useState } from "react";
import { AppLink } from "@/components/app-shell/AppLink";

export function RemoveWaitlistPanel() {
  const [state, setState] = useState<"ready" | "sending" | "done" | "error">("ready");

  async function remove() {
    const token = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
    setState("sending");
    try {
      const response = await fetch("/api/waitlist/remove", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token }) });
      if (!response.ok) { setState("error"); return; }
      window.history.replaceState(null, "", window.location.pathname);
      setState("done");
    } catch { setState("error"); }
  }
  function handleRemove() { void remove(); }

  if (state === "done") return <p role="status">Your email and waitlist record have been removed.</p>;
  return <div className="ap-block"><p className="ap-hint">Use the removal link in your waitlist email, then confirm below. This removes your waitlist record.</p>
    {state === "error" && <p role="alert">This link could not be used. Request a new waitlist email and use its removal link.</p>}
    <button type="button" className="ap-btn ap-btn--solid" onClick={handleRemove} disabled={state === "sending"}>{state === "sending" ? "Removing…" : "Remove my email"}</button>
    <p><AppLink href="/waitlist">Request a new email</AppLink></p>
  </div>;
}
