# shop-front / front — Next.js storefront

Next.js 14 (App Router) + Tailwind CSS storefront and admin panel. Full documentation —
environment variables, the `/api` proxy, Docker, deployment, demo accounts and the API
contract — lives in the [repository README](../README.md).

```bash
npm ci
node ../mock-api/server.mjs   # demo API on :5000 (separate terminal)
npm run dev                  # http://localhost:3000
```

| Script | Purpose |
| --- | --- |
| `npm run dev` | development server |
| `npm run build` | production build (runs ESLint) |
| `npm start` | serve the production build with `next start` |
| `npm run lint` | ESLint (`next/core-web-vitals`) |
| `npm run smoke` | end-to-end smoke test against http://127.0.0.1:3000 (`../scripts/smoke-test.mjs`) |

Production images use the `standalone` output (`.next/standalone/server.js`) — see `Dockerfile`.

## Layout

```
src/
  app/
    (user)/        storefront: home, products (+ [slug]), cart, auth, complete-profile, error/not-found, [...rest] → 404
    (profile)/     user panel (/profile, /profile/me, /profile/payments)
    (admin)/       admin panel (/admin/{users,products,categories,coupons,payments})
  components/      shared UI (forms, tables, pagination, product image/price, detail list, error fallback)
  common/          form primitives (TextField, CheckBox, RadioInput, Loading)
  hooks/           react-query hooks per resource
  services/        axios instance + one module per API resource
  utils/           formatting (Persian digits/dates), cookies, error messages
  middleware.js    redirects anonymous users away from /profile and /admin
```
