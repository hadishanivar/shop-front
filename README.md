# shop-front — فروشگاه اینترنتی با پنل ادمین (Next.js)

[![CI](https://github.com/hadishanivar/shop-front/actions/workflows/ci.yml/badge.svg)](https://github.com/hadishanivar/shop-front/actions/workflows/ci.yml)
![Next.js 14](https://img.shields.io/badge/Next.js-14.2-black)
![Node ≥ 18.17](https://img.shields.io/badge/node-%E2%89%A518.17-339933)
![Docker](https://img.shields.io/badge/docker-ready-2496ED)

ویترین فروشگاهی فارسی/RTL با App Router: کاتالوگ محصولات، سبد خرید، ورود با OTP، پنل کاربر و پنل مدیریت.
هر API که قرارداد پایین صفحه را پیاده کند پشت این فرانت می‌نشیند؛ یک API نمایشی (`mock-api/`) هم همراه پروژه است
تا کل استک بدون بک‌اند واقعی بالا بیاید.

| پوشه | توضیح |
| --- | --- |
| [`front/`](front) | فرانت‌اند Next.js 14 + Tailwind (App Router، Route Groups، Server Components) |
| [`mock-api/`](mock-api) | API نمایشی بدون وابستگی (Node.js خالص): OTP، سبد خرید، محصولات، دسته‌بندی، کد تخفیف، پرداخت، ادمین |
| [`scripts/smoke-test.mjs`](scripts/smoke-test.mjs) | تست دودی end-to-end (صفحات، پروکسی `/api`، احراز هویت، نقش‌ها، سبد → پرداخت، CRUD ادمین) |
| [`docker-compose.yml`](docker-compose.yml) | اجرای کل استک با Docker (فرانت + API) |
| [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | GitHub Actions: lint → build → اجرای استک → smoke test |

## امکانات

**ویترین** — لیست محصولات با صفحه‌بندی، جستجو، فیلتر دسته‌بندی و مرتب‌سازی (SSR) · صفحهٔ محصول با SEO (`generateMetadata`)، تصویر، قیمت/تخفیف، موجودی و تگ · لایک · سبد خرید با جمع کل/تخفیف/مبلغ قابل پرداخت · ثبت سفارش · ورود با کد تایید (OTP) و تازه‌سازی خودکار توکن پس از ۴۰۱ · تکمیل پروفایل · صفحهٔ ۴۰۴ فارسی و مرزهای خطا با «تلاش مجدد».

**پنل کاربر** (`/profile`) — داشبورد، ویرایش اطلاعات، لیست سفارش‌ها.

**پنل ادمین** (`/admin`) — کاربران (لیست + جزئیات و سفارش‌ها) · محصولات، دسته‌بندی‌ها و کدهای تخفیف (CRUD کامل) · سفارش‌ها (لیست + صفحهٔ فاکتور) · محافظت با middleware + بررسی نقش در API.

**زیرساخت** — پروکسی هم‌مبدأ `/api` (بدون CORS، کوکی‌های first-party) · هدرهای امنیتی · خروجی `standalone` و Dockerfile چندمرحله‌ای · Docker Compose با healthcheck · CI روی GitHub Actions.

## شروع سریع

```bash
# 1) API نمایشی روی پورت 5000
node mock-api/server.mjs

# 2) فرانت (ترمینال دیگر)
cd front
npm ci
npm run dev            # توسعه  → http://localhost:3000
```

نسخهٔ پروداکشن (همان چیزی که Docker اجرا می‌کند):

```bash
cd front
npm run build
cp -r .next/static .next/standalone/.next/static && cp -r public .next/standalone/public
HOSTNAME=0.0.0.0 PORT=3000 node .next/standalone/server.js
```

تست دودی روی استک در حال اجرا:

```bash
npm run smoke          # داخل front/  یا:  node scripts/smoke-test.mjs
BASE_URL=https://shop.example.com node scripts/smoke-test.mjs
```

### اسکریپت‌های `front/`

| اسکریپت | کار |
| --- | --- |
| `npm run dev` | سرور توسعه |
| `npm run build` | بیلد پروداکشن (ESLint هم اجرا می‌شود) |
| `npm start` | اجرای بیلد با `next start` |
| `npm run lint` | ESLint |
| `npm run smoke` | smoke test روی `http://127.0.0.1:3000` |

## معماری روی سرور

```
مرورگر ──► https://shop.example.com  (nginx/Caddy + TLS)
                 │
                 ▼
        Next.js (پورت 3000)  ──►  /api/*  با rewrite به  BACKEND_URL  ──►  API (پورت 5000)
                 │
                 └── SSR و middleware هم مستقیماً BACKEND_URL را صدا می‌زنند
```

* مرورگر **فقط** با هم‌مبدأ (`/api`) حرف می‌زند و Next.js درخواست‌های `/api/*` را به بک‌اند پروکسی می‌کند
  (`rewrites` در `front/next.config.js`). نتیجه: بدون مشکل CORS، کوکی‌های `HttpOnly` first-party، و کارکرد پشت هر دامنه‌ای.
* صفحهٔ محصولات و صفحهٔ محصول به‌صورت پویا (SSR) رندر می‌شوند؛ اگر API در دسترس نباشد، صفحه‌ها پیام مناسب نشان می‌دهند و
  `/profile` و `/admin` به `/auth` هدایت می‌شوند (بدون خطای ۵۰۰).

### متغیرهای محیطی

| متغیر | پیش‌فرض | توضیح |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | `/api` | آدرس API از دید **مرورگر**. `/api` نسبی = هم‌مبدأ + پروکسی Next (پیشنهادی). |
| `BACKEND_URL` | `http://localhost:5000/api` | آدرس کامل بک‌اند از دید **سرور Next** (SSR، middleware، پروکسی). در Docker Compose: `http://backend:5000/api` |

> هر دو متغیر در زمان **بیلد** داخل خروجی قرار می‌گیرند؛ برای تغییرشان دوباره بیلد بگیرید.
> مقادیر پیش‌فرض در [`front/.env`](front/.env) هستند؛ با متغیر محیطی شل، `.env.local` یا build-arg قابل override هستند.

## اجرا با Docker

```bash
docker compose up -d --build      # فرانت روی http://localhost:3000 + mock-api داخلی
docker compose logs -f frontend
docker compose down
```

استفاده از **بک‌اند واقعی** به‌جای mock:

```bash
BACKEND_URL=https://api.example.com/api docker compose up -d --build frontend
```
(در این حالت سرویس `backend` و `depends_on` را از `docker-compose.yml` حذف کنید.)

## استقرار روی سرور (VPS)

1. **پیش‌نیازها** – Ubuntu 22.04+ و Docker:
   ```bash
   curl -fsSL https://get.docker.com | sh
   ```
2. **دریافت کد و تنظیم بک‌اند**
   ```bash
   git clone https://github.com/hadishanivar/shop-front.git && cd shop-front
   export BACKEND_URL=http://localhost:5000/api   # یا آدرس API واقعی خودتان
   ```
3. **ساخت و اجرا**
   ```bash
   docker compose up -d --build
   curl -I http://localhost:3000        # باید HTTP/1.1 200 بدهد
   node scripts/smoke-test.mjs           # تأیید سلامت کل استک
   ```
4. **دامنه و HTTPS** – یک ریورس‌پروکسی جلوی پورت ۳۰۰۰. نمونهٔ Caddy (TLS خودکار):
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

به‌روزرسانی: `git pull && docker compose up -d --build`.

## حساب‌های نمایشی (mock-api)

| شماره موبایل | نقش | توضیح |
| --- | --- | --- |
| `09120000000` | ADMIN | دسترسی به `/admin` |
| `09121234567` | USER | کاربر نمونه با یک سفارش ثبت‌شده |
| هر شمارهٔ `09xxxxxxxxx` دیگر | USER | کاربر جدید ساخته می‌شود و به `/complete-profile` می‌رود |

کد OTP در پیام پاسخ `get-otp` برگردانده می‌شود (در صفحهٔ ورود هم نمایش داده می‌شود) چون گیتوی پیامک واقعی وجود ندارد.
داده‌ها در حافظه‌اند و با هر اجرای دوبارهٔ mock به حالت اولیه برمی‌گردند. تصاویر محصولات نمونه از `/api/img/<slug>.svg` سرو می‌شوند.

## قرارداد API (برای اتصال بک‌اند واقعی)

فرانت فقط به این قرارداد وابسته است (مرجع: `front/src/services/*.js` و پیاده‌سازی `mock-api/server.mjs`):

* پاسخ موفق: `{ "data": ... }` — خطا: کد HTTP مناسب + `{ "message": "..." }` (پیام‌ها فارسی‌اند و مستقیم به کاربر نمایش داده می‌شوند).
* احراز هویت با کوکی (`withCredentials`)؛ مسیر `GET /user/refresh-token` پس از ۴۰۱ برای تازه‌سازی توکن صدا زده می‌شود.
* مسیرهای عمومی: `product/list` (`category`, `sort`, `search`, `limit`, `offset` → `{products,total}`)، `product/slug/:slug`، `product/:id`، `category/list`، `category/:id`، `user/get-otp`، `user/check-otp`، `user/profile`، `user/complete-profile`، `user/update`، `user/logout`، `cart/add`، `cart/remove`، `product/like/:id`، `payment/create`.
* مسیرهای ادمین (نقش `ADMIN` لازم است، وگرنه ۴۰۳): `admin/user/list`، `admin/user/:id`، `admin/product/*`، `admin/category/*`، `admin/coupon/*`، `admin/payment/list`، `admin/payment/:id`.

## امنیت و وابستگی‌ها

* `next` روی `14.2.x` (آخرین شاخهٔ ۱۴ که بک‌پورت امنیتی می‌گیرد)، `axios` به‌روز، ابزارهای lint در `devDependencies`.
  `npm audit --omit=dev` را قبل از هر انتشار اجرا کنید؛ فهرست advisoryهای باز در [Security](docs/SECURITY.md).
* هدرهای `X-Content-Type-Options`، `Referrer-Policy` و `Permissions-Policy` در `next.config.js` تنظیم شده‌اند. `X-Frame-Options`
  عمداً تنظیم نشده تا اپ در iframe/پیش‌نمایش قابل نمایش باشد؛ در صورت نیاز در ریورس‌پروکسی اضافه کنید.
* `HSTS` را روی ریورس‌پروکسی (پس از فعال شدن HTTPS) تنظیم کنید.

## نقشهٔ راه

- [ ] ارتقا به Next.js 15/16 (React 19، `params`/`cookies()` async) و بستن advisoryهای باقی‌ماندهٔ Next
- [ ] تست‌های واحد/کامپوننتی (Vitest + Testing Library) و تست E2E مرورگری (Playwright)
- [ ] اتصال به بک‌اند واقعی (احراز هویت JWT واقعی، آپلود تصویر، درگاه پرداخت)
- [ ] Prettier و یکسان‌سازی فرمت کد
