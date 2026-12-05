# Radar de ligas: prueba local

Proceso independiente, solo para pruebas locales, sin importar el motor. Ejecutar `bun run server.mjs` en este directorio. Escucha únicamente `127.0.0.1:3221` (`LIVE_RADAR_PORT` permite otro puerto). `GET /radar` devuelve estado agregado de las fuentes y clasificaciones; `GET /leagues` añade identificadores de liga y su clasificación provisional; `GET /calendar` muestra encuentros futuros de PandaScore. El calendario está conectado a la vista y al widget en desarrollo local; no expone jugadores ni streams y no está conectado a producción.

La clasificación sigue la política documentada del radar existente: Valve es primaria; OpenDota es respaldo y detector de discrepancias. Si no hay fuente válida, la clasificación es desconocida. Su etiqueta profesional no equivale a los tiers competitivos de Liquipedia. Cada catálogo tiene expiración, límites de tamaño, validación de duplicados y respuestas truncadas, y reintentos limitados. No habilitar publicación ni uso comercial sin revisar derechos de las fuentes y las restricciones del proyecto.

`bun test radar.test.mjs` verifica clasificación, rechazo y caducidad. La prueba comparativa efectuada el 4 de diciembre de 2026 cotejó 168 combinaciones con `classifyLeague` del motor en un proceso local temporal, sin cambiar su código: cero diferencias. También comparó 10.423 ligas reales de OpenDota, en modalidad de respaldo: cero diferencias. No se pudo comparar un catálogo real de Valve porque la fuente no respondió durante la prueba; la paridad completa queda pendiente.

Este radar no certifica emisiones: no debe utilizarse por sí solo para mostrar un stream o activar el aviso de una partida determinada.

## Calendario local experimental

Con `PANDASCORE_API_KEY` en el entorno, el proceso consulta próximos encuentros aproximadamente cada minuto (más la duración de la consulta) y mantiene una ventana máxima de frescura de diez minutos. Un error invalida de inmediato los encuentros y aumenta progresivamente el tiempo de reintento; la siguiente consulta exitosa recupera el estado. Si PandaScore informa 20 o menos solicitudes restantes, se detiene la adquisición y se reintenta con espera progresiva. La cuota de la cuenta puede compartirse con otros procesos. El calendario muestra encuentros futuros con IDs coherentes y un tier Panda conocido (S–D), dentro de los próximos 90 días. Incluye torneos pequeños y clasificatorias que el proveedor incluya: los tiers de Panda no equivalen a los de Liquipedia. Muestra equipos conocidos o dos equipos pendientes cuando el proveedor declara expresamente `TBD vs TBD`. Las fechas se entregan en UTC; fallos o páginas incompletas devuelven `unavailable`.

`GET /discovery` muestra, solo en loopback, las ediciones y fases detectadas en la misma consulta de PandaScore y si las antiguas asociaciones han sido revisadas. Es una cola efímera que se recalcula cada ciclo. El calendario ya no requiere esa revisión para mostrar programación atribuida a PandaScore; estas etiquetas no validan vínculos con Steam. No se consulta Liquipedia de forma automática. No usa modelos ni tokens de IA; sí consume solicitudes de PandaScore. El proceso solo opera mientras esté ejecutándose localmente.

`GET /inventory` registra las fases coherentes observadas en cada consulta exitosa de PandaScore, con primera y última observación y cantidad de encuentros reportados. Conserva solo los identificadores y la primera fecha de observación en `tmp/live-radar-inventory.sqlite`; tras reiniciar exige una respuesta fresca del proveedor antes de volver a mostrar eventos. Un snapshot posterior reemplaza el anterior: una fase ausente deja de aparecer sin afirmar que el torneo terminó. Ante error, datos inconsistentes o vencimiento responde `unavailable`; no los interpreta como ausencia de torneos. No cubre torneos sin partidos próximos en PandaScore y no constituye una asociación con otras fuentes. Liquipedia no está conectada.

El inventario no reemplaza los registros de identidades cuando no cambian; sí actualiza la marca de tiempo de adquisición para rechazar observaciones antiguas de otro proceso. Los reemplazos se ejecutan en una transacción inmediata y una contención falla de forma controlada. Dos conexiones se probaron para escrituras bloqueadas y snapshots fuera de orden; esto no constituye una prueba de carga ni de coordinación de cuotas entre procesos. Cada ciclo espera la finalización de todas las fuentes aun cuando una falle inesperadamente. Las respuestas de PandaScore se limitan a 5 MB durante la lectura. Cuando la respuesta tiene más de una página se obtienen dos recorridos completos y se rechaza el resultado si difieren, además de verificar totales y duplicados: esto duplica las llamadas de dichos recorridos y reduce, pero no elimina, el riesgo de una lectura inconsistente sin snapshot transaccional del proveedor.

`GET /coverage` ofrece en loopback la cantidad de encuentros recibidos, incluidos y descartados por motivo, aplicando las mismas reglas que el calendario. No permite detectar torneos que PandaScore no haya devuelto ni confirma cobertura externa. Un fallo de fuente o una observación vencida devuelve `unavailable`.

El selector local de respaldo reserva la fuente primaria para una futura integración autorizada; actualmente no existe adaptador de Liquipedia y PandaScore es la única fuente real. El selector no mezcla registros entre proveedores ni convierte una respuesta válida y vacía en un fallo. Antes de conectar una fuente se necesitan esquema real, validación y expiración propias, atribución y permisos. La etiqueta `selectedSource` solo identifica la rama interna, no certifica la fuente ni su cobertura.

`bun run open-source-probe.mjs` es una consulta manual de investigación al JSON público de dota-matches-api. Resume partidos futuros y exclusiones, sin conectar ni modificar el calendario. El proyecto de origen usa `action=parse` de Liquipedia y caché de hasta tres horas; su respuesta observada no permite establecer cuándo se actualizaron los datos originales. Por ello la herramienta informa `upstreamFreshness: unknown`, no certifica encuentros ni ejecuta consultas periódicas. Antes de cualquier integración se deben resolver los términos de acceso y reutilización, la frescura y la disponibilidad del servicio. Pruebas aisladas: `bun test open-source-probe.test.mjs`.

El campo `providerIntegrity` comprueba automáticamente que el juego y los identificadores de liga, serie y fase de cada registro de PandaScore sean consistentes entre sí. Un registro incompleto o contradictorio se excluye del calendario. Esta comprobación valida referencias internas del proveedor; no demuestra identidad con Valve ni confirma una emisión.

Para supervisar el proceso local, ejecutar `bun supervisor.mjs` con `LIVE_RADAR_PORT=3223` y la credencial en el entorno. El supervisor reinicia `server.mjs` si termina inesperadamente; los errores repetidos se reintentan con demora. Es un supervisor de procesos, no un servicio 24/7: no se inicia automáticamente con el sistema y no funciona si el equipo está apagado, suspendido o se cierra el supervisor. En la prueba local se terminó el proceso hijo, se observó su reinicio y el calendario volvió a estar disponible.

El calendario informa únicamente lo programado por PandaScore y no asigna IDs de Steam a sus encuentros. Las dos ediciones revisadas anteriormente siguen en la salida de investigación, pero ya no limitan el calendario ni certifican nuevas asociaciones. No se expone ni comprueba contenido de transmisiones. Permisos y cobertura deben verificarse antes de publicar.

Para el widget de desarrollo, arrancar este radar con `LIVE_RADAR_PORT=3223` y la web en modo desarrollo. Los logos de los equipos vienen de PandaScore, asociados al ID del equipo y al encuentro, y pasan por una ruta local con validación de origen, tipo y tamaño. Si falta o falla un logo se muestra una inicial. El widget muestra como máximo tres encuentros; «View all» abre el calendario local. La ruta no está habilitada en producción.

Pruebas: `bun test automatic-calendar.test.mjs calendar.test.mjs pagination-source.test.mjs provider-integrity.test.mjs radar.test.mjs tournament-candidates.test.mjs`. Comprobación manual local: `GET http://127.0.0.1:3223/calendar`, revisar disponibilidad, equipos, fecha UTC y ausencia de streams; repetir sin credencial, con fuente caída y después de recuperar la conexión.

## Diagnóstico de Valve (4 de diciembre de 2026)

El endpoint `GetLeagueInfoList` de dota2.com respondió HTTP 200 con cuerpo JSON `null`, no un catálogo. El radar registra `invalid_catalog`, no lo considera un catálogo vacío válido y usa OpenDota si está vigente. El endpoint alternativo de Steam consultado con la credencial local respondió 403; no se ha establecido que sea equivalente. El otro endpoint DPC consultado agotó el tiempo de espera. No se deshabilitó TLS ni se sustituyó la fuente silenciosamente. `/radar` informa la causa y el siguiente intento sin exponer datos sensibles.

PandaScore respondió en local con próximos encuentros y campos de liga, torneo, juegos y transmisiones. Sus identificadores pertenecen a PandaScore; en la muestra revisada no se encontró referencia Steam/Valve a nivel del encuentro, liga, torneo o juego. No asociarlos solo por similitud. Un calendario conjunto requiere una fuente que proporcione referencias cruzadas comprobables; un enlace de canal y un canal en línea tampoco prueban qué mapa muestra el video.

## Investigación de candidatos por nombre

`bun run check-candidates.mjs` usa `PANDASCORE_API_KEY` desde el entorno, la proyección local `/leagues` y el catálogo OpenDota. No guarda datos ni envía credenciales al navegador. Cruza nombre normalizado de competencia y número de temporada contra ligas clasificadas como profesionales; rechaza clasificatorias y entrega coincidencias repetidas como ambiguas. La salida es exclusivamente para investigación: `candidate` no significa confirmado ni debe alimentar el widget, un calendario público o un stream. Temporadas sin número y otros formatos quedan sin resolver; nombres idénticos pueden corresponder a torneos distintos.

En la prueba del 4 de diciembre de 2026 se consultaron 74 encuentros próximos, agrupados en tres combinaciones de competencia, edición y fase: dos candidatos para DreamLeague Season 30 y un grupo sin correspondencia. La coincidencia no es validación de identidad, no se midió la tasa de falsos positivos y no se confirmó ningún vínculo. Ejecutar `bun test tournament-candidates.test.mjs` para verificar los casos de edición, clasificatoria, ambigüedad y estado pendiente.

## Partidos en curso (`GET /live`)

Ligas seguidas: `LIVE_LEAGUE_IDS` (por defecto `20635`, DreamLeague 30; máximo 5). No usa claves. Bucle propio de 30 s, independiente de las visitas.

| Estado | Condición |
| --- | --- |
| Serie `reported` | Valve `GetLeagueData` la tiene empezada y sin completar, desde hace menos de 8 h, y `GetLiveGames` lista un mapa con el mismo `series_id` y la misma pareja. |
| Mapa `reported` | Su reloj avanzó respecto de la muestra más antigua de los últimos 75 s (tolera una repetida; una pausa se nota con hasta un minuto de demora), sin resultado conocido y sin victorias contadas que aún no tengan mapa identificado. |
| Mapa terminado | `winning_team_id` en el árbol de Valve o resultado en OpenDota. Nunca se vuelve a reportar. |
| Serie terminada | `is_completed`; deja de mostrarse aunque la lista LIVE la siga trayendo. |
| `unknown` | Fuente caída, dato de 90 s o más, forma inválida, o contradicción (serie abierta sin corroborar, serie listada que el árbol no conoce). |
| `none` | Solo si el árbol no tiene ninguna serie abierta y nada lo contradice. |
| Emisión | Siempre `unverified`; no se entrega ningún canal. |

OpenDota solo veta: si cae, no oculta partidos. OpenDota no es independiente de Valve.

Medido el 5 de diciembre de 2026 (observador de staging, DreamLeague 30): las victorias aparecen en el árbol pocos minutos después del final estimado de cada mapa; `matches[]` puede tardar hasta unos 16 min más que las victorias; `GetLiveGames` y OpenDota `/live` siguieron listando mapas terminados 25–33 min después de `start_time + duration` (OpenDota declara `delay` 900 s), con el reloj congelado. El final real exacto no está certificado: se estimó a partir del historial.

Qué falta para mostrar un stream: Valve no declaró `stream_ids` en ningún nodo; PandaScore declara un canal por partido pero sin ID de Valve, y unir por nombres no es prueba. Hace falta una referencia cruzada con licencia o una revisión humana del video.

### Revisión humana local de una transmisión

La web de desarrollo puede leer `tmp/live-broadcast-review.json` en el worktree. Es una confirmación manual efímera, no una asociación automática entre Valve y PandaScore. Un revisor debe observar el video y cotejar equipos y mapa con el radar antes de escribir `{ "method": "human-video", "seriesId": "...", "matchId": "...", "teams": ["...", "..."], "channel": "...", "reviewedAt": "ISO-8601 UTC" }`. Los equipos conservan el orden del radar y el canal es el usuario de Twitch en minúsculas. La revisión vence a los 120 segundos como máximo; también desaparece si cambia el mapa, falta la serie o el radar deja de confirmar datos frescos. No se renueva automáticamente ni certifica transmisiones futuras. El archivo queda fuera de Git y la ruta solo existe en desarrollo. Tras pulsar play, el iframe solo se carga si el reproductor alcanza el tamaño y visibilidad requeridos; no se inicia una emisión no revisada.

Para pausas entre mapas o series, el revisor puede confirmar visualmente el **torneo** en el canal y guardar `{ "reviews": [{ "method": "human-video", "scope": "tournament", "tournament": "...", "channel": "...", "reviewedAt": "ISO-8601 UTC" }] }`. Esta revisión acredita solo el torneo y el canal: no identifica el mapa ni asigna equipos. Sigue venciendo a los 120 segundos y no se renueva automáticamente. Se permiten hasta cinco canales revisados individualmente; si hay varios, el usuario elige. Una revisión de torneo no exige que Valve marque un mapa activo, por lo que las pausas breves no cortan el reproductor mientras la revisión continúe vigente. Las condiciones y la continuidad para uso público siguen sin estar verificadas.

Si el revisor también identifica en el video el mapa y los equipos, puede añadir `seriesId`, `matchId` y `teams` en esa misma revisión. Los equipos solo aparecen mientras el radar confirme ese mapa de forma fresca; cuando deja de confirmarlo, se retiran los equipos sin cortar el canal del torneo mientras la revisión del canal siga vigente. Un canal de torneo sin relación validada muestra el nombre del canal en el selector, no equipos deducidos.

Límites: la lista LIVE refleja la vista de espectador retrasada; Valve no publica límites ni documenta estos endpoints; una serie abierta que Valve deje de listar se oculta; la web solo lo expone en desarrollo.

Pruebas: `bun test live-match-policy.test.mjs` aquí y `bun test features/landing/components/public-live-matches.test.ts` en `apps/web`.


### Twitch: torneo reportado (experimento local)

`GET /twitch-tournament` consulta Twitch solo cuando existen `TWITCH_CLIENT_ID` y `TWITCH_CLIENT_SECRET` en el entorno del radar. Las credenciales nunca se entregan a la web. Se considera candidato un canal de la lista explícita de DreamLeague 30 cuando Twitch informa que está en directo, en Dota 2, y su título menciona DreamLeague y la temporada 30 sin indicación de repetición. La señal es `reported`: no verifica el video ni identifica una partida. El título puede ser incorrecto o cambiar durante un break; entonces el canal puede desaparecer. Sin credenciales, error o datos inválidos devuelve `unknown`. La caché comparte las consultas entre visitas y espera al menos 30 segundos entre consultas exitosas. No es una garantía de disponibilidad ni de derechos para producción.

En desarrollo `/api/local-broadcast` prioriza la revisión humana vigente y, cuando no existe, acepta esta señal reportada. Al abrir el widget se intenta reproducir el canal seleccionado en silencio; tambien se inicia al cambiar de canal. La pausa esta disponible en los controles del reproductor de Twitch. Ejecutar `bun test twitch-tournament-source.test.mjs` y, en la web, `bun run guard:live`. Se necesita reiniciar el proceso local del radar para cargar configuración y código nuevos.

Reproduccion automatica aprobada el 5 de diciembre de 2026. En pantallas demasiado pequenas se ofrece un enlace al canal. La reproduccion depende del navegador, Twitch y la conectividad.

Los logos de canales provienen de Twitch Get Users; la consulta se comparte y se guarda temporalmente por seis horas. Si falla, el canal sigue funcionando con una alternativa de texto. La ruta web local solo descarga imagenes de Twitch validas.
