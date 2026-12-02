# shop-front — فروشگاه اینترنتی (Next.js) + API

| پوشه | توضیح |
| --- | --- |
| `front/` | فرانت‌اند فروشگاه با Next.js 13 (App Router) و Tailwind — صفحه محصولات، سبد خرید، ورود با OTP، پنل کاربر و پنل ادمین |
| `mock-api/` | API نمایشی و بدون وابستگی (Node.js خالص) که همان endpoint‌هایی را که فرانت صدا می‌زند پیاده می‌کند؛ برای بالا آوردن پروژه بدون بک‌اند واقعی |

---

## معماری روی سرور

```
مرورگر ──► https://shop.example.com  (nginx/Caddy + TLS)
                 │
                 ▼
        Next.js (پورت 3000)  ──►  /api/*  با rewrite به  BACKEND_URL  ──►  API (پورت 5000)
                 │
                 └── SSR و middleware هم مستقیماً BACKEND_URL را صدا می‌زنند
```

* مرورگر **فقط** با هم‌مبدأ (`/api`) حرف می‌زند؛ Next.js درخواست‌های `/api/*` را به بک‌اند پروکسی می‌کند
  (`rewrites` در `front/next.config.js`). نتیجه: بدون مشکل CORS، کوکی‌های `HttpOnly` first-party می‌مانند و
  پشت هر دامنه/پیش‌نمایشی کار می‌کند.
* نسخهٔ پروداکشن با `output: "standalone"` بیلد می‌شود (سرور سبک و مستقل، مناسب Docker).

### متغیرهای محیطی

| متغیر | پیش‌فرض | توضیح |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | `/api` | آدرس API از دید **مرورگر**. `/api` نسبی یعنی همان‌مبدأ + پروکسی Next (پیشنهادی). |
| `BACKEND_URL` | `http://localhost:5000/api` | آدرس کامل بک‌اند از دید **سرور Next** (SSR، middleware، پروکسی). در Docker Compose: `http://backend:5000/api` |

> هر دو متغیر در زمان **بیلد** داخل خروجی قرار می‌گیرند؛ برای تغییرشان دوباره بیلد بگیرید.
> مقادیر پیش‌فرض در `front/.env` هستند و با متغیر محیطی شل یا build-arg قابل override هستند.

---

## اجرای سریع (بدون Docker)

```bash
# 1) API نمایشی روی پورت 5000
node mock-api/server.mjs

# 2) فرانت (ترمینال دیگر)
cd front
npm ci
npm run dev            # توسعه  → http://localhost:3000
# یا نسخهٔ پروداکشن:
npm run build && npm start
```

## اجرا با Docker

```bash
docker compose up -d --build      # فرانت روی http://localhost:3000 و mock-api داخلی
docker compose logs -f frontend
docker compose down
```

استفاده از **بک‌اند واقعی** به‌جای mock:

```bash
BACKEND_URL=https://api.example.com/api docker compose up -d --build frontend
```
(در این حالت سرویس `backend` را از `docker-compose.yml` حذف کنید.)

---

## استقرار روی سرور (VPS)

1. **پیش‌نیازها** – سرور لینوکسی (Ubuntu 22.04+) و نصب Docker:
   ```bash
   curl -fsSL https://get.docker.com | sh
   ```
2. **دریافت کد و تنظیم بک‌اند**
   ```bash
   git clone <repo-url> shop-front && cd shop-front
   export BACKEND_URL=http://localhost:5000/api   # یا آدرس API واقعی خودتان
   ```
3. **ساخت و اجرا**
   ```bash
   docker compose up -d --build
   curl -I http://localhost:3000        # باید HTTP/1.1 200 بدهد
   ```
4. **دامنه و HTTPS** – یک ریورس‌پروکسی جلوی پورت ۳۰۰۰ بگذارید. نمونهٔ Caddy (به‌صورت خودکار TLS می‌گیرد):
   ```
   shop.example.com {
       reverse_proxy 127.0.0.1:3000
   }
   ```
   نمونهٔ nginx:
   ```nginx
   server {
       listen 80;
       server_name shop.example.com;
       location / {
           proxy_pass http://127.0.0.1:3000;
           proxy_http_version 1.1;
           proxy_set_header Host $host;
           proxy_set_header X-Forwarded-Proto $scheme;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       }
   }
   ```
   (سپس `certbot --nginx` برای HTTPS.)

به‌روزرسانی بعدی: `git pull && docker compose up -d --build`.

---

## حساب‌های نمایشی (mock-api)

| شماره موبایل | نقش | توضیح |
| --- | --- | --- |
| `09120000000` | ADMIN | دسترسی به `/admin` |
| `09121234567` | USER | کاربر نمونه با یک سفارش ثبت‌شده |
| هر شمارهٔ `09xxxxxxxxx` دیگر | USER | کاربر جدید ساخته می‌شود (بعد از ورود به `/complete-profile` می‌رود) |

کد OTP در پیامِ پاسخ `get-otp` نمایش داده می‌شود (در صفحهٔ ورود هم دیده می‌شود)، چون گیتوی پیامک واقعی وجود ندارد.
داده‌ها در حافظه نگهداری می‌شوند و با هر اجرای دوبارهٔ mock به حالت اولیه برمی‌گردند.

## اتصال به بک‌اند واقعی

فرانت فقط به این قرارداد API وابسته است (نمونه‌ها در `front/src/services/*.js`):
پاسخ موفق `{ "data": ... }`، خطا با کد HTTP مناسب و `{ "message": "..." }`، احراز هویت با کوکی
(`withCredentials`) و مسیر `GET /user/refresh-token` برای تازه‌سازی توکن پس از ۴۰۱.
/mock-api همین قرارداد را پیاده می‌کند و می‌تواند به‌عنوان مرجع باشد.
