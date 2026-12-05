<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## LIVE and draft regression guard

When changing the landing draft, LIVE widget, its sources or shared UI, preserve accepted behavior and run `bun run guard:live` from `apps/web`, in addition to the tests and security checks appropriate to the change. This browser smoke uses simulated responses; it does not certify real sources, streams, availability, performance or all draft interactions. CI runs it for the web target. If an accepted behavior intentionally changes, explicitly document the decision and update its behavioral test in the same change; never remove a failing test merely to make the gate pass. Validate visual and mobile states in a browser when those states change. Never infer that an unverified stream belongs to a match.

El 5 de diciembre de 2026 se aprobo reproducir en silencio un canal reportado o revisado al abrir LIVE y al cambiar de canal. La pausa queda en los controles del reproductor de Twitch; ningun canal desconocido debe reproducirse. Si no cabe el reproductor, ofrecer el enlace al canal.

El widget puede moverse con el asa LIVE tanto abierto como cerrado. Mostrar un solo torneo adicional cuando el calendario tenga datos y no afirmar que comienza despues del torneo actual.
