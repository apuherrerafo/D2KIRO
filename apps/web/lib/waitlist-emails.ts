import type { WaitlistEmail } from "./waitlist-mailer";

// Texto de los tres correos de la waitlist (en inglés, como la portada). Solo texto plano: nada que escapar.
// Regla de producto: ggcopilot LIVE se anuncia como beneficio PRÓXIMO; ningún correo promete acceso ni fecha.

export function verificationEmail(link: string, removalLink?: string): WaitlistEmail {
  return {
    subject: "Confirm your email for the ggcopilot waitlist",
    text: [
      "Someone asked to join the ggcopilot waitlist with this email address.",
      "",
      "Confirm it here (the link works once and expires in 24 hours):",
      link,
      "",
      "If it was not you, ignore this email: nobody joins the waitlist without confirming.",
      ...(removalLink ? ["", "Remove your email from the waitlist:", removalLink] : []),
    ].join("\n"),
  };
}

const LIVE_AHEAD = "ggcopilot LIVE is planned as a match-following experience. It is not publicly available yet.";
const NO_ACCESS_YET = "The personalized draft coach is in development. Being on the waitlist does not give immediate access.";

export function welcomeEmail(removalLink?: string): WaitlistEmail {
  return {
    subject: "You are on the ggcopilot waitlist",
    text: ["Your email is confirmed: you are on the ggcopilot waitlist.", "", LIVE_AHEAD, "", NO_ACCESS_YET, ...(removalLink ? ["", "Remove your email from the waitlist:", removalLink] : [])].join("\n"),
  };
}

export function alreadyListedEmail(removalLink?: string): WaitlistEmail {
  return {
    subject: "You are already on the ggcopilot waitlist",
    text: [
      "You asked to join again: this email is already confirmed on the ggcopilot waitlist. There is nothing else to do.",
      "",
      LIVE_AHEAD,
      "",
      NO_ACCESS_YET,
      ...(removalLink ? ["", "Remove your email from the waitlist:", removalLink] : []),
    ].join("\n"),
  };
}
