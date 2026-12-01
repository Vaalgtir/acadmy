# Déploiement d'Acadmy (Coolify)

Production : https://acadmy.doug-apes.fr (Cloudflare → Traefik → Caddy → API → PostgreSQL).

## Architecture
- `deploy/docker-compose.yml` : `db` (Postgres 17, réseau interne), `api` (Fastify, migrations au démarrage), `web` (Caddy : front statique + relais `/api` et `/mcp`). Aucun port publié.
- Images construites par GitHub Actions et publiées sur GHCR (`ghcr.io/vaalgtir/acadmy-api` et `acadmy-web`, tags `latest` et SHA du commit). Le serveur ne construit rien : il télécharge les images (`pull_policy: always`).
- Coolify : application « compose », dossier de base `/deploy`, auto-deploy coupé, clé de déploiement en lecture seule (pour lire le compose).
- Test local avec build : `docker compose -f deploy/docker-compose.yml -f deploy/docker-compose.build.yml --env-file <env> up --build`.
- Volumes : `db` (données), `uploads` (fichiers), `backups` (dumps).

## Variables (Coolify)
| Variable | Rôle |
|---|---|
| `APP_DOMAIN` | domaine public (`acadmy.doug-apes.fr`) |
| `POSTGRES_PASSWORD`, `BETTER_AUTH_SECRET` | secrets générés sur le serveur |
| `ADMIN_EMAILS` | comptes administrateurs (modération), optionnel |
| `SIGNUP_ENABLED` | `false` pour fermer les inscriptions, optionnel |

## CI/CD
`.github/workflows/ci-deploy.yml` : typecheck, tests et audit sur chaque push et PR. Sur `main` : construction des images (cache GitHub Actions), publication sur GHCR, puis l'environnement GitHub `production` déclenche le déploiement via l'API Coolify, attend sa fin et teste `/api/health`. Plusieurs push d'affilée : seule la dernière exécution continue.

Secrets de l'environnement `production` : `COOLIFY_URL`, `COOLIFY_TOKEN` (droits `read` + `deploy`), `COOLIFY_APP_UUID` ; variable `APP_DOMAIN`.

## Sauvegarde et restauration
Tâche planifiée Coolify (3 h 15) : `pg_dump | gzip` dans `/backups`, gardé 14 jours.
Restauration : `gunzip -c /backups/<fichier>.sql.gz | psql -U acadmy -d acadmy` dans le conteneur `db`.

## Retour arrière
`latest` pointe toujours sur la dernière image publiée : un « Redeploy » Coolify ne revient donc pas en arrière. Pour revenir à une version : GitHub › Actions › une exécution réussie plus ancienne de `main` › « Re-run all jobs » (republie ses images en `latest` puis redéploie). Ou, en urgence, poser `IMAGE_TAG=<sha>` dans les variables Coolify et redéployer (penser à le retirer ensuite).
