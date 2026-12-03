import domains from "./disposable-domains.json";

// Correos de usar y tirar. La lista es una copia de github.com/disposable-email-domains/disposable-email-domains (CC0, dominio
// público), tomada el 2026-12-03; se actualiza copiando el archivo de nuevo. No es exhaustiva: salen dominios nuevos todo el tiempo.

const DISPOSABLE = new Set<string>(domains);

/** `email` ya normalizado. También cuenta un subdominio de un dominio de la lista. */
export function isDisposableEmail(email: string): boolean {
  const labels = email.slice(email.lastIndexOf("@") + 1).split(".");
  return labels.slice(0, -1).some((_, index) => DISPOSABLE.has(labels.slice(index).join(".")));
}
