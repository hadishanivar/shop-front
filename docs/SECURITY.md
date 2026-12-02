# Security notes

## Dependencies

Run `npm audit --omit=dev` in `front/` before every release. The app currently sits on the
last **Next.js 14.2.x** patch release (the 14.x line still receives security backports) —
upgrading to 13.5.x or staying on 13.4.x would leave multiple critical advisories open
(middleware authorization bypass, SSRF, request smuggling in rewrites, RSC DoS…).

Known advisories that remain open on 14.2.x are fixed only in Next.js 15.5.29+ (a major upgrade:
React 19, async `params`/`cookies()`/`searchParams`). Review them before a public launch and
plan the upgrade; see the roadmap in the root README.

Not applicable to this app:

- `next/image` optimizer advisories – the storefront renders product images with a plain `<img>`
  (user supplied URLs) and does not configure remote patterns.

## Application

- **Auth** is cookie based (`withCredentials`); the backend must set `HttpOnly` + `SameSite=Lax`
  cookies and add `Secure` when served over HTTPS (the reverse proxy should also set HSTS).
- **Authorization**: `/admin/*` and `/profile/*` are guarded by `src/middleware.js`, but the
  middleware is only a UX layer — every `admin/*` API route must enforce the `ADMIN` role itself
  (the mock API returns 403 otherwise).
- **Headers**: `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` are set in
  `next.config.js`. `X-Frame-Options` is intentionally omitted so the app can be embedded in
  previews; add `SAMEORIGIN` there or in the reverse proxy if clickjacking protection is required.
- **Secrets**: never commit `.env*.local`; only non-secret defaults live in `front/.env`.

## Reporting

Please report vulnerabilities privately to the repository owner instead of opening a public issue.
