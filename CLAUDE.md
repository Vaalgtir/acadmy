## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).

## Acadmy

- Lancement local : `docker compose up`, puis http://localhost:8088 (compte de démo `demo@acadmy.local` / `acadmy-demo`).
- Vérifications : `npm test` et `npm run typecheck` à la racine.
- Charte V3 (maquette validée dans `maquette/`) : une couleur de marque (encre `#2F3CC9`), le corail réservé aux échéances et alertes, des neutres, des cartes fines. Gribouille (`apps/web/src/components/Mascotte.tsx`) est le visage de l'enseignant IA.
- Le desktop est la version principale ; le mobile sert au suivi.
- Les outils de l'enseignant IA sont définis une seule fois dans `apps/api/src/services/ai-tools.ts` (API REST `/api/ai` et MCP `/mcp`). Tout changement de contrat se reporte dans `docs/ENSEIGNANT-IA.md`, lu par les IA.
- Changement du format de cours : `packages/core/src/course-schema.ts`, puis `docs/format-cours.md`.
