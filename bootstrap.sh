git switch main && git pull --ff-only && (
set -e
[ -f .env ] || { cp .env.example .env; echo "📄 .env créé depuis .env.example"; }
[ -z "$(tail -c1 .env)" ] || echo >> .env
get() { sed -n "s/^$1=//p" .env | tail -n1; }
put() { if grep -q "^$1=" .env; then sed -i "s|^$1=.*|$1=$2|" .env; else echo "$1=$2" >> .env; fi; }
fake() { v="$(get "$1")"; [ -z "$v" ] || printf '%s' "$v" | grep -qE 'change_me|generate_with|take_.*_from_42'; }
DB_NEUVE=0
if fake JWT_SECRET || [ "$(get JWT_SECRET | wc -c)" -le 32 ]; then put JWT_SECRET "$(openssl rand -base64 32)"; echo "🔑 JWT_SECRET généré"; fi
if [ "$(get TWOFA_ENC_KEY | base64 -d 2>/dev/null | wc -c)" -ne 32 ]; then put TWOFA_ENC_KEY "$(openssl rand -base64 32)"; echo "🔑 TWOFA_ENC_KEY généré (32 octets)"; fi
if fake POSTGRES_USER; then put POSTGRES_USER transcendance; DB_NEUVE=1; fi
if fake POSTGRES_PASSWORD; then put POSTGRES_PASSWORD "$(openssl rand -hex 16)"; DB_NEUVE=1; echo "🔑 POSTGRES_PASSWORD généré"; fi
[ -n "$(get POSTGRES_DB)" ] || put POSTGRES_DB transcendance
put DATABASE_URL "postgresql://$(get POSTGRES_USER):$(get POSTGRES_PASSWORD)@db:5432/$(get POSTGRES_DB)"
sed -i '/^OAUTH_REDIRECT_URI=/d' .env
if [ "$DB_NEUVE" = 1 ]; then
  command -v podman >/dev/null 2>&1 && T="podman compose" || T="docker compose"
  echo "🧹 Nouveaux identifiants de base : suppression de l'ancienne base locale (elle garde l'ancien mot de passe)"
  $T -f compose.yml -p transcendance_prod down -v >/dev/null 2>&1 || true
fi
if fake OAUTH_CLIENT_ID || fake OAUTH_CLIENT_SECRET; then echo "⚠️  OAUTH_CLIENT_ID / OAUTH_CLIENT_SECRET encore factices : le site marche, sauf « Se connecter avec 42 »"; fi
echo "✅ .env prêt → lance : make"
) 