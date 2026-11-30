# Pipeline basado en riesgo, V1 (TSK-274)

## Qué decide

Si `intelligence-ci` y `r1-certification` se ejecutan o quedan `NOT_APPLICABLE`.
`test` y `verify-simplicity` se ejecutan siempre.

## Dos "R1" distintos

- **Perfil de riesgo R0–R3**: clasificación de un cambio por sus rutas. `R1` = estilos aislados.
- **`r1-certification`**: herramienta existente que certifica el programa R1 (`bun run verify:r1`).

## Perfiles

| Perfil | Rutas | PR hacia `release/mvp-beta` |
| --- | --- | --- |
| R0 | `docs/**/*.md` (salvo `docs/r1/`), `docs/agents/hub.html`, evidencia en `docs/reviews/` | NOT_APPLICABLE |
| R1 | `.css` y `styles.ts` de `apps/web/{app,components,features}` | NOT_APPLICABLE |
| R2 | resto de `apps/web/{app sin api,components,features}`; `apps/engine/src/{draft,draft-protocol,draft-history,live}` y `fixtures` | se ejecutan |
| R3 | `criticalPaths`, nombres sensibles (auth, sesión, acceso, secretos, migraciones) y toda ruta no listada | se ejecutan |

- Cambio mixto: el perfil máximo presente. Un renombrado cuenta la ruta vieja y la nueva.
- Un `.tsx` es R2: la ruta no demuestra que un componente esté aislado.
- Aplicar R1 significa que un cambio de estilos no pasa por el E2E de producto de `verify:r1`.

## Disparadores (sólo datos del evento de GitHub)

| Evento | Resultado |
| --- | --- |
| PR hacia `release/mvp-beta` | según perfil |
| PR hacia `master`, `staging/private-beta-1`, `preview/f4-canonical-light` | se ejecutan: ahí no hay `independent-review` que vigile cambios a CI |
| Push a `release/mvp-beta` (tras fusionar) | NOT_APPLICABLE |
| Push a `master` o `staging/private-beta-1` | se ejecutan: un `NOT_APPLICABLE` en verde quedaría pegado al SHA y podría satisfacer un PR posterior hacia la rama protegida |
| Push de una rama de trabajo | no dispara CI (igual que antes) y no certifica nada |
| Commit local | sin cambios |
| Release | sin cambios: `/castoff`, evidencia vigente y autorización humana |

"Objetivo funcional cumplido" no tiene un evento verificable, así que no se usa: el disparador de
integración es el PR hacia la rama protegida. No se leen títulos, etiquetas, cuerpo ni mensajes.

## Autoridad

El job `intelligence-ci` hace checkout de la rama predeterminada y ejecuta desde ahí
`scripts/ci/risk-profile.ts`, que usa `scripts/ci/review-policy.ts` y `docs/reviews/policy.json`.
La decisión ocurre antes del checkout del PR. Un clasificador ausente, con error o con salida
inesperada ejecuta las pruebas. Excepción: en un push a `release/mvp-beta` el clasificador responde
`NOT_APPLICABLE` sea cual sea el perfil, también sin autoridad (`R3`).

Límite: `ci.yml` se lee del PR. Su protección es la que ya existía: `.github/` y `scripts/ci/` están
en `criticalPaths`, y en `release/mvp-beta` `independent-review` exige revisor externo.

## PASS y NOT_APPLICABLE

- `PASS`: la prueba corrió y terminó bien (anotación `PASS`).
- `NOT_APPLICABLE`: la prueba **no corrió** (anotación y paso con ese nombre, resumen del job).
- GitHub muestra **ambos como check verde** con el mismo nombre. El rótulo sólo se ve dentro del
  job. No usarlo como evidencia de certificación.
- Un `needs` fallido, omitido o cancelado hace fallar `r1-certification` también cuando no aplica.

## Pendiente fuera de TSK-274

Ya hecho (2026-11-30): clasificador en `master` (#179, `32851871`) y rama fusionada en
`release/mvp-beta` (#180, `aeafa3c1`).

| Cambio | Tipo | Sin él |
| --- | --- | --- |
| Distinguir `NOT_APPLICABLE` en el propio check (GitHub App o protección de rama) | remoto | se ve verde igual que `PASS` |
| Push sin certificación en `master`/`staging` | remoto | siguen certificando |
| CI al empujar ramas de trabajo sin PR | `ci.yml`, no decidido | el respaldo no activa CI |
| `.husky/pre-push` exige suite y tipos en verde | local, fuera de alcance | un avance en rojo no se puede respaldar sin saltar el hook |
| Checks focalizados por perfil al hacer commit | local, no implementado | sin cambios |

## Medición histórica (GitHub check-runs, segundos)

| Cambio | Perfil con V1 | `r1-certification` antes | `intelligence-ci` antes | Con V1 |
| --- | --- | --- | --- | --- |
| PR #177 (13 archivos) | R3 | 1134 | 9 | se ejecutan, sin ahorro |
| PR #178 (8 archivos) | R0 | 1110 | 11 | no se ejecutarían |
| Push de fusión #177 (`dc83cbdd`) | push protegido | 1120 | 19 | no se ejecutarían |
| Push de fusión #178 (`8d03d4e4`) | push protegido | 1176 | 9 | no se ejecutarían |

Clasificación reproducida con la política real de `master` (`a36ccbea`). La duración con V1 **no
está medida**: falta el coste del checkout de autoridad y de cada job que cierra sin ejecutar. No se
estima ningún porcentaje. Dos PR no son una muestra representativa.

Reproducir: carpeta temporal con `review-policy.ts` y `policy.json` de `origin/master` más el
clasificador; ejecutar con `GIT_DIR` del repo y `EVENT_NAME`, `BASE_REF`, `BASE_SHA`, `HEAD_SHA`.
Duraciones: `gh api repos/<repo>/commits/<sha>/check-runs`.

## Ahorro observado (2026-11-30, GitHub check-runs, segundos)

| PR y head | Perfil | `r1-certification` | `intelligence-ci` | Anotación |
| --- | --- | --- | --- | --- |
| #181, `38491b9f` (sólo documentos) | R0 | 6 | 12 | `NOT_APPLICABLE` en ambos: no se ejecutaron |
| #182, `0c36ba38` (código y documentos) | R3 | 1104 | 14 | `PASS` en ambos |

- Lo observado: en un PR R0, `verify:r1` no corrió y su job cerró en 6 s. En las mediciones anteriores de la tabla
  de arriba, ese job tardaba entre 1110 y 1176 s: unos 18 minutos de job que un cambio R0 ya no consume.
- `intelligence-ci` no muestra una diferencia relevante.
- Límites: son una corrida por caso y cambios distintos, no el mismo cambio antes y después. `test` y
  `verify-simplicity` siguen corriendo en todos los perfiles; el hook `pre-push` local no cambia. No se estima
  porcentaje ni ahorro de coste.
