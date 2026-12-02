/** @type {import('next').NextConfig} */

/**
 * API routing
 * ------------
 * The browser only ever talks to the same origin (`NEXT_PUBLIC_API_URL=/api`), and Next.js
 * proxies `/api/*` to the real backend (rewrites below). This avoids CORS problems, keeps
 * `withCredentials` cookies first-party and works behind any reverse proxy / preview host.
 *
 * BACKEND_URL is the absolute base URL of the backend *as seen from this server*
 * (SSR, middleware and the proxy), e.g. http://localhost:5000/api or http://backend:5000/api.
 * It is inlined at build time, so changing it requires a rebuild.
 */
const DEFAULT_BACKEND_URL = "http://localhost:5000/api";
const backendUrl = process.env.BACKEND_URL || DEFAULT_BACKEND_URL;

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // X-Frame-Options is intentionally NOT set so the app can be embedded in previews/iframes;
  // add `SAMEORIGIN` here (or in your reverse proxy) if that is not desired.
];

const nextConfig = {
  reactStrictMode: true,
  // Self-contained production server (.next/standalone/server.js) – used by the Dockerfile.
  output: "standalone",

  // Available to server components, route handlers and middleware (not exposed to the browser).
  env: {
    BACKEND_URL: backendUrl,
  },

  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${backendUrl}/:path*`,
      },
    ];
  },

  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

module.exports = nextConfig;
