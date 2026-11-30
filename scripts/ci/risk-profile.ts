// TSK-274 — perfil de riesgo de un cambio y aplicabilidad de las dos compuertas pesadas (`intelligence-ci`, `r1-certification`).
//
// `R0`..`R3` son PERFILES DE RIESGO. El perfil `R1` (estilos aislados) NO tiene relación con `r1-certification`.
//
// AUTORIDAD: ci.yml ejecuta este archivo desde el checkout de la rama PREDETERMINADA, junto a su `review-policy.ts` y su
// `docs/reviews/policy.json` (fuente de `criticalPaths`). El PR no puede aportar ni el clasificador ni la lista.
// Cualquier duda termina en `REQUIRED`: sólo la salida exacta `decision=NOT_APPLICABLE` omite pruebas.

import { appendFileSync, readFileSync } from "node:fs";

export type RiskProfile = "R0" | "R1" | "R2" | "R3";
export type Decision = "REQUIRED" | "NOT_APPLICABLE";

/** Devuelve las rutas críticas del cambio. `null` en `classify` = autoridad no disponible. */
export type CriticalMatcher = (files: string[]) => string[];

export interface ClassifiedPath {
  path: string;
  profile: RiskProfile;
  reason: string;
}
export interface Classification {
  profile: RiskProfile;
  reasons: string[];
  paths: ClassifiedPath[];
}
export interface CiEvent {
  /** `github.event_name`. */
  eventName: string;
  /** `github.ref`. */
  ref: string;
  /** `github.event.pull_request.base.ref`. */
  baseRef: string;
}

/** Única rama con protección que además verifica los cambios a CI (`release-gate` -> `independent-review`). */
export const PROTECTED_BRANCH = "release/mvp-beta";

const ORDER: RiskProfile[] = ["R0", "R1", "R2", "R3"];

// Orden deliberado: documentación primero (un documento sobre auth sigue siendo documento); después lo sensible; después el resto.
const DOCUMENTATION = [/^docs\/(?!r1\/).+\.md$/, /^docs\/agents\/hub\.html$/, /^docs\/reviews\/[^/]+\.(raw\.txt|review\.json)$/];
const SENSITIVE = /auth|session|login|steam|account|token|secret|admin|access|proxy|middleware|migration/i;
const STYLES = [/^apps\/web\/(app|components|features)\/.+\.css$/, /^apps\/web\/(components|features)\/.+\/styles\.ts$/];
const BOUNDED = [
  /^apps\/web\/app\/(?!api\/).+\.tsx?$/,
  /^apps\/web\/(components|features)\/.+\.tsx?$/,
  /^apps\/engine\/src\/(draft|draft-protocol|draft-history|live)\/.+\.ts$/,
  /^apps\/engine\/src\/(.+\/)?fixtures\/.+\.(ts|json)$/,
];

function classifyPath(path: string, critical: Set<string>): ClassifiedPath {
  const as = (profile: RiskProfile, reason: string): ClassifiedPath => ({ path, profile, reason });
  if (critical.has(path)) return as("R3", "criticalPaths");
  if (DOCUMENTATION.some((rule) => rule.test(path))) return as("R0", "documentacion o administracion");
  if (SENSITIVE.test(path)) return as("R3", "nombre sensible (auth, sesion, acceso, secretos, migraciones)");
  if (STYLES.some((rule) => rule.test(path))) return as("R1", "estilos aislados");
  if (BOUNDED.some((rule) => rule.test(path))) return as("R2", "funcionalidad acotada, contratos, adaptadores o fixtures");
  return as("R3", "ruta no reconocida");
}

export function classify(files: string[], criticalMatcher: CriticalMatcher | null): Classification {
  const failClosed = (reason: string): Classification => ({ profile: "R3", reasons: [reason], paths: [] });
  if (criticalMatcher === null) return failClosed("autoridad criticalPaths no disponible");
  if (files.length === 0) return failClosed("diff vacio o indeterminable");
  const critical = new Set(criticalMatcher(files));
  const paths = files.map((file) => classifyPath(file, critical));
  const profile = paths.reduce<RiskProfile>((top, item) => (ORDER.indexOf(item.profile) > ORDER.indexOf(top) ? item.profile : top), "R0");
  return { profile, reasons: [...new Set(paths.filter((item) => item.profile === profile).map((item) => item.reason))], paths };
}

/**
 * Disparadores: sólo datos que GitHub fija en el evento. Nada de títulos, etiquetas, cuerpo del PR ni mensajes de commit.
 *  - push a la rama protegida: llega por un PR ya verificado; el push no certifica.
 *  - PR hacia la rama protegida con perfil R0/R1: no aplica.
 *  - todo lo demás se ejecuta. Un push a otra rama también: su check queda pegado al SHA y podría satisfacer
 *    el check requerido de un PR posterior hacia la rama protegida sin haber ejecutado nada.
 */
export function decide(event: CiEvent, profile: RiskProfile): Decision {
  if (event.eventName === "push" && event.ref === `refs/heads/${PROTECTED_BRANCH}`) return "NOT_APPLICABLE";
  if (event.eventName === "pull_request" && event.baseRef === PROTECTED_BRANCH && (profile === "R0" || profile === "R1")) return "NOT_APPLICABLE";
  return "REQUIRED";
}

const SHA = /^[0-9a-f]{40}$/;

/** `--no-renames`: un renombrado aporta la ruta vieja y la nueva. `null` = no se pudo determinar. */
function changedFiles(base: string, head: string): string[] | null {
  if (!SHA.test(base) || !SHA.test(head)) return null;
  const diff = Bun.spawnSync(["git", "diff", "--name-only", "--no-renames", "-z", `${base}...${head}`], { stdout: "pipe", stderr: "pipe" });
  return diff.exitCode === 0 ? diff.stdout.toString().split("\0").filter(Boolean) : null;
}

async function trustedMatcher(): Promise<CriticalMatcher | null> {
  try {
    // Especificador no literal: el módulo vive en la rama predeterminada y puede no existir en la rama que prueba este archivo.
    const specifier = "./review-policy";
    const authority = await import(specifier);
    const policy = authority.parsePolicy(readFileSync(authority.POLICY_FILE, "utf8"));
    return policy === null ? null : (files) => authority.criticalMatches(files, policy);
  } catch {
    return null;
  }
}

async function main(env: Record<string, string | undefined>): Promise<void> {
  const event: CiEvent = { eventName: env.EVENT_NAME ?? "", ref: env.EVENT_REF ?? "", baseRef: env.BASE_REF ?? "" };
  const files = event.eventName === "pull_request" ? changedFiles(env.BASE_SHA ?? "", env.HEAD_SHA ?? "") : null;
  const result = classify(files ?? [], await trustedMatcher());
  const decision = decide(event, result.profile);
  // Las rutas son texto del PR: van serializadas y con prefijo, nunca al inicio de una línea (comandos `::` de Actions).
  const report = [
    `perfil de riesgo: ${result.profile}${event.eventName === "push" ? " (en push no se clasifica el diff)" : ""}`,
    `motivos: ${result.reasons.join("; ")}`,
    ...result.paths.map((item) => `- ${item.profile} ${JSON.stringify(item.path)} (${item.reason})`),
    `intelligence-ci y r1-certification: ${decision}${decision === "NOT_APPLICABLE" ? " (NO se ejecutan; no equivale a PASS)" : " (se ejecutan)"}`,
  ].join("\n");
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, `\n\`\`\`text\n${report.replaceAll("```", "'''")}\n\`\`\`\n`);
  console.log(report);
  console.log(`decision=${decision}`); // ÚLTIMA línea: es lo único que lee ci.yml
}

if (import.meta.main) await main(process.env);
