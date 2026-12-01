# Acadmy

Plateforme de suivi académique avec enseignant IA. On y suit un programme semaine par semaine (lectures, cours, exercices, événements, échéances), on y dépose ses rendus, et **l'IA de son choix**, branchée par un simple encart, importe les cours et corrige les rendus. La mascotte, Gribouille, est le visage de cet enseignant IA.

## Lancer en local

```sh
docker compose up
```

Puis ouvrir http://localhost:8088. C'est tout : base de données, API et front démarrent ensemble, en rechargement à chaud.

- Compte de démonstration : `demo@acadmy.local` / `acadmy-demo`, avec le cours `courses/economie-12-mois.yaml` déjà importé.
- Se projeter à une autre date : `ACADMY_TODAY=2026-12-08 docker compose up`.
- Après un changement de dépendances : `docker compose up --build`.
- Les données survivent aux redémarrages (volumes `acadmy_db`, `acadmy_uploads`). Tout effacer : `docker compose down -v`.

## Architecture

| Dossier | Contenu |
|---|---|
| `packages/core` | Types partagés, format de cours (zod), calcul des semaines et des dates. Tests vitest. |
| `apps/api` | Fastify 5, Prisma 6 (PostgreSQL 17), Better Auth. API de l'application, API REST et serveur MCP de l'enseignant IA. |
| `apps/web` | React 19, Vite, React Router, TanStack Query. Desktop d'abord, compagnon mobile. |
| `courses/` | Cours importés au démarrage pour le compte de démonstration. |
| `docs/` | `ENSEIGNANT-IA.md` (mode d'emploi lu par les IA, pointé par l'encart) et `format-cours.md`. |
| `skills/acadmy-enseignant` | Skill Claude Code de correction et d'import, avec `scripts/acadmy.sh`. |
| `maquette/` | Canevas de design (V1, V2, V3 validée). |
| `deploy/` | Caddyfile de production (le compose de production viendra avec le déploiement Coolify). |

### Les semaines relatives

Un cours est écrit en semaines 1 à n. Chaque apprenant choisit son lundi de départ ; toutes les dates en découlent (`packages/core/src/calendar.ts`). Seuls les événements (conférences) ont des dates absolues.

### L'enseignant IA

- Créé avec le compte (`AiTeacher`). Le jeton (`acd_…`) est généré sur l'écran de bienvenue, montré **une seule fois** dans l'encart, puis seul son SHA-256 est conservé. Régénérer révoque l'ancien.
- Le jeton n'ouvre que les données de son élève.
- Deux accès, mêmes outils (`apps/api/src/services/ai-tools.ts`) :
  - API REST : `/api/ai/*`, en-tête `Authorization: Bearer acd_…` ;
  - MCP (HTTP, sans état) : `/mcp` avec le même en-tête, ou `/mcp/acd_…` pour les connecteurs de Claude.ai et ChatGPT.
- Mode d'emploi public : `/api/ai/guide`. Format de cours (JSON Schema) : `/api/ai/course-format`.

Avec Claude Code dans ce dépôt, la skill `.claude/skills/acadmy-enseignant` est disponible : pose le jeton dans `~/.acadmy-token`, l'adresse dans `~/.acadmy-url`, puis dis « va voir mon rendu ».

## Vérifier

```sh
npm install
npm test          # tests du calendrier et du format de cours
npm run typecheck
```

## Variables de l'API

| Variable | Rôle |
|---|---|
| `DATABASE_URL` | Connexion PostgreSQL |
| `BETTER_AUTH_SECRET` | Secret de session (32 caractères minimum) |
| `WEB_ORIGIN` | Origines du front, la première est l'adresse publique donnée aux IA |
| `BETTER_AUTH_URL` | Adresse publique (https en production) |
| `TRUST_PROXY` | Nombre de proxys de confiance devant l'API |
| `UPLOAD_DIR` | Dossier des pièces jointes |
| `GUIDE_URL`, `GUIDE_PATH` | Mode d'emploi de l'IA : adresse GitHub, fichier servi par `/api/ai/guide` |
| `SIGNUP_ENABLED` | `false` pour fermer les inscriptions |
| `ADMIN_EMAILS` | Comptes administrateurs (retrait d'un cours de la bibliothèque) |
| `DEMO_EMAIL`, `DEMO_PASSWORD`, `IMPORT_COURSES_DIR` | Développement : compte de démo et cours importés au démarrage |
| `ACADMY_TODAY` | Date du jour forcée (démonstration) |
