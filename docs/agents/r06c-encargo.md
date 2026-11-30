# D2KIRO LIVE — R06-C: adaptadores de PandaScore y Steam (encargo, sin ejecutar)

## 0. Estado y precondiciones
- Ticket `TSK-275` en `ready`, sin código. Pasa a `doing` (con `/dispatch`) sólo por orden del propietario.
- Base: `release/mvp-beta` con R06-B fusionado (PR #182, `2e526f88b9ab3881acd01e9f911ca7ee068a6e43`) o posterior.
- TSK-272 está cerrada. Comprobar al empezar que no haya otra ficha en `doing` de la misma herramienta (WIP=1).
- Worktree nuevo desde esa base, con `bun install --frozen-lockfile` y `.husky/_` activado.

## 1. Objetivo
Funciones **puras** que convierten una respuesta cruda de proveedor en los contratos de
`apps/engine/src/esports/contracts`. Entrada: texto crudo y hora de adquisición inyectada. Salida: entidades del
contrato más una lista de rechazos con motivo. Nunca lanzan por datos del proveedor.

- PandaScore: torneos y series (upcoming, running, past) → `Tournament`, `Series`, `Game`, `Broadcast`,
  `PandaScoreTeam`.
- Steam `GetLiveLeagueGames` → `LiveSnapshot` (con `Draft`, `PlayerStats`, `Participant`, `Observer`, `SteamTeam`).

Fuera: clientes HTTP, claves, red, Match Resolver (`ProviderMatchLink` no se produce), collector, estado "en vivo",
persistencia, API, `apps/web`, `recommendation/`, `signals/`, `live/`, dependencias nuevas.

## 2. Qué reutilizar del prototipo R5.1
Origen: repositorio local del propietario `d2kiro-live-prototype-v1`, fuera del monorepo y sin remoto verificado,
@ `a9fc52e` (código `70a99e5`), **NOT_CERTIFIED**. Lo reutilizado
cuenta como código nuevo: se prueba y se revisa aquí. Evaluación por lectura completa de `steam.ts`, `privacy.ts` y
`types.ts`; de `opendota.ts`, `liveStatus.ts`, `catalog.ts` y `snapshot.ts` sólo se miraron sus declaraciones; sus
pruebas no se leyeron ni se ejecutaron.

| Pieza | Decisión | Motivo |
|---|---|---|
| PandaScore | **Escribir de cero** | No se encontró ninguna referencia a PandaScore en el prototipo |
| `steam.ts`: validación de forma, filtro por registro, deduplicado por `match_id`, respaldo de `hero_id` desde `players` cuando el scoreboard trae 0, héroes ≤ 0 descartados | **Adaptar** | Lógica útil y acorde con I07 |
| `steam.ts`: `response.json()` sobre todo el cuerpo | **No reutilizar** | `lobby_id` y `team_logo` pierden precisión; el contrato los exige como texto exacto |
| `steam.ts`: `series_type` y victorias de serie con `?? 0` | **No reutilizar** | Inventa ceros (I05, I13) |
| `steam.ts`: `slice(0, 5)`, descarte de `league_id` ≤ 0, `netWorthLead` (exige diez jugadores y valores > 0) | **Reescribir** | El contrato pide netWorth por lado cuando todos los de ese lado lo traen, y admite 0 |
| `steam.ts`: estadísticas | **Ampliar** | Faltan oro, ítems, posición, cooldowns, respawn, observadores, torres, barracas, Roshan |
| `steam.ts`: `safeMessage`, `fetchSteamLive` | **Diferir** | Pertenecen al cliente HTTP |
| `privacy.ts` (filtro de identificadores y rangos) | **Diferir** | Es la frontera de salida pública; se retoma al crear la API |
| `liveStatus.ts`, `snapshot.ts` | **Diferir** | Estado "en vivo" y fusión: collector y resolver |
| `catalog.ts`, `opendota.ts` | **Fuera** | Fuente OpenDota, no prevista en R06 |
| `data/*.json` | **Prohibido copiar** | Capturas de proveedor (I11) |

## 3. Reglas que los tipos no garantizan
- Toda respuesta es input externo: validar antes de construir. `heroId()` lanza con 0: 0 es ausencia.
- `pandaScoreId()` y `steamId()` sólo exigen texto no vacío: validar el formato antes.
- Enteros de 64 bits: extraerlos del **texto** sin pasar por `number` (F06). `abilities` duplicadas (F07): no
  interpretarlas ni depender de ellas.
- `team` 0 y 1 son lados; cualquier otro valor es observador.
- Fechas: sólo mediante `utcTimestamp()`; si no normaliza, se omite el campo.
- Dato ausente se omite; nunca 0, `false` ni lista vacía inventados. Desaparecer no es terminar (I10).
- `stream_delay_s` no es latencia de video (I09). El tier de PandaScore se copia tal cual.
- Mensajes de rechazo sin el cuerpo recibido, sin `account_id` y sin URLs.

## 4. Datos de cuenta (decidido por el propietario el 2026-11-30)
- `account_id` se usa **exclusivamente en memoria para identificación interna**.
- No se persiste, no se publica y no se registra en logs, mensajes de rechazo, errores, journal ni fichas.
- `name` de jugador o de observador: el adaptador no lo emite (la autorización no lo incluye).
- Los crudos de prueba usan identificadores inventados.

## 5. write_scope (en la ficha)
`apps/engine/src/esports/adapters/**` (incluidas pruebas y crudos sintéticos). Las pruebas no van en `esports/tests/`:
`hygiene.test.ts` limita allí los imports. Cambiar contratos o fixtures exige ampliar el alcance.

## 6. Orden
1. Respuestas crudas sintéticas completas de ambos proveedores (hoy sólo hay F06 y F07 en crudo).
2. Lectura segura de enteros de 64 bits, vista en rojo con `JSON.parse`.
3. Adaptador Steam. 4. Adaptador PandaScore. 5. Cierre.

## 7. Aceptación
- Los escenarios F01-F13, F15 y F16 se obtienen mapeando crudos sintéticos (F14 es del resolver).
- Caso malformado por regla: registro rechazado con motivo, el resto se conserva.
- Deterministas, sin red, sin secretos, sin dependencias nuevas; `bun test src/esports` y `tsc` del motor en verde.
- Cada candado visto en rojo.
- Prueba de que ningún rechazo ni error contiene un `account_id` de la entrada.

## 8. Arrastrado de R06-B (decidir dentro del ticket)
- `NonStaleAvailability` admite `lastObservedAt` en `absent`/`unknown`: los adaptadores no lo emiten.
- `LinkEvidence` y `Team` sin consumidores. `declaredBy` admite `"steam"`: para el Match Resolver.
- `SNAPSHOT_WITH_OBSERVERS` sin netWorth por lado; prueba de I09 de poco alcance.
- Journal: `evt-20261129-291/292/293` repetidos; elegir identificadores libres comprobando la base.

## 9. Roles, revisión y límites
Autor previsto: `kiro-nativo`; si no puede ejecutar terminal, decidir al abrir quién la opera (no cuenta como
revisor). Revisión según `docs/reviews/POLICY.md` de `master`; si no toca rutas críticas, dos familias: Codex y una
pasada Claude aislada, pidiendo desde el inicio `N. SEVERIDAD — archivo: resumen`, BASE, HEAD y veredicto. Sin push,
PR, merge ni deploy sin orden. Sin infraestructura nueva y sin tocar producción.
