export type ConsentState = {
  advertising: boolean;
  measurement: boolean;
};

const CONSENT_STORAGE_KEY = "d2copilot-consent-v1";
const CONSENT_EVENT = "d2copilot:consent";
const NO_CONSENT: ConsentState = { advertising: false, measurement: false };

function isConsentState(value: unknown): value is ConsentState {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return typeof record.advertising === "boolean" && typeof record.measurement === "boolean";
}

function readStoredConsent(): ConsentState | null {
  if (typeof window === "undefined") return null;
  const stored = window.localStorage.getItem(CONSENT_STORAGE_KEY);
  if (stored === null) return null;
  try {
    const parsed: unknown = JSON.parse(stored);
    return isConsentState(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function hasConsentChoice(): boolean {
  return readStoredConsent() !== null;
}

export function getConsent(): ConsentState {
  return readStoredConsent() ?? NO_CONSENT;
}

export function setConsent(consent: ConsentState): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(consent));
  window.dispatchEvent(new CustomEvent<ConsentState>(CONSENT_EVENT, { detail: consent }));
}

export { CONSENT_EVENT };
