import { afterAll, describe, expect, test } from "bun:test";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { classify, decide, PROTECTED_BRANCH, type CriticalMatcher, type RiskProfile } from "./risk-profile";

// Fixtures: la lista real de rutas críticas vive en la rama predeterminada; aquí nunca se lee.
const FIXTURE_CRITICAL = [".github/", "scripts/ci/", "apps/web/proxy.ts", "apps/engine/src/signals/", "docs/release-protection.md"];
const matcher: CriticalMatcher = (files) => files.filter((f) => FIXTURE_CRITICAL.some((p) => f === p || (p.endsWith("/") && f.startsWith(p))));
const profileOf = (...files: string[]): RiskProfile => classify(files, matcher).profile;

describe("perfil por ruta", () => {
  test.each([
    ["R0", "docs/agents/tasks/TSK-900.md"],
    ["R0", "docs/agents/hub.html"],
    ["R0", "docs/reviews/abcd1234-openai.review.json"],
    ["R1", "apps/web/features/draft/styles.ts"],
    ["R1", "apps/web/app/globals.css"],
    ["R2", "apps/web/features/draft/types.ts"],
    ["R2", "apps/web/components/nav-bar/NavBar.tsx"],
    ["R2", "apps/engine/src/draft-protocol/perspective.ts"],
    ["R2", "apps/engine/src/live/fixtures/sample.json"],
  ] as const)("%s: %s", (expected, path) => {
    expect(profileOf(path)).toBe(expected);
  });

  test.each([
    ".github/workflows/ci.yml",
    "scripts/ci/risk-profile.ts",
    "scripts/hooks/commit-gate.py",
    "scripts/verify-simplicity.sh",
    "docs/release-protection.md",
    "docs/reviews/policy.json",
    "docs/reviews/prompts/security.md.bak",
    "docs/r1/golden/quality-cases-template.json",
    "docs/r1/golden/human-review-guide.md",
    "eval/baselines/v6-measured.json",
    "package.json",
    "apps/web/bun.lock",
    "apps/web/next.config.ts",
    "apps/web/proxy.ts",
    "apps/web/app/api/health/route.ts",
    "apps/web/features/auth/styles.ts",
    "apps/web/features/beta-admin/Panel.tsx",
    "apps/web/lib/session.ts",
    "apps/engine/src/signals/fixtures/x.ts",
    "apps/engine/src/recommendation/types.ts",
    "apps/engine/src/db/schema.ts",
    "apps/engine/src/server/app.ts",
    "CLAUDE.md",
    ".claude/settings.json",
    "algo/nuevo.txt",
  ])("R3: %s", (path) => {
    expect(profileOf(path)).toBe("R3");
  });
});

describe("cambios mixtos y fail-closed", () => {
  test("mixto conocido adopta el máximo presente, sin saltar a R3", () => {
    expect(profileOf("docs/agents/journal.md", "apps/web/app/globals.css")).toBe("R1");
    expect(profileOf("apps/web/app/globals.css", "apps/web/features/draft/types.ts", "docs/agents/journal.md")).toBe("R2");
  });

  test("una sola ruta R3 o desconocida arrastra todo el cambio, sin importar el orden", () => {
    expect(profileOf("docs/agents/journal.md", "algo/nuevo.txt")).toBe("R3");
    expect(profileOf("package.json", "docs/agents/journal.md")).toBe("R3");
  });

  test("criticalPaths gana a la regla de documentación (sin downgrade)", () => {
    expect(classify(["docs/release-protection.md"], matcher).reasons).toEqual(["criticalPaths"]);
  });

  test("sin autoridad o sin diff: R3", () => {
    expect(classify(["docs/agents/journal.md"], null).profile).toBe("R3");
    expect(classify([], matcher).profile).toBe("R3");
  });

  test("determinista", () => {
    const files = ["apps/web/app/globals.css", "docs/agents/journal.md"];
    expect(classify(files, matcher)).toEqual(classify(files, matcher));
  });
});

describe("disparadores", () => {
  const pr = (baseRef: string) => ({ eventName: "pull_request", ref: "refs/pull/1/merge", baseRef });
  const push = (branch: string) => ({ eventName: "push", ref: `refs/heads/${branch}`, baseRef: "" });

  test.each([
    ["R0", "NOT_APPLICABLE"],
    ["R1", "NOT_APPLICABLE"],
    ["R2", "REQUIRED"],
    ["R3", "REQUIRED"],
  ] as const)("PR a la rama protegida, perfil %s -> %s", (profile, expected) => {
    expect(decide(pr(PROTECTED_BRANCH), profile)).toBe(expected);
  });

  test.each(["master", "staging/private-beta-1", "preview/f4-canonical-light", ""])("PR a '%s' (sin independent-review): siempre se ejecuta", (base) => {
    expect(decide(pr(base), "R0")).toBe("REQUIRED");
  });

  test("push a la rama protegida no exige certificación", () => {
    expect(decide(push(PROTECTED_BRANCH), "R3")).toBe("NOT_APPLICABLE");
  });

  test("push a otra rama se ejecuta: su check en verde podría reutilizarse en un PR a la protegida", () => {
    expect(decide(push("master"), "R0")).toBe("REQUIRED");
    expect(decide(push("staging/private-beta-1"), "R0")).toBe("REQUIRED");
  });

  test.each(["workflow_dispatch", "pull_request_target", "schedule", ""])("evento '%s' no previsto: se ejecuta", (eventName) => {
    expect(decide({ eventName, ref: `refs/heads/${PROTECTED_BRANCH}`, baseRef: PROTECTED_BRANCH }, "R0")).toBe("REQUIRED");
  });
});

describe("ejecución real sobre un repo temporal", () => {
  const root = mkdtempSync(join(tmpdir(), "risk-cli-"));
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  const put = (path: string, text: string) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  // Dentro de un hook rigen GIT_INDEX_FILE/GIT_DIR: sin limpiarlos, el git de la prueba escribe en el repo REAL.
  const cleanEnv = () => Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")));
  const git = (...args: string[]): string => {
    const res = Bun.spawnSync(["git", "-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "core.hooksPath=none", ...args], { cwd: root, env: cleanEnv() });
    if (res.exitCode !== 0) throw new Error(res.stderr.toString());
    return res.stdout.toString().trim();
  };
  const commit = (message: string): string => {
    git("add", "-A");
    git("commit", "-q", "-m", message);
    return git("rev-parse", "HEAD");
  };

  git("init", "-q");
  mkdirSync(join(root, "scripts", "ci"), { recursive: true });
  copyFileSync(join(import.meta.dir, "risk-profile.ts"), join(root, "scripts", "ci", "risk-profile.ts"));
  // Doble de la autoridad: misma interfaz que `review-policy.ts` de la rama predeterminada.
  put("scripts/ci/review-policy.ts", `export const POLICY_FILE = "docs/reviews/policy.json";
export const parsePolicy = (text) => { try { return JSON.parse(text); } catch { return null; } };
export const criticalMatches = (files, policy) => [...files].filter((f) => policy.criticalPaths.some((p) => f.startsWith(p)));
`);
  put("docs/reviews/policy.json", JSON.stringify({ criticalPaths: ["critico/"] }));
  put("critico/a.txt", "a");
  const base = commit("base");
  put("docs/nota.md", "x");
  const docsOnly = commit("docs");
  git("mv", "critico/a.txt", "docs/a.md");
  const renamed = commit("saca un archivo de la ruta critica");

  const run = (over: Record<string, string> = {}) => {
    const env = { ...cleanEnv(), GITHUB_STEP_SUMMARY: "", EVENT_NAME: "pull_request", EVENT_REF: "refs/pull/1/merge", BASE_REF: PROTECTED_BRANCH, BASE_SHA: base, HEAD_SHA: docsOnly, ...over };
    const res = Bun.spawnSync(["bun", "run", "scripts/ci/risk-profile.ts"], { cwd: root, env, stdout: "pipe", stderr: "pipe" });
    expect(res.exitCode).toBe(0);
    return res.stdout.toString().trim().split("\n");
  };

  test("sólo documentación -> NOT_APPLICABLE, rotulado como no ejecutado", () => {
    const lines = run();
    expect(lines.at(-1)).toBe("decision=NOT_APPLICABLE");
    expect(lines.join("\n")).toContain("no equivale a PASS");
  });

  test("un renombrado fuera de una ruta crítica sigue siendo R3", () => {
    const lines = run({ HEAD_SHA: renamed });
    expect(lines[0]).toBe("perfil de riesgo: R3");
    expect(lines.at(-1)).toBe("decision=REQUIRED");
  });

  test.each([
    ["SHA inexistente", { HEAD_SHA: "0".repeat(40) }],
    ["SHA malformado", { BASE_SHA: "--output=x" }],
  ])("%s -> REQUIRED", (_caso, over) => {
    expect(run(over).at(-1)).toBe("decision=REQUIRED");
  });

  test("política ilegible -> REQUIRED", () => {
    put("docs/reviews/policy.json", "{");
    expect(run().at(-1)).toBe("decision=REQUIRED");
  });
});
