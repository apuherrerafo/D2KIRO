import { afterAll, beforeEach, beforeAll, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { HOOKS_DIR, type RepoFamily, editPayload, makeRepoFamily, removeRepoFamily, runHook, ticket } from "./hook-test-utils";

// TSK-266 — "no veo ninguna ficha" no es "no hay restricciones". Sin una carpeta de fichas que se pueda recorrer
// entera, el hook y el gate bloquean; una carpeta vacía es válida.

let fam: RepoFamily;
let tasks: string;

beforeAll(() => {
  fam = makeRepoFamily();
  tasks = join(fam.main, "docs", "agents", "tasks");
});
afterAll(() => {
  removeRepoFamily(fam);
});
beforeEach(() => {
  rmSync(join(fam.main, "docs"), { recursive: true, force: true });
  mkdirSync(join(fam.main, "docs", "agents"), { recursive: true });
});

async function edit(...parts: string[]): Promise<{ code: number; stderr: string }> {
  const payload = editPayload(join(fam.main, ...parts), fam.main);
  return runHook("pretooluse-edit-guard.sh", payload, { cwd: fam.main, projectDir: fam.main, fam });
}

function contract(command: "check" | "list", dir = tasks): { code: number; out: string } {
  const res = Bun.spawnSync(["python3", "-B", join(HOOKS_DIR, "ticket_contract.py"), command, dir]);
  return { code: res.exitCode, out: `${res.stdout.toString()}${res.stderr.toString()}` };
}

const MISSING: Array<[string, () => void]> = [
  ["la carpeta no existe", () => {}],
  ["en su lugar hay un archivo", () => writeFileSync(tasks, "no soy una carpeta\n")],
  ["falta docs/ entero", () => rmSync(join(fam.main, "docs"), { recursive: true, force: true })],
];

for (const [label, prepare] of MISSING) {
  test(`hook: ${label} -> bloquea código, datos curados y fichas nuevas`, async () => {
    prepare();
    const res = await edit("apps", "engine", "x.ts");
    expect(res.code).toBe(2);
    expect(res.stderr).toContain("carpeta de fichas");
    expect((await edit("data", "curated", "x.json")).code).toBe(2);
    expect((await edit("docs", "agents", "tasks", "TSK-1.md")).code).toBe(2);
  });

  test(`gate y tablero: ${label} -> exit distinto de 0 con motivo`, () => {
    prepare();
    for (const command of ["check", "list"] as const) {
      const res = contract(command);
      expect(res.code).toBe(1);
      expect(res.out).toContain("carpeta de fichas");
    }
  });
}

test("carpeta vacía: válida para el hook, el gate y el tablero", async () => {
  mkdirSync(tasks);
  expect((await edit("apps", "x.ts")).code).toBe(0);
  expect(contract("check")).toEqual({ code: 0, out: "" });
  expect(contract("list").out.trim()).toBe("[]");
});

test("estructura malformada (ficha sin cabecera, ficha no UTF-8): sigue bloqueando", async () => {
  for (const content of [Buffer.from("sin cabecera\n"), Buffer.from([0x2d, 0x2d, 0x2d, 0x0a, 0xff, 0xfe, 0x0a])]) {
    mkdirSync(tasks, { recursive: true });
    writeFileSync(join(tasks, "TSK-2.md"), content);
    expect((await edit("apps", "x.ts")).code).toBe(2);
    expect(contract("check").code).toBe(1);
  }
});

test("una subcarpeta enlazada no esconde la ficha en doing", async () => {
  mkdirSync(tasks);
  const elsewhere = join(fam.base, "fichas-enlazadas");
  mkdirSync(join(elsewhere, "docs", "agents", "tasks"), { recursive: true });
  ticket(elsewhere, "TSK-3.md", { id: "TSK-3", state: "doing", write_scope: '["eval/**"]' });
  symlinkSync(join(elsewhere, "docs", "agents", "tasks"), join(tasks, "enlace"), "junction");
  expect((await edit("apps", "x.ts")).code).toBe(2);
});

test("una subcarpeta que no se puede listar no se salta en silencio", () => {
  mkdirSync(join(tasks, "privada"), { recursive: true });
  // Permisos reales no son portables (Windows / root en CI): se hace fallar el listado dentro del proceso.
  const script = [
    "import os, sys",
    "from pathlib import Path",
    "sys.path.insert(0, sys.argv[1])",
    "import _hook_lib as lib",
    "real = os.scandir",
    "def scandir(path='.'):",
    "    if os.path.basename(str(path)) == 'privada':",
    "        raise PermissionError('denegado')",
    "    return real(path)",
    "os.scandir = scandir",
    "try:",
    "    lib.load_tickets(Path(sys.argv[2]))",
    "except lib.GuardBlocked as exc:",
    "    print(exc); sys.exit(7)",
  ].join("\n");
  const res = Bun.spawnSync(["python3", "-B", "-c", script, HOOKS_DIR, tasks]);
  expect(res.exitCode).toBe(7);
});

test("tablero: el texto de fichas, journal, PROGRESS y evolve se escapa en el HTML", async () => {
  mkdirSync(tasks);
  const marca = (n: string) => `<img src=x onerror=${n}>`;
  writeFileSync(join(tasks, "TSK-3.md"), `---\nid: "TSK-3${marca("a")}"\ntitle: "${marca("b")}"\nstate: ready\nmoscow: "${marca("c")}"\npreferred_tool: "${marca("d")}"\n---\n`);
  const agents = join(fam.main, "docs", "agents");
  writeFileSync(join(agents, "PROGRESS.md"), `## FASE ACTUAL\nx\n\n## SIGUIENTE PASO\n${marca("e")}\n\n## HISTORIAL\n`);
  writeFileSync(join(agents, "journal.md"), `- [${marca("f")}] tool:${marca("g").replaceAll(" ", "_")} ticket:T result:ok — ${marca("h")}\n`);
  writeFileSync(join(agents, "evolve-report.md"), `${marca("i")}\n`);
  const run = Bun.spawnSync(["bun", join(HOOKS_DIR, "..", "hub.ts")], { cwd: fam.main });
  expect(run.exitCode).toBe(0);
  const html = await Bun.file(join(agents, "hub.html")).text();
  expect(html).not.toContain("<img");
  expect(html).toContain("&lt;img src=x onerror=b&gt;");
});

test("tablero: sin eventos estructurados, las líneas crudas del journal también se escapan", async () => {
  mkdirSync(tasks);
  const agents = join(fam.main, "docs", "agents");
  writeFileSync(join(agents, "journal.md"), "- libre <img src=x>\n");
  expect(Bun.spawnSync(["bun", join(HOOKS_DIR, "..", "hub.ts")], { cwd: fam.main }).exitCode).toBe(0);
  expect(await Bun.file(join(agents, "hub.html")).text()).not.toContain("<img");
});

test("tablero: la comilla simple también se escapa", async () => {
  mkdirSync(tasks);
  writeFileSync(join(tasks, "TSK-5.md"), `---\nid: TSK-5\ntitle: "x' onmouseover='alert(1)"\nstate: ready\n---\n`);
  expect(Bun.spawnSync(["bun", join(HOOKS_DIR, "..", "hub.ts")], { cwd: fam.main }).exitCode).toBe(0);
  const html = await Bun.file(join(fam.main, "docs", "agents", "hub.html")).text();
  expect(html).not.toContain("x' onmouseover='");
  expect(html).toContain("x&#39; onmouseover=&#39;alert(1)");
});

test("tablero: las claves entrecomilladas o con espacio antes de ':' se muestran igual que se gobiernan", () => {
  mkdirSync(tasks);
  writeFileSync(join(tasks, "TSK-4.md"), `---\n"id": TSK-4\ntitle : "Tarea"\n"state": doing\n'moscow' : must\n"assigned_tool": codex\n---\n`);
  const [t] = JSON.parse(contract("list").out);
  expect(t).toMatchObject({ state: "doing", wipTool: "codex", problem: "" });
  expect(t.fields).toMatchObject({ id: "TSK-4", title: "Tarea", moscow: "must", assigned_tool: "codex" });
});

// TSK-270 — el tablero no deja espacios al final de línea (las interpolaciones vacías de las plantillas los dejaban).
async function hub(): Promise<string> {
  const run = Bun.spawnSync(["bun", join(HOOKS_DIR, "..", "hub.ts")], { cwd: fam.main });
  expect(run.exitCode).toBe(0);
  return Bun.file(join(fam.main, "docs", "agents", "hub.html")).text();
}
const TRAILING = /[ \t]+(?=\r?\n|$)/;
const sinHora = (html: string) => html.replace(/(<title>HUB del ecosistema — )[^<]*/, "$1");
const ficha = (name: string, lines: string[]) => writeFileSync(join(tasks, name), `---\n${lines.join("\n")}\n---\n`);

test("tablero sin avisos ni tarjetas: columnas vacías y ningún espacio al final de línea", async () => {
  mkdirSync(tasks);
  const html = await hub();
  expect(html).not.toMatch(TRAILING);
  expect(html).not.toContain('class="wip-alert"');
  expect(html).not.toContain('class="ficha-alert"');
  expect(html.match(/<div class="empty">—<\/div>/g)).toHaveLength(6);
});

test("tablero con avisos y tarjetas: conserva el contenido y no deja espacios al final de línea", async () => {
  mkdirSync(tasks);
  ficha("TSK-10.md", ["id: TSK-10", 'title: "dos  espacios   internos"', "state: doing", "moscow: must", "assigned_tool: codex"]);
  ficha("TSK-11.md", ["id: TSK-11", "title: otra", "state: doing", "attempts: 3", "assigned_tool: codex"]);
  ficha("TSK-12.md", ["id: TSK-12", "state: inventado"]);
  const agents = join(fam.main, "docs", "agents");
  writeFileSync(join(agents, "journal.md"), "- [2026-01-01T00:00] tool:x ticket:T result:ok — nota con cola   \r\n");
  writeFileSync(join(agents, "evolve-report.md"), "sugerencia   \n\notra\t\n");
  const html = await hub();
  expect(html).not.toMatch(TRAILING);
  expect(html).toContain("WIP=2 en codex");
  expect(html).toContain("Ficha inválida TSK-12.md");
  expect(html).toContain('<div class="card-title">dos  espacios   internos</div>');
  expect(html).toContain("intentos: 3");
  expect(html).toContain("🟡 necesita tu decisión");
  expect(html).toContain("nota con cola");
  expect(html).toContain("<div>sugerencia");
});

test("tablero: dos generaciones con las mismas fuentes son idénticas salvo la hora del título", async () => {
  mkdirSync(tasks);
  ficha("TSK-13.md", ["id: TSK-13", "title: estable", "state: ready"]);
  expect(sinHora(await hub())).toBe(sinHora(await hub()));
});

// TSK-270 — el gate de simplicidad no confunde "git falló" con "no hay nada que revisar".
const GATE = join(HOOKS_DIR, "..", "verify-simplicity.sh");
// El literal se arma al ejecutar para que este archivo no dispare el propio gate.
const SECRETO = `const api_key = ${JSON.stringify("abcd1234efgh5678")};\n`;
const gateEnv = (extra: Record<string, string> = {}): Record<string, string> => ({
  ...(Object.fromEntries(Object.entries(process.env).filter(
    ([k, v]) => v !== undefined && !k.startsWith("GIT_") && !["BASH_ENV", "VERIFY_DIFF_BASE", "GITHUB_ACTIONS", "GITHUB_BASE_REF"].includes(k),
  )) as Record<string, string>),
  ...extra,
});

describe("verify-simplicity: contexto git y fallos de git", () => {
  const dirs: string[] = [];
  afterAll(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));
  const temp = (prefix: string): string => {
    const d = realpathSync.native(mkdtempSync(join(tmpdir(), prefix)));
    dirs.push(d);
    return d;
  };
  const git = (cwd: string, ...args: string[]) => {
    const r = Bun.spawnSync(["git", "-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd, env: gateEnv() });
    if (r.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr.toString()}`);
    return r.stdout.toString().trim();
  };
  const put = (root: string, path: string, content: string) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  };
  const manifest = `${JSON.stringify({ packageManager: `bun@${Bun.version}` })}\n`;
  function repo(): string {
    const dir = temp("d2k-gate-");
    git(dir, "init", "-q", "-b", "main");
    put(dir, "package.json", manifest);
    put(dir, "docs/agents/journal.md", "- primera\n- segunda\n");
    put(dir, "docs/agents/tasks/.gitkeep", "");
    put(dir, "apps/engine/src/a.ts", "export {};\n");
    put(dir, "apps/web/lib/b.ts", "export {};\n");
    git(dir, "add", "-A");
    git(dir, "commit", "-q", "-m", "base");
    return dir;
  }
  function gate(cwd: string, extra: Record<string, string> = {}): { code: number; out: string } {
    const r = Bun.spawnSync(["bash", GATE], { cwd, env: gateEnv(extra) });
    return { code: r.exitCode ?? -1, out: r.stdout.toString() + r.stderr.toString() };
  }
  const rechaza = (r: { code: number; out: string }, motivo: string) => {
    expect(r.out).toContain(motivo);
    expect(r.out).not.toContain("Verificación de simplicidad superada");
    expect(r.code).not.toBe(0);
  };

  test("repositorio válido y limpio: pasa", () => {
    expect(gate(repo()).code).toBe(0);
  });

  test("repositorio sin ningún commit (bootstrap): pasa", () => {
    const dir = temp("d2k-boot-");
    git(dir, "init", "-q", "-b", "main");
    put(dir, "package.json", manifest);
    put(dir, "docs/agents/tasks/.gitkeep", "");
    git(dir, "add", "-A");
    expect(gate(dir).code).toBe(0);
  });

  test("worktree enlazado: pasa y sigue detectando un secreto sin seguimiento", () => {
    const main = repo();
    const linked = join(temp("d2k-link-"), "wt");
    git(main, "worktree", "add", "-q", "-b", "otra", linked);
    expect(gate(linked).code).toBe(0);
    put(linked, "suelto.ts", SECRETO);
    rechaza(gate(linked), "secretos");
  }, 30_000); // varias corridas del gate: no caben en los 5 s por defecto bajo carga

  test("entorno de hook legítimo (GIT_DIR y GIT_INDEX_FILE del propio worktree): pasa", () => {
    const main = repo();
    const linked = join(temp("d2k-hook-"), "wt");
    git(main, "worktree", "add", "-q", "-b", "otra", linked);
    for (const dir of [main, linked]) {
      const gitDir = git(dir, "rev-parse", "--absolute-git-dir");
      expect(gate(dir, { GIT_DIR: gitDir }).code).toBe(0);
      expect(gate(dir, { GIT_DIR: gitDir, GIT_INDEX_FILE: join(gitDir, "index") }).code).toBe(0);
    }
  }, 30_000); // varias corridas del gate: no caben en los 5 s por defecto bajo carga

  test("directorio fuera de git: falla con motivo", () => {
    const dir = temp("d2k-nogit-");
    put(dir, "package.json", manifest);
    put(dir, "docs/agents/tasks/.gitkeep", "");
    rechaza(gate(dir, { GIT_CEILING_DIRECTORIES: dirname(dir) }), "no se puede verificar el repositorio");
  });

  test("GIT_DIR inválido: falla con motivo", () => {
    const dir = repo();
    rechaza(gate(dir, { GIT_DIR: join(dir, "no-existe") }), "no se puede verificar el repositorio");
  });

  test("GIT_DIR de otro repositorio: no revisa el repo equivocado", () => {
    const dir = repo();
    const otro = repo();
    put(dir, "suelto.ts", SECRETO);
    rechaza(gate(dir, { GIT_DIR: join(otro, ".git") }), "no se puede verificar el repositorio");
  });

  test("GIT_WORK_TREE de otro árbol: falla", () => {
    const dir = repo();
    rechaza(gate(dir, { GIT_WORK_TREE: repo() }), "no se puede verificar el repositorio");
  });

  test("GIT_INDEX_FILE inexistente (inventarios vacíos): falla", () => {
    const dir = repo();
    rechaza(gate(dir, { GIT_INDEX_FILE: join(dir, "no-hay-indice") }), "no se puede verificar el repositorio");
  });

  test("desde un subdirectorio (rutas relativas vacías): falla", () => {
    const dir = repo();
    const sub = join(dir, "apps", "web");
    put(dir, "apps/web/package.json", manifest);
    git(dir, "add", "-A");
    rechaza(gate(sub), "no se puede verificar el repositorio");
  });

  // Cada comando git del que depende un control, roto de a uno. BASH_ENV define `git` como función dentro del gate.
  const CRITICOS: [string, string][] = [
    ["inventario de package.json", "ls-files*-z*package.json"],
    ["diff de dependencias", "diff*--cached*"],
    ["diff de secretos", "diff*--ignore-cr-at-eol HEAD"],
    ["archivos sin seguimiento", "ls-files*--others*"],
    ["lista append-only", "ls-tree*"],
    ["diff append-only", "diff*-U0*"],
    ["inventario del motor", "ls-files*apps/engine/src/\\*"],
    ["inventario de señales", "ls-files*apps/engine/src/signals/*"],
    ["inventario web", "ls-files*-- apps/web/\\*"],
    ["inventario de loopback", "ls-files*apps/web/features/*"],
    ["resolución de HEAD", "rev-parse*HEAD*"],
  ];
  test.each(CRITICOS)("falla un comando git crítico (%s): el gate falla", (_nombre, patron) => {
    const dir = repo();
    const shim = join(temp("d2k-shim-"), "shim.sh");
    const glob = patron.replaceAll(" ", "\\ ");
    writeFileSync(shim, `git() {\n  case "$*" in\n    ${glob}) return 128 ;;\n  esac\n  command git "$@"\n}\n`);
    rechaza(gate(dir, { BASH_ENV: shim }), "git falló");
  });

  test("HEAD que apunta a un objeto inexistente no se trata como repo vacío", () => {
    const dir = repo();
    put(dir, ".git/refs/heads/main", `${"1".repeat(40)}\n`);
    expect(gate(dir).code).not.toBe(0);
  });

  const violaciones: [string, string, (dir: string) => void][] = [
    ["secreto en archivo seguido", "secretos", (d) => put(d, "apps/engine/src/a.ts", SECRETO)],
    ["secreto en archivo sin seguimiento con espacios y acentos", "secretos", (d) => put(d, "una carpeta/señal nueva.ts", SECRETO)],
    ["línea borrada del journal", "append-only", (d) => put(d, "docs/agents/journal.md", "- primera\n")],
    ["dependencia de producción sin marca", "PRODUCCIÓN", (d) => {
      put(d, "apps/web/package.json", '{\n  "dependencies": {\n    "x": "1.0.0"\n  }\n}\n');
      git(d, "add", "-A");
    }],
    ["bind abierto en el motor", "0.0.0.0", (d) => put(d, "apps/engine/src/a.ts", 'export const H = "0.0.0.0";\n')],
    ["red en señales", "fetch(", (d) => {
      put(d, "apps/engine/src/signals/s.ts", "export const f = () => fetch('x');\n");
      git(d, "add", "-A");
    }],
    ["HTML crudo en web", "dangerouslySetInnerHTML", (d) => put(d, "apps/web/lib/b.ts", "const x = { dangerouslySetInnerHTML: 1 }; <div dangerouslySetInnerHTML={x} />;\n")],
    ["loopback en código de navegador", "loopback", (d) => put(d, "apps/web/lib/b.ts", `export const U = "http://${["127", "0", "0", "1"].join(".")}:4000";\n`)],
  ];
  test.each(violaciones)("control preservado: %s", (_nombre, motivo, cambio) => {
    const dir = repo();
    cambio(dir);
    rechaza(gate(dir), motivo);
  });

  const recibos = (out: string) => out.split(/\r?\n/).filter((line) => line.includes("VERIFY_RECEIPT"));

  test("recibo: en verde hay exactamente uno, con la base y el HEAD revisados", () => {
    const dir = repo();
    const base = git(dir, "rev-parse", "HEAD");
    expect(recibos(gate(dir).out)).toEqual([`VERIFY_RECEIPT base=${base} head=${base}`]);
    put(dir, "nuevo.ts", "export {};\n");
    git(dir, "add", "-A");
    git(dir, "commit", "-q", "-m", "cambio");
    const head = git(dir, "rev-parse", "HEAD");
    expect(recibos(gate(dir, { VERIFY_DIFF_BASE: base }).out)).toEqual([`VERIFY_RECEIPT base=${base} head=${head}`]);
  }, 30_000); // varias corridas del gate: no caben en los 5 s por defecto bajo carga

  test("recibo: con una violación no se emite", () => {
    const dir = repo();
    put(dir, "suelto.ts", SECRETO);
    const r = gate(dir);
    expect(r.code).toBe(1);
    expect(recibos(r.out)).toEqual([]);
  });

  test("recibo: si el HEAD se mueve durante la ejecución, falla sin recibo", () => {
    const dir = repo();
    const shim = join(temp("d2k-shim-"), "mueve.sh");
    writeFileSync(shim, 'git() {\n  if [ "$1" = ls-tree ]; then command git -c user.name=t -c user.email=t@t commit -q --allow-empty -m x; fi\n  command git "$@"\n}\n');
    const r = gate(dir, { BASH_ENV: shim });
    rechaza(r, "el HEAD cambió");
    expect(recibos(r.out)).toEqual([]);
  });

  test("una ref de reemplazo no esconde el cambio cuando se juzga contra una base", () => {
    const dir = repo();
    const base = git(dir, "rev-parse", "HEAD");
    put(dir, "clave.ts", SECRETO);
    git(dir, "add", "-A");
    git(dir, "commit", "-q", "-m", "con secreto");
    git(dir, "replace", base, git(dir, "rev-parse", "HEAD"));
    rechaza(gate(dir, { VERIFY_DIFF_BASE: base }), "secretos");
  });

  test("un archivo seguido y borrado del disco no rompe los inventarios", () => {
    const dir = repo();
    rmSync(join(dir, "apps/web/lib/b.ts"));
    expect(gate(dir).code).toBe(0);
  });
});
