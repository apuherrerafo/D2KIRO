#!/bin/bash
set -euo pipefail

ERRORS=0
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "🦴 Verificando reglas del proyecto..."

# Al juzgar contra una base explícita, una ref de reemplazo no puede cambiar lo que esa base contiene. Se fija aquí
# porque quien lanza el gate puede no lograr transmitir su entorno.
if [ -n "${VERIFY_DIFF_BASE+x}" ]; then
  export GIT_NO_REPLACE_OBJECTS=1
fi

# --- Contexto git (fail-closed) ---
# "git no pudo responder" nunca es "no hay nada que revisar" (TSK-270). Se inspecciona el worktree cuya raíz es el
# directorio actual. Las variables GIT_* no se limpian (los hooks las exportan con razón); sólo se exige que lleven al
# mismo árbol y al mismo gitdir que git encuentra sin ellas, y que el índice en uso contenga el package.json raíz.
no_verificable() {
  echo "❌ ERROR: no se puede verificar el repositorio: $1"
  exit 1
}
git_fail() {
  echo "❌ ERROR: git falló (git $1): el gate no puede verificar el repositorio."
  exit 1
}
sin_ubicacion() {
  env -u GIT_DIR -u GIT_WORK_TREE -u GIT_COMMON_DIR git "$@"
}

ROOT=$(sin_ubicacion rev-parse --show-toplevel 2>/dev/null) || no_verificable "'$PWD' no es un worktree git."
GITDIR=$(sin_ubicacion rev-parse --absolute-git-dir 2>/dev/null) || no_verificable "no se resuelve el gitdir de '$PWD'."
PREFIX=$(sin_ubicacion rev-parse --show-prefix 2>/dev/null) || no_verificable "no se resuelve la raíz de '$PWD'."
[ -z "$PREFIX" ] || no_verificable "se ejecuta desde '$PREFIX'; hay que correrlo desde la raíz '$ROOT'."
ENV_ROOT=$(git rev-parse --show-toplevel 2>/dev/null) || no_verificable "el entorno GIT_* no lleva a un worktree."
ENV_GITDIR=$(git rev-parse --absolute-git-dir 2>/dev/null) || no_verificable "el entorno GIT_* no lleva a un gitdir."
if ! [ "$ENV_ROOT" -ef "$ROOT" ] || ! [ "$ENV_GITDIR" -ef "$GITDIR" ]; then
  no_verificable "las variables GIT_* apuntan a otro repositorio ('$ENV_ROOT'), no a '$ROOT'."
fi
git ls-files --error-unmatch -- package.json >/dev/null 2>&1 \
  || no_verificable "el índice en uso no contiene el package.json raíz."

TMP=$(mktemp -d) || no_verificable "no se pudo crear un directorio temporal."
trap 'rm -rf "$TMP"' EXIT

# --- Toolchain: pin canónico de Bun (fail-fast, ANTES de correr cualquier código con Bun) ---
# R0/Task 31 (TOOLCHAIN_VERSION_DRIFT): la ÚNICA fuente manual de la versión de Bun es
# `package.json#packageManager` en la raíz, en formato cerrado `bun@<semver exacto>`. LOCAL, CI y
# Docker consumen ese mismo valor; acá se verifica que el binario `bun` que va a interpretar el
# resto del gate coincide EXACTAMENTE con ese pin. Sin red, sin escrituras, determinista. Falla
# cerrado ante ausencia, formato no exacto o mismatch -- no se avisa y se deja pasar.
PM_RAW=$(grep -E '"packageManager"[[:space:]]*:' package.json 2>/dev/null | head -n1) || true
EXPECTED_PM=$(printf '%s\n' "$PM_RAW" | sed -E 's/.*"packageManager"[[:space:]]*:[[:space:]]*"([^"]*)".*/\1/')
if ! printf '%s' "$EXPECTED_PM" | grep -qE '^bun@[0-9]+\.[0-9]+\.[0-9]+$'; then
  echo "❌ ERROR: package.json#packageManager ausente o no es 'bun@<semver exacto>' (valor leído: '${EXPECTED_PM:-<ausente>}')."
  exit 1
fi
EXPECTED_BUN_VERSION="${EXPECTED_PM#bun@}"

# Resolución del binario real de bun SIN red: `bun` en PATH, la ruta de instalación estándar, o
# el symlink de `bunx` como último recurso -- Windows/Git Bash confirmado con `bun` fuera de PATH
# pero `bunx` resolviendo por symlink a ~/.bun/bin/bun.
GUARD_BUN_BIN=""
if command -v bun >/dev/null 2>&1; then
  GUARD_BUN_BIN="$(command -v bun)"
elif [ -x "$HOME/.bun/bin/bun" ]; then
  GUARD_BUN_BIN="$HOME/.bun/bin/bun"
elif command -v bunx >/dev/null 2>&1; then
  GUARD_BUNX_RESOLVED=$(readlink "$(command -v bunx)" 2>/dev/null) || true
  if [ -n "$GUARD_BUNX_RESOLVED" ] && [ -x "$GUARD_BUNX_RESOLVED" ]; then
    GUARD_BUN_BIN="$GUARD_BUNX_RESOLVED"
  fi
fi
if [ -z "$GUARD_BUN_BIN" ]; then
  echo "❌ ERROR: no se encontró el binario de bun para validar el pin de toolchain (package.json fija bun@${EXPECTED_BUN_VERSION})."
  exit 1
fi

ACTUAL_BUN_VERSION="$("$GUARD_BUN_BIN" --version 2>/dev/null | tr -d '[:space:]')" || true
if [ "$ACTUAL_BUN_VERSION" != "$EXPECTED_BUN_VERSION" ]; then
  echo "❌ ERROR: Bun toolchain drift -- package.json fija bun@${EXPECTED_BUN_VERSION} pero 'bun --version' dice '${ACTUAL_BUN_VERSION:-<desconocido>}'."
  echo "   Instalá la versión exacta antes de continuar: https://bun.sh/docs/installation#installing-older-versions"
  exit 1
fi
echo "🔒 Toolchain Bun OK: ${ACTUAL_BUN_VERSION} == package.json#packageManager (bun@${EXPECTED_BUN_VERSION})"

# --- Sincronización de contexto: acción EXPLÍCITA, ya no colateral de este gate ---
# R0.4/Task 27 (design.md §4.4 "Filosofía de hooks"): el nivel AFTER EDIT (este script, corrido
# desde el commit gate PreToolUse y CI; ya no desde PostToolUse/SubagentStop) es escaneo estático barato y NO debe
# tener efectos secundarios -- regenerar docs/agents/hub.html en cada Edit/Write es exactamente el
# efecto secundario que el diseño pide eliminar de este nivel. `scripts/sync-context.ts` sigue
# existiendo tal cual y se invoca a mano cuando hace falta (`bun scripts/sync-context.ts`); este
# gate ya no lo llama por su cuenta.

# --- 0. Base de comparación adaptativa (local vs. CI) ---
# Repo sin ningún commit todavía (bootstrap): `git diff ... HEAD` no existe y aborta con
# set -e (exit 128). Se usa el árbol vacío de Git como base en ese caso — mismo resultado
# práctico (todo lo trackeado cuenta como "añadido"), sin depender de que exista HEAD.
EMPTY_TREE="4b825dc642cb6eb9a060e54bf8d69288fbee4904"

# Local (commit gate PreToolUse de Claude Code, o invocación manual): el
# gate siempre miró el diff sin commitear contra HEAD -- eso NO cambia acá. Cambiarlo a
# origin/master rompería el uso real que ya tiene (revisar cambios en curso antes de commitear),
# documentado en CLAUDE.md y usado en cada sesión de esta fase.
#
# CI (GITHUB_ACTIONS=true): un checkout de Actions no tiene diff sin commitear -- `git diff HEAD`
# siempre daría vacío y el gate pasaría en falso sin revisar nada del PR. Ahí la base correcta es
# el merge-base con la rama destino (GITHUB_BASE_REF, solo presente en eventos pull_request) o,
# en un push directo a la rama por defecto, el commit anterior (HEAD~1).
#
# Base explícita (VERIFY_DIFF_BASE): la fija el decisor de entrega, que exige árbol limpio y por tanto necesita
# comparar el cambio ya commiteado contra la base publicada. Manda sobre las otras dos. Si está definida y no
# nombra un commit, falla: un diff contra una base inexistente sale vacío y no revisaría nada.

# 0 si HEAD resuelve; 1 sólo si el repo no tiene ningún commit. Cualquier otro caso aborta.
head_existe() {
  git rev-parse --verify -q HEAD >/dev/null && return 0
  local commits
  commits=$(git rev-list -n 1 --all 2>&1) || git_fail "rev-list --all"
  [ -z "$commits" ] || git_fail "rev-parse HEAD: hay commits o referencias rotas y HEAD no resuelve"
  return 1
}
# El árbol vacío sólo vale como base si de verdad no hay padre: en un clon superficial el padre existe pero no está.
base_sin_padre() {
  if head_existe; then
    local superficial linaje
    superficial=$(git rev-parse --is-shallow-repository) || git_fail "rev-parse --is-shallow-repository"
    linaje=$(git rev-list --parents -n 1 HEAD) || git_fail "rev-list --parents HEAD"
    if [ "$superficial" != "false" ] || [[ "$linaje" == *" "* ]]; then
      git_fail "rev-parse HEAD~1: el commit anterior no está disponible (¿clon superficial?)"
    fi
  fi
  DIFF_BASE="$EMPTY_TREE"
}

# SHA del HEAD que se está revisando ("none" en un repo sin commits). Se lee al empezar y otra vez antes del recibo.
leer_head() {
  if head_existe; then
    HEAD_LEIDO=$(git rev-parse --verify HEAD) || git_fail "rev-parse HEAD"
  else
    HEAD_LEIDO="none"
  fi
}
leer_head
HEAD_INICIAL="$HEAD_LEIDO"

if [ -n "${VERIFY_DIFF_BASE+x}" ]; then
  if ! DIFF_BASE=$(git rev-parse --verify -q "${VERIFY_DIFF_BASE}^{commit}"); then
    echo "❌ ERROR: VERIFY_DIFF_BASE no nombra un commit de este repo: '${VERIFY_DIFF_BASE}'."
    exit 1
  fi
elif [ "${GITHUB_ACTIONS:-}" = "true" ]; then
  if [ -n "${GITHUB_BASE_REF:-}" ]; then
    # fetch-depth:100 (ver .github/workflows/ci.yml) alcanza para un PR normal; si la rama base
    # se movió más de 100 commits desde que se abrió el PR, el fetch dirigido de abajo lo resuelve
    # igual sin depender de que ya esté en el checkout superficial.
    git fetch --no-tags --depth=100 origin "$GITHUB_BASE_REF" >/dev/null 2>&1 || true
    if git rev-parse --verify -q "origin/$GITHUB_BASE_REF" >/dev/null \
       && MERGE_BASE=$(git merge-base "origin/$GITHUB_BASE_REF" HEAD 2>/dev/null); then
      DIFF_BASE="$MERGE_BASE"
    elif git rev-parse --verify -q "HEAD~1" >/dev/null; then
      # El fetch dirigido falló (rama base inalcanzable, red caída) -- HEAD~1 es peor que un
      # merge-base real pero mejor que dejar pasar el gate en falso.
      DIFF_BASE="HEAD~1"
    else
      base_sin_padre
    fi
  elif git rev-parse --verify -q "HEAD~1" >/dev/null; then
    DIFF_BASE="HEAD~1"
  else
    base_sin_padre
  fi
elif head_existe; then
  DIFF_BASE="HEAD"
else
  DIFF_BASE="$EMPTY_TREE"
fi

# La base que de verdad se compara, resuelta a SHA, para el recibo.
if [ "$DIFF_BASE" = "$EMPTY_TREE" ]; then
  BASE_REVISADA="$EMPTY_TREE"
else
  BASE_REVISADA=$(git rev-parse --verify "${DIFF_BASE}^{commit}") || git_fail "rev-parse $DIFF_BASE"
fi

# Diff que se puede LEER aunque git llame binario a un archivo (un byte NUL, UTF-16) o la configuración pinte color o
# use un driver externo: sin esto las líneas añadidas o borradas no aparecen y las secciones 2 y 4 no miran nada.
# El diff queda en $TMP/diff: dentro de una condición o una tubería, el fallo de git se perdería.
diff_text() {
  git diff --text --no-color --no-ext-diff --no-textconv --ignore-cr-at-eol "$@" > "$TMP/diff.raw" \
    || git_fail "diff $*"
  tr -d '\000' < "$TMP/diff.raw" > "$TMP/diff"
}

# Deja en $TMP/tracked los archivos seguidos de esos pathspec y en $TMP/inv los que además están en disco.
inventario() {
  git ls-files -z -- "$@" > "$TMP/tracked" || git_fail "ls-files $*"
  local f
  while IFS= read -r -d '' f; do
    if [ -e "$f" ]; then printf '%s\0' "$f"; fi
  done < "$TMP/tracked" > "$TMP/inv"
}

# grep sobre una lista NUL de archivos; coincidencias en $TMP/hits. Un archivo que no se puede leer aborta.
buscar() {
  local lista="$1" rc=0
  shift
  xargs -0 -r env LC_ALL=C grep -d skip "$@" -- < "$lista" > "$TMP/hits" 2> "$TMP/err" || rc=$?
  if [ -s "$TMP/err" ] || { [ "$rc" -ne 0 ] && [ "$rc" -ne 123 ]; }; then
    cat "$TMP/err"
    echo "❌ ERROR: no se pudieron leer todos los archivos a revisar (grep, estado $rc)."
    exit 1
  fi
}

# --- 1. Dependencias nuevas de PRODUCCIÓN ("dependencies") ---
# Governance 2.0 (2026-08-24): devDependencies queda con bypass total (tooling de infraestructura
# rutinaria del stack Bun -- typescript, better-sqlite3, etc. -- no exige /gear-up/@depcheck ni
# marca // ALLOWED). Solo dependencies de producción sigue exigiendo la ceremonia -- es lo que
# termina en el bundle/runtime real, no una herramienta de desarrollo.
# Monorepo: no hay package.json único en la raíz del repo -- cada app tiene el suyo
# (apps/*/package.json), más el root nuevo (better-sqlite3/scripts del pipeline pro-drafter).
#
# TSK-270: se comparan los dos manifiestos COMPLETOS (el de la base y el del índice) ya analizados como JSON. Leer las
# líneas del diff dejaba pasar toda alta cuya clave "dependencies" quedara fuera del contexto.
# Es alta toda entrada de "dependencies" que no estaba en la base o cambió de versión. La excepción es la de siempre,
# marcarlo en el diff: la clave "// ALLOWED" de ESE manifiesto, con texto, añadida o modificada respecto de la base.
# `python3 -I` (aislado): un json.py del árbol revisado no puede suplantar al analizador.
# Salida: 0 sin altas pendientes de marca; 10 altas sin marca (las nombra); otra, no se pudo verificar.
IFS= read -r -d '' DEPS_PY <<'PY' || true
import json
import sys

sys.stdout.reconfigure(encoding="utf-8", errors="backslashreplace", newline="\n")


def sin_repetidas(pairs):
    obj = dict(pairs)
    if len(obj) != len(pairs):
        raise ValueError("clave repetida")
    return obj


def no_es_json(constant):
    raise ValueError(f"constante no válida en JSON: {constant}")


def leer(raw, cual):
    try:
        data = json.loads(raw.decode("utf-8-sig"), object_pairs_hook=sin_repetidas, parse_constant=no_es_json)
        if not isinstance(data, dict):
            raise ValueError("la raíz no es un objeto")
        deps = data.get("dependencies", {})
        if not isinstance(deps, dict) or not all(isinstance(v, str) for v in deps.values()):
            raise ValueError('"dependencies" no es un objeto de versiones en texto')
    except (ValueError, RecursionError) as error:
        print(f"{cual}: {error}")
        sys.exit(3)
    return deps, data.get("// ALLOWED")


partes = sys.stdin.buffer.read().split(b"\0")
if len(partes) != 2:
    print("el manifiesto contiene bytes NUL (¿UTF-16 o binario?)")
    sys.exit(3)
antes, marca_antes = ({}, None) if sys.argv[1] == "nuevo" else leer(partes[0], "base")
ahora, marca = leer(partes[1], "índice")
altas = sorted(nombre for nombre, version in ahora.items() if antes.get(nombre) != version)
if altas and not (isinstance(marca, str) and marca.strip() and marca != marca_antes):
    print(", ".join(json.dumps(nombre, ensure_ascii=False)[1:-1] for nombre in altas))
    sys.exit(10)
PY

deps_no_verificables() {
  echo "❌ ERROR: no se pudo verificar las dependencias de $1: $2"
  exit 1
}

inventario '*/package.json' 'package.json'
mapfile -d '' -t PACKAGE_JSON_FILES < "$TMP/tracked"
for pkg in "${PACKAGE_JSON_FILES[@]}"; do
  [[ "$pkg" == *node_modules* ]] && continue
  # Se leen por id de objeto: la forma `rev:ruta` la reescribe Git Bash cuando la ruta empieza por punto.
  git --literal-pathspecs ls-tree "$DIFF_BASE" -- "$pkg" > "$TMP/pkg.tree" || git_fail "ls-tree $DIFF_BASE -- $pkg"
  git --literal-pathspecs ls-files -s -- "$pkg" > "$TMP/pkg.index" || git_fail "ls-files -s -- $pkg"
  estado="nuevo"
  : > "$TMP/pkg.base"
  if [ -s "$TMP/pkg.tree" ]; then
    estado="existente"
    read -r _ _ oid _ < "$TMP/pkg.tree"
    git cat-file blob "$oid" > "$TMP/pkg.base" || git_fail "cat-file blob $oid ($DIFF_BASE, $pkg)"
  fi
  lineas=0
  while IFS= read -r _; do lineas=$((lineas + 1)); done < "$TMP/pkg.index"
  read -r _ oid etapa _ < "$TMP/pkg.index" || deps_no_verificables "$pkg" "no está en el índice."
  [ "$lineas" -eq 1 ] && [ "$etapa" = "0" ] || deps_no_verificables "$pkg" "tiene un conflicto sin resolver en el índice."
  git cat-file blob "$oid" > "$TMP/pkg.head" || git_fail "cat-file blob $oid (índice, $pkg)"
  RC=0
  DETALLE=$({ cat "$TMP/pkg.base" && printf '\0' && cat "$TMP/pkg.head"; } | python3 -I -B -c "$DEPS_PY" "$estado" 2>&1) || RC=$?
  if [ "$RC" -eq 10 ]; then
    echo "❌ ERROR: Nueva(s) dependencia(s) de PRODUCCIÓN detectada(s) en $pkg sin marcar // ALLOWED: $DETALLE"
    echo "   Pasa por /gear-up o @depcheck y añade o actualiza la clave \"// ALLOWED\" de ese package.json."
    ERRORS=$((ERRORS + 1))
  elif [ "$RC" -ne 0 ]; then
    deps_no_verificables "$pkg" "${DETALLE:-el analizador (python3) terminó con estado $RC.}"
  fi
done

# --- 2. Secretos hardcodeados ---
# Git diff es ciego a archivos nunca trackeados. Un secreto real
# en un archivo nuevo pasaría inadvertido si solo se mira el diff de lo ya trackeado -- a
# aquí también debe bloquear aunque esté en documentación o un ticket.
SECRET_PATTERN='(api[_-]?key|password|secret|token)\s*[:=]\s*["'"'"'][A-Za-z0-9_\-]{8,}'
# --ignore-cr-at-eol: un archivo que cambia de LF a CRLF (editores/herramientas de Windows) hace que
# git marque TODAS sus líneas como -/+; sin el flag, el historial viejo reaparece como "añadido" y
# dispara este patrón en falso. Una línea con contenido nuevo sigue apareciendo como '+'.
diff_text "$DIFF_BASE"
RC=0
TRACKED_SECRET_HIT=$(LC_ALL=C grep -a -E '^\+' "$TMP/diff" | LC_ALL=C grep -a -Eio "$SECRET_PATTERN") || RC=$?
if [ "$RC" -gt 1 ]; then
  echo "❌ ERROR: no se pudo buscar secretos en el diff (grep, estado $RC)."
  exit 1
fi
git ls-files -z --others --exclude-standard > "$TMP/untracked" || git_fail "ls-files --others"
buscar "$TMP/untracked" -ilE -e "$SECRET_PATTERN"
UNTRACKED_SECRET_FILES=$(cat "$TMP/hits")

if [ -n "$TRACKED_SECRET_HIT" ] || [ -n "$UNTRACKED_SECRET_FILES" ]; then
  echo "❌ ERROR: Posibles secretos hardcodeados en el diff."
  [ -n "$UNTRACKED_SECRET_FILES" ] && printf '%s\n' "$UNTRACKED_SECRET_FILES" | sed 's/^/   - /'
  ERRORS=$((ERRORS + 1))
fi

# --- 3. Fichas válidas y WIP = 1 POR HERRAMIENTA (no global) — permite paralelismo entre claude-code/codex/kiro-nativo/hermes-vps ---
# El gate no lee fichas por su cuenta: usa el mismo parser que el hook y el tablero (TSK-263,
# scripts/hooks/_hook_lib.py). Una ficha inválida es violación: nunca esconde un doing. Si el contrato no se
# puede ejecutar (sin python3, script ausente), falla cerrado.
if ! TICKET_ERRORS=$(python3 -B "$SCRIPT_DIR/hooks/ticket_contract.py" check docs/agents/tasks 2>&1); then
  echo "❌ ERROR: el contrato de fichas (docs/agents/tasks) no se cumple:"
  printf '%s\n' "$TICKET_ERRORS" | sed 's/^/   - /'
  ERRORS=$((ERRORS + 1))
fi

# --- 4. journal*.md (incluidas particiones mensuales archivadas) y ledger.md deben ser append-only ---
# La lista sale de la BASE (ls-tree), no del disco: si el archivo se borra entero, un glob sobre el
# working tree ya no lo ve y el borrado pasaría inadvertido.
git ls-tree -r --name-only "$DIFF_BASE" -- docs/agents > "$TMP/tree" || git_fail "ls-tree $DIFF_BASE"
APPEND_ONLY_FILES=$(awk '/^docs\/agents\/(journal[^\/]*\.md|ledger\.md)$/' "$TMP/tree")
for f in $APPEND_ONLY_FILES; do
  # --ignore-cr-at-eol: ver sección 2. Una línea realmente borrada/editada sigue contando.
  # Se cuentan las líneas "-" de dentro de los hunks: toda entrada empieza con "- [" y su borrado se ve como "-- [";
  # `--numstat` no sirve porque da "-" (cero) en cuanto git llama binario al archivo.
  diff_text -U0 "$DIFF_BASE" -- "$f"
  DELETED_LINES=$(LC_ALL=C awk '/^@@/ {h=1; next} h && /^-/ {d++} END {print d+0}' "$TMP/diff")
  if [ "${DELETED_LINES:-0}" -gt 0 ]; then
    echo "❌ ERROR: $f tiene líneas eliminadas. Es append-only — nunca se reescribe."
    ERRORS=$((ERRORS + 1))
  fi
done

# --- 5. Invariantes de arquitectura (hallazgo de auditoría 2026-08-22, ver CLAUDE.md/security.md) ---
# A diferencia de los controles del diff, estos tres son invariantes absolutos
# del árbol completo -- no negociables por diseño, ninguno admite `simplicity_exception`. Se
# escanean sobre archivos TRACKEADOS actuales (git ls-files), no solo el diff de este commit,
# porque una violación ya presente (introducida antes de que este check existiera) también debe
# bloquear, no solo una nueva.

inventario 'apps/engine/src/*'
buscar "$TMP/inv" -lF -e '0.0.0.0'
BIND_HIT=$(cat "$TMP/hits")
if [ -n "$BIND_HIT" ]; then
  echo "❌ ERROR: '0.0.0.0' encontrado bajo apps/engine/src/ -- el motor solo puede atarse a 127.0.0.1."
  printf '%s\n' "$BIND_HIT" | sed 's/^/   - /'
  ERRORS=$((ERRORS + 1))
fi

inventario 'apps/engine/src/signals/*'
buscar "$TMP/inv" -lF -e 'fetch('
FETCH_HIT=$(cat "$TMP/hits")
if [ -n "$FETCH_HIT" ]; then
  echo "❌ ERROR: 'fetch(' encontrado bajo apps/engine/src/signals/ -- cero red en el camino caliente, ningún SignalScorer llama a la red."
  printf '%s\n' "$FETCH_HIT" | sed 's/^/   - /'
  ERRORS=$((ERRORS + 1))
fi

inventario 'apps/web/*'
buscar "$TMP/inv" -lE -e 'dangerouslySetInnerHTML[[:space:]]*='
DSIH_HIT=$(cat "$TMP/hits")
if [ -n "$DSIH_HIT" ]; then
  echo "❌ ERROR: 'dangerouslySetInnerHTML' encontrado bajo apps/web/ -- prohibido en toda la app, React escapa por defecto."
  printf '%s\n' "$DSIH_HIT" | sed 's/^/   - /'
  ERRORS=$((ERRORS + 1))
fi

# TSK-214: código de apps/web que corre en el NAVEGADOR no puede apuntar a un loopback. El motor
# vive en 127.0.0.1 desde el punto de vista del SERVIDOR de Next, nunca del navegador del
# visitante -- en Railway ese loopback no existe y la llamada falla en silencio. Bug real: los
# eventos del simulador, el pick del bot y todos los reportes del DraftFeedbackBox se perdieron
# durante semanas por esto. `next.config.ts` y `app/healthz/` quedan fuera: corren en el servidor.
# Un default guardado por `process.env` en la misma línea sí se admite: es el escape para el WS,
# que Next rewrites no puede proxear y que en producción se fija con NEXT_PUBLIC_ENGINE_WS_URL.
# `-a` en los tres filtros: con un byte NUL, el grep de Linux manda "binary file matches" a stderr y no imprime la línea.
# `-H`: con un solo archivo grep no antepone el nombre y los filtros de abajo dependen de él.
inventario 'apps/web/features/*' 'apps/web/lib/*' 'apps/web/components/*'
buscar "$TMP/inv" -HanE -e '(127\.0\.0\.1|//localhost)'
LOOPBACK_HIT=$(LC_ALL=C grep -av '^[^:]*\.test\.[^:]*:' "$TMP/hits" \
  | LC_ALL=C grep -av 'process\.env' \
  | LC_ALL=C grep -avE '^[^:]+:[0-9]+:[[:space:]]*(//|\*|/\*)') || true
if [ -n "$LOOPBACK_HIT" ]; then
  echo "❌ ERROR: literal de loopback (127.0.0.1 / localhost) bajo apps/web/{features,lib,components} -- ese código corre en el NAVEGADOR y debe ir por el proxy '/engine' (ENGINE_HTTP_BASE_URL)."
  echo "   Si es un default de desarrollo, guárdalo con 'process.env.<VAR> ?? ...' en la misma línea."
  printf '%s\n' "$LOOPBACK_HIT" | sed 's/^/   - /'
  ERRORS=$((ERRORS + 1))
fi

# --- 6. Compilación/tipos + suite de tests + eval pesado -- YA NO viven en este commit gate ---
# R0.4/Task 27 (design.md §3.2/§4.4, requisito 4.5 c3): `tsc` + las 3 suites completas + el
# backtest/`gate.ts --enforce` corrían acá bajo VERIFY_COMMIT_GATE=1 (fijado por
# scripts/hooks/pretooluse-guard.sh en git commit/push emitidos DENTRO de una sesión de Claude
# Code) -- cobertura parcial: un push desde otra terminal, IDE o cliente gráfico lo esquivaba por
# completo (docs/agents/r0-discovery/pre-push-gate.md). Ese trabajo pesado ahora vive en:
#   - PRE-PUSH real, local, para TODO `git push` sin importar el origen -- `.husky/pre-push`
#     (R0.1/Task 5, cableado vía `core.hooksPath` con `scripts/install-git-hooks.sh`): `bun run
#     test` + `tsc --noEmit` de apps/engine y apps/web.
#   - PR/CI -- job `test` de `.github/workflows/ci.yml` (matriz engine/web/root: tsc + lint + bun
#     test), en cada push/PR a `master`.
#   - INTELLIGENCE CI -- job `intelligence-ci` de `.github/workflows/ci.yml` (R0.2A/Task 10):
#     `bun run scripts/eval/gate.ts --enforce`, el eval pesado del motor.
# `VERIFY_COMMIT_GATE=1` queda sin efecto acá a propósito -- no se duplica lo ya cableado en 5/10.
# El commit dentro de una sesión de Claude Code sigue pagando las secciones 1-5 (baratas); el
# software correctness completo y el eval `--enforce` los exige el push real y CI, no este script.

# --- Resultado ---
if [ "$ERRORS" -eq 0 ]; then
  leer_head
  if [ "$HEAD_LEIDO" != "$HEAD_INICIAL" ]; then
    echo "❌ ERROR: el HEAD cambió durante la verificación ($HEAD_INICIAL -> $HEAD_LEIDO). Vuelve a correrla."
    exit 1
  fi
  echo "✅ Verificación de simplicidad superada."
  # Recibo: qué se revisó de verdad. El decisor de entrega no acepta un exit 0 sin él (un `bash` que no transmita
  # VERIFY_DIFF_BASE compara contra otra base y el recibo lo delata).
  echo "VERIFY_RECEIPT base=$BASE_REVISADA head=$HEAD_INICIAL"
  exit 0
else
  echo "🔥 $ERRORS violación(es). Corrige antes de continuar."
  exit 1
fi
