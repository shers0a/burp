#!/usr/bin/env bash
# Rulează Burp pe laptop și îl face accesibil tuturor de pe wifi-ul local.
# Zero conturi, zero costuri — merge cât timp laptopul e pornit și sunteți pe aceeași rețea.
set -euo pipefail

cd "$(dirname "$0")"
PORT="${PORT:-5000}"

echo "==> Construiesc frontend-ul…"
(cd src/burp-web && npm install --silent && npm run build)

# Prima adresă IPv4 de pe o interfață reală — asta e ce tastează ceilalți în telefon.
LAN_IP="$(hostname -I 2>/dev/null | awk '{print $1}')"
[ -z "$LAN_IP" ] && LAN_IP="$(ipconfig getifaddr en0 2>/dev/null || echo '<ip-ul-tău>')"

cat <<EOF

  🍻  Burp pornește pe portul $PORT

  Tu:      http://localhost:$PORT
  Ceilalți: http://$LAN_IP:$PORT     <- dictează-le asta

  Dacă nu se conectează nimeni, e aproape sigur firewall-ul. Pe Fedora/RHEL:
    sudo firewall-cmd --add-port=$PORT/tcp
  (fără --permanent, ca să se închidă singur la restart)

  Oprire: Ctrl+C

EOF

cd src/Burp.Api
PORT="$PORT" exec dotnet run --no-launch-profile -c Release
