# Señal pública LIVE de Steam

Servicio independiente del motor. Consulta `GetLiveLeagueGames` de Steam y expone solamente un estado agregado, sin nombres, identificadores ni registros crudos. `live_reported` significa que Steam reporta una partida de liga Dota 2: no confirma una competición profesional ni una correspondencia con PandaScore.

## Prueba local

Con Bun instalado, configurar `STEAM_WEB_API_KEY` (también se admite `STEAM_API_KEY`) como variable de entorno privada y ejecutar `bun run server.mjs` desde este directorio. El servicio escucha únicamente en `127.0.0.1:3219`; `LIVE_SIGNAL_PORT` permite cambiar el puerto. No guardar ni imprimir la clave. La aplicación web en desarrollo consulta ese puerto por defecto; para otra ubicación, configurar `LIVE_SIGNAL_ORIGIN` en el servidor web. Fuera de desarrollo se exige un origen HTTPS y el servicio requiere un proxy privado con TLS; no se ha configurado ni desplegado infraestructura de producción.

El primer sondeo deja el estado desconocido. Tras dos muestras válidas separadas de 15 a 60 segundos, el aviso se enciende solo si el mismo identificador de partida de liga presenta un reloj positivo que avanzó dentro de un margen razonable. Un error invalida la muestra anterior; un resultado caduca a los 90 segundos y el navegador vuelve a validar al recuperar visibilidad. Los sondeos son independientes de las visitas a la landing. `GET /api/live-signal` devuelve únicamente el estado y sus fechas, sin caché HTTP; no acepta parámetros de origen.

Ejecutar `bun test signal.test.mjs` aquí y `bun test features/landing/components/public-live-signal.test.ts` en `apps/web`. Para comprobar la integración real, iniciar ambos procesos con la clave privada y consultar `http://127.0.0.1:3216/api/live-signal` después de dos sondeos. La ausencia de señal también puede significar que Steam no devuelve partidas aptas o que el servicio no está disponible; no afirmar que no existen partidas a partir de `unknown`.
