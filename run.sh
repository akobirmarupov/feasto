#!/usr/bin/env bash
set -e

cd "$(dirname "$0")"
PORT="${1:-8005}"

docker compose up -d db redis

echo "Baza tayyorlanmoqda..."
until docker compose exec -T db pg_isready -U postgres -q; do sleep 1; done

if [ -d venv ]; then
    source venv/bin/activate
fi

python manage.py migrate --noinput
LAN_IP="$(hostname -I 2>/dev/null | tr ' ' '\n' | grep -E '^(192\.168|10\.)' | grep -v '^10\.0\.3\.' | head -n1)"
echo ""
echo "Joyband ishga tushdi:"
echo "  Sayt:         http://127.0.0.1:${PORT}/"
if [ -n "$LAN_IP" ]; then
    echo "  Telefondan:   http://${LAN_IP}:${PORT}/   (bir xil Wi-Fi da)"
fi
echo "  Admin panel:  http://127.0.0.1:${PORT}/admin/"
echo "  Swagger:      http://127.0.0.1:${PORT}/swagger/"
echo ""
exec python manage.py runserver "0.0.0.0:${PORT}"
