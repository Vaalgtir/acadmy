# Déploiement d'Acadmy (Coolify)

Production : https://acadmy.doug-apes.fr (Cloudflare → Traefik → Caddy → API → PostgreSQL).

## Architecture
- `deploy/docker-compose.yml` : `db` (Postgres 17, réseau interne), `api` (Fastify, migrations au démarrage), `web` (Caddy : front statique + relais `/api` et `/mcp`). Aucun port publié.
- Coolify : application « compose », dossier de base `/deploy`, auto-deploy coupé, clé de déploiement en lecture seule.
- Volumes : `db` (données), `uploads` (fichiers), `backups` (dumps).

## Variables (Coolify)
| Variable | Rôle |
|---|---|
| `APP_DOMAIN` | domaine public (`acadmy.doug-apes.fr`) |
| `POSTGRES_PASSWORD`, `BETTER_AUTH_SECRET` | secrets générés sur le serveur |
| `ADMIN_EMAILS` | comptes administrateurs (modération), optionnel |
| `SIGNUP_ENABLED` | `false` pour fermer les inscriptions, optionnel |

## CI/CD
`.github/workflows/ci-deploy.yml` : typecheck, tests et audit sur chaque push et PR. Sur `main`, l'environnement GitHub `production` déclenche le déploiement via l'API Coolify, attend sa fin, puis teste `/api/health`.

## Sauvegarde et restauration
Tâche planifiée Coolify (3 h 15) : `pg_dump | gzip` dans `/backups`, gardé 14 jours.
Restauration : `gunzip -c /backups/<fichier>.sql.gz | psql -U acadmy -d acadmy` dans le conteneur `db`.

## Retour arrière
Coolify › Deployments › Redeploy sur une version précédente.
