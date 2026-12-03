// Candado de marca (TSK-279): la marca es `ggcopilot`. Falla si un nombre viejo reaparece como texto visible.
// Los identificadores técnicos de la lista siguen vivos a propósito: renombrarlos rompe instalaciones y exige migración.
import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

const APPS = join(import.meta.dir, "..");
const ROOTS = [join(APPS, "web"), join(APPS, "engine", "src")];
const SKIPPED_DIRS = new Set(["node_modules", ".next", "dist", "build", "coverage", "test-results"]);
// Catálogo interno del sistema de diseño: no llega a ningún jugador.
const SKIPPED_FILES = new Set(["web/design/discovery/generate.ts"]);

const OLD_NAMES = /[Dd]2[\s_-]?[Cc]o[Pp]ilot|D2KIRO|D2Kiro|GG[\s-]Copilot/;

const TECHNICAL_IDENTIFIERS = [
  /D2KIRO_[A-Z0-9_]*/g, // variables de entorno
  /#D2KIRO-[A-Z-]*/g, // marcadores de instalador
  /D2KIRO Companion/g, // nombre del programa instalado
  /D2KIRO Visual/g, // nombre del programa instalado
  /D2KIRO-Companion/g, // mutex y user-agent
  /D2KIROCompanion/g, // clave de registro de Windows
  /D2KIRO\\+(Companion|Visual)/g, // carpetas
  /"D2KIRO"/g, // cabecera del archivo cfg que se valida al reinstalar
  /apuherrerafo\/D2KIRO/g, // repositorio
];

function isComment(line: string): boolean {
  return /^\s*(\/\/|\/\*|\*|\{\/\*)/.test(line);
}

function visibleOldName(line: string): boolean {
  if (isComment(line)) return false;
  const rest = TECHNICAL_IDENTIFIERS.reduce((text, pattern) => text.replace(pattern, ""), line);
  return OLD_NAMES.test(rest);
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return SKIPPED_DIRS.has(entry.name) ? [] : sourceFiles(path);
    if (!/\.(tsx?|jsx?|html|json)$/.test(entry.name) || /\.test\./.test(entry.name)) return [];
    return [path];
  });
}

describe("marca visible", () => {
  test("el detector marca un nombre viejo y deja pasar los identificadores técnicos", () => {
    expect(visibleOldName("Show-Result ('Listo: se quitó D2KIRO')")).toBe(true);
    expect(visibleOldName("<h1>D2-Copilot</h1>")).toBe(true);
    expect(visibleOldName('label="Instalar D2KIRO Companion"')).toBe(false);
    expect(visibleOldName('const SCRIPT_END = "#D2KIRO-SCRIPT-END";')).toBe(false);
  });

  test("ningún archivo de la app muestra un nombre viejo", () => {
    const offenders = ROOTS.flatMap(sourceFiles).flatMap((path) => {
      const file = relative(APPS, path).replaceAll("\\", "/");
      if (SKIPPED_FILES.has(file)) return [];
      return readFileSync(path, "utf8")
        .split("\n")
        .flatMap((line, index) => (visibleOldName(line) ? [`${file}:${index + 1}`] : []));
    });
    expect(offenders).toEqual([]);
  });
});
