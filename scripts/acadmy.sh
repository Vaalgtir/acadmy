#!/usr/bin/env bash
# Client en ligne de commande de l'enseignant IA d'Acadmy.
# Lit l'adresse dans ~/.acadmy-url (ou $ACADMY_URL) et le jeton dans ~/.acadmy-token (jamais affiché).
#
#   acadmy.sh profil
#   acadmy.sh a-corriger                 rendus en attente de correction
#   acadmy.sh rendus [STATUT]            RENDU, VALIDE, A_REVOIR ou TOUS
#   acadmy.sh voir <id-rendu>            consignes, critères, texte, pièces jointes
#   acadmy.sh piece <id-pièce> [fichier] télécharge une pièce jointe (stdout par défaut)
#   acadmy.sh piece-texte <id-pièce>     pièce jointe convertie en texte (notebooks)
#   acadmy.sh corriger <id-rendu> <correction.json>
#   acadmy.sh cours                      cours de l'élève
#   acadmy.sh importer <cours.yaml>      crée ou met à jour un cours
set -euo pipefail

URL="${ACADMY_URL:-$(cat "$HOME/.acadmy-url" 2>/dev/null || echo "http://localhost:8088")}"
TOKEN_FILE="${ACADMY_TOKEN_FILE:-$HOME/.acadmy-token}"
[ -r "$TOKEN_FILE" ] || { echo "Jeton introuvable : place-le dans $TOKEN_FILE (chmod 600)." >&2; exit 1; }

req() {
  local method="$1" path="$2"; shift 2
  curl -sS --fail-with-body -X "$method" -H "Authorization: Bearer $(cat "$TOKEN_FILE")" "$@" "$URL/api/ai$path"
}
pretty() { if command -v jq >/dev/null; then jq .; else cat; fi; }

cmd="${1:-}"; shift || true
case "$cmd" in
  profil) req GET /me | pretty ;;
  a-corriger) req GET "/submissions?statut=RENDU" | pretty ;;
  rendus) req GET "/submissions?statut=${1:-TOUS}" | pretty ;;
  voir) req GET "/submissions/$1" | pretty ;;
  piece) if [ -n "${2:-}" ]; then req GET "/attachments/$1" -o "$2"; else req GET "/attachments/$1"; fi ;;
  piece-texte) req GET "/attachments/$1/text" | pretty ;;
  corriger) req POST "/submissions/$1/review" -H "content-type: application/json" --data-binary "@$2" | pretty ;;
  cours) req GET /courses | pretty ;;
  importer)
    slug=$(grep -m1 -E '^slug:' "$1" | sed -E 's/^slug:[[:space:]]*//; s/[[:space:]]*$//')
    [ -n "$slug" ] || { echo "Pas de « slug: » en tête du fichier." >&2; exit 1; }
    req PUT "/courses/$slug" -H "content-type: text/yaml" --data-binary "@$1" | pretty ;;
  *) sed -n '2,15p' "$0"; exit 1 ;;
esac
