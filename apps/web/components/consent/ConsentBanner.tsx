"use client";

import { useSyncExternalStore } from "react";
import { CONSENT_EVENT, hasConsentChoice, setConsent } from "@/lib/analytics";
import styles from "./ConsentBanner.module.css";

function subscribeToConsent(onStoreChange: () => void): () => void {
  window.addEventListener(CONSENT_EVENT, onStoreChange);
  return () => window.removeEventListener(CONSENT_EVENT, onStoreChange);
}

function consentBannerSnapshot(): boolean {
  return !hasConsentChoice();
}

function hiddenOnServer(): boolean {
  return false;
}

export function ConsentBanner() {
  const visible = useSyncExternalStore(subscribeToConsent, consentBannerSnapshot, hiddenOnServer);

  function handleAcceptAll() {
    setConsent({ advertising: true, measurement: true });
  }

  function handleRejectOptional() {
    setConsent({ advertising: false, measurement: false });
  }

  if (!visible) return null;
  return (
    <aside aria-label="Preferencias de medición y publicidad" className={styles.banner} role="region">
      <div className={styles.copy}>
        <h2>Tu control de medición</h2>
        <p>Con tu permiso medimos uso agregado y mostramos promociones propias o patrocinios directos. No activamos redes publicitarias sin aprobación.</p>
      </div>
      <div className={styles.actions}>
        <button className={`${styles.button} ${styles.buttonSecondary}`} onClick={handleRejectOptional} type="button">Rechazar opcionales</button>
        <button className={styles.button} onClick={handleAcceptAll} type="button">Aceptar</button>
      </div>
    </aside>
  );
}
