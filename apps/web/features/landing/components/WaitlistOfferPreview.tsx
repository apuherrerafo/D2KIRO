"use client";

import { useState, type FormEvent } from "react";

type Step = "email" | "confirm" | "offer" | "payment" | "free";

export function WaitlistOfferPreview() {
  const [step, setStep] = useState<Step>("offer");
  const [interested, setInterested] = useState(false);
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setStep("confirm"); }
  function confirm() { setStep(interested ? "payment" : "free"); }
  function offer() { setStep("offer"); }
  function free() { setStep("free"); }
  function email() { setStep("email"); }
  function chooseOffer() { setInterested(true); setStep("email"); }
  function chooseFree() { setInterested(false); setStep("email"); }

  return <div className="ld-offer-preview">
    <p className="ld-kicker">GGCOPILOT · EARLY ACCESS</p>
    <div key={step} className="ld-offer-step" aria-live="polite">
    {step === "email" && <><h2 id="ld-waitlist-title">Join the waitlist</h2><p>Leave your email to get updates about the draft coach.</p><form onSubmit={submit}><label htmlFor="preview-email">Email address</label><input id="preview-email" className="ap-input" type="email" placeholder="you@example.com" required autoComplete="off" /><button className="ld-offer-primary" type="submit">Join the free waitlist</button></form>{!interested && <div className="ld-offer-reminder"><strong>Still thinking about the founding offer?</strong><p>The special first-year price is $4.99. Future availability of this offer isn’t guaranteed.</p><button className="ld-offer-link" type="button" onClick={offer}>See the offer again ↗</button></div>}<p className="ld-offer-note">A subscription will be required to use the draft coach. The product is in development.</p><button className="ld-offer-link" onClick={offer}>← Back to the offer</button></>}
    {step === "confirm" && <><h2 id="ld-waitlist-title">Check your inbox</h2><p>Open the confirmation link in your email to join the waitlist.</p><button className="ld-offer-primary" onClick={confirm}>Continue</button><button className="ld-offer-link" onClick={email}>← Back</button></>}
    {step === "offer" && <><h2 id="ld-waitlist-title">ggcopilot is more than Plus.</h2><p>A clearer call for every draft. A special first year for those who join early.</p><div className="ld-offer-card"><p className="ld-offer-card-label">FOUNDING OFFER · DOTA 2 DRAFT COACH</p><div className="ld-offer-comparison"><div className="ld-offer-regular"><span>Regular price / year</span><del>$39.99</del></div><div className="ld-offer-price"><strong>$4.99</strong><span>USD / first year</span></div></div><p className="ld-offer-card-intro">One year of the draft coach, at a founding price.</p><ul><li>Hero suggestions that adapt as the draft unfolds</li><li>See counters, team synergy and position fit</li><li>Recommendations informed by your hero pool</li><li>Understand the signals behind each suggestion</li></ul><p className="ld-offer-start">Your year starts when the product is available.</p><button className="ld-offer-primary ld-offer-white" onClick={chooseOffer}>Continue with the offer <span aria-hidden="true">↗</span></button><button className="ld-offer-outline" onClick={chooseFree}>Skip for now</button><p className="ld-offer-card-foot">Join the waitlist free and decide when the product is ready.</p></div><p className="ld-offer-note">The draft coach is in development. A subscription will be required to use it. Renewal and refund terms are still being defined.</p></>}
    {step === "payment" && <><h2 id="ld-waitlist-title">Your founding offer</h2><p>Your first year is $4.99 USD and starts when the product becomes available.</p><p className="ld-offer-note" role="status">Payment is not available yet.</p><button className="ld-offer-primary" onClick={offer}>Back to the offer</button><button className="ld-offer-link" onClick={free}>Stay on the free waitlist</button></>}
    {step === "free" && <><h2 id="ld-waitlist-title">You’re on the waitlist</h2><p>We’ll keep you updated on the draft coach. A subscription will be required to use it when it becomes available.</p><button className="ld-offer-primary" onClick={offer}>See the offer again</button></>}
    </div>
  </div>;
}
