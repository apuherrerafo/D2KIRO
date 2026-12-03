# Política de una revisión independiente con evidencia

**R-001 sigue ABIERTO y NO aceptado (issue #130).** Esta política no lo cierra ni lo acepta: lo hace explícito y limita dónde puede usarse una revisión solo-Claude.

## Qué es cada cosa
- **Revisión INTERNA**: una pasada de Claude con contexto nuevo (sin historial del autor), con un prompt versionado en `docs/reviews/prompts/`. Comparte modelo y puntos ciegos con quien escribió el código. **Nunca se llama "independiente".** Registro: `reviewer.provider = "claude-internal"`, con `promptId`, `promptSha256` e `isolation: "fresh-context"`.
- **Revisión independiente**: una revisión realizada por una persona o herramienta independiente del autor, registrada con un proveedor admitido (`openai`, `anthropic`, `google`, `human:<login>`, etc.). El responsable declara esa independencia; el verificador no puede comprobarla por sí solo. Se conserva el vínculo al SHA, el hash del diff, la salida cruda y el tratamiento de hallazgos graves.

## Reglas (las aplica `scripts/ci/verify-review-evidence.ts`, leyendo política y prompts de la rama predeterminada, nunca del PR)
| Cambio | Exigido |
|---|---|
| **Estándar** (resto) | Una revisión declarada independiente, con evidencia verificable. |
| **Crítico** (autenticación, scoring activo, CI/compuertas/hooks, secretos de arranque, la propia política y sus prompts) | Una revisión declarada independiente, con evidencia verificable. Una pasada interna no basta. |

Rutas críticas: `docs/reviews/policy.json` (`criticalPaths`). Cambiar la política o un prompt es, a su vez, un cambio crítico.

## Qué garantiza y qué no
- Garantiza: la evidencia está ligada al diff exacto y al head vigente (hash recalculado con git), el prompt es el versionado en `master` (hash), la salida cruda es íntegra y sus hallazgos coinciden con el registro.
- **No** garantiza independencia ni autentica quién escribió la salida cruda (R-001). El responsable debe verificar que el revisor sea independiente del autor; el proveedor declarado, por sí solo, no demuestra esa independencia.
- Sin política válida en `master` el verificador cae a la regla anterior (2 proveedores distintos). Nunca se relaja en silencio.

## Cómo registrar una pasada interna
```
bun run scripts/ci/record-review.ts --internal security --tool "claude-code" --model <id> --raw <salida> --base <sha-base>
bun run scripts/ci/record-review.ts --internal correctness --tool "claude-code" --model <id> --raw <salida> --base <sha-base>
```
Cada pasada se lanza en un subagente nuevo cuyo prompt es exactamente el archivo versionado.
