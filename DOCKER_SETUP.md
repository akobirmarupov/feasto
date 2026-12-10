# Ishga tushirish
docker compose up -d

# To'xtatish (ma'lumotlar saqlanadi)
docker compose stop

# Qayta ishga tushirish
docker compose start

# Superuser yaratish (interaktiv: username, email, parol so'raydi)
docker compose exec web python manage.py createsuperuser

# Kodni o'zgartirgach qayta build qilish kerak bo'lsa (masalan requirements.txt o'zgarsa)
docker compose up -d --build

# Loglarni ko'rish
docker compose logs -f web

# Konteyner ichiga kirish (masalan migratsiya, shell uchun)
docker compose exec web python manage.py shell
docker compose exec web python manage.py migrate

git pull                          # (agar git bilan ishlasangiz)
docker compose up -d --build      # qayta build va ishga tushirish
docker compose exec web python manage.py migrate
docker compose logs -f web        # xato yo'qligini tekshirish

# Faqat bitta servisni qayta build qilish
docker compose build web
docker compose up -d web

# Faqat web konteyneri logini real vaqtda kuzatish
docker compose logs -f web

# Barcha servislarning logini ko'rish
docker compose logs -f

# Celery worker logini ko'rish
docker compose logs -f celery

# Celery beat (davriy vazifalar) logini ko'rish
docker compose logs -f celery-beat

# Oxirgi 100 qatorni ko'rish (kuzatmasdan)
docker compose logs --tail=100 web

# Bazani .sql faylga eksport qilish
docker compose exec db pg_dump -U postgres joyband_db > backup_$(date +%Y%m%d).sql

# Zaxiradan bazani tiklash
docker compose exec -T db psql -U postgres joyband_db < backup_20260927.sql
# ==================== Serverga joylash (joyband.uz) ====================
# Tavsiya: 8 vCPU / 16 GB RAM (≈10 000 bir vaqtdagi foydalanuvchi). Undan ko'p bo'lsa
# web konteynerini 2-serverga ko'paytirib, oldiga load balancer qo'ying.

# 1) DNS: joyband.uz, www.joyband.uz, api.joyband.uz -> server IP (A yozuv)
# 2) .env ni tayyorlang (.env.example oxiridagi "Server" va "Yuklama" bo'limlari)
cp .env.example .env && nano .env      # DEBUG=False, SECRET_KEY, DB_PASSWORD, GOOGLE_*, TELEGRAM_*

# 3) HTTP rejimida ishga tushirish
docker compose -f docker-compose.yml up -d --build
docker compose exec web python manage.py migrate
docker compose exec web python manage.py collectstatic --noinput
docker compose exec web python manage.py createsuperuser

# 4) SSL sertifikat (Let's Encrypt)
docker compose run --rm certbot certonly --webroot -w /var/www/certbot \
  -d joyband.uz -d www.joyband.uz -d api.joyband.uz --email ADMIN_EMAIL --agree-tos --no-eff-email

# 5) HTTPS konfiguratsiyasini yoqish
cp deploy/nginx/ssl.conf.example deploy/nginx/conf.d/default.conf
docker compose exec nginx nginx -t && docker compose exec nginx nginx -s reload

# 6) Google Cloud Console -> OAuth client (491787279295-4paiavfbv2...):
#    Authorized JavaScript origins:  https://joyband.uz
#    Authorized redirect URIs:       https://api.joyband.uz/api/auth/google/callback/
#                                    https://joyband.uz/api/auth/google/callback/

# 7) Tekshirish
curl -I https://joyband.uz/            # 200
curl https://joyband.uz/api/health/    # {"status":"ok"...}
