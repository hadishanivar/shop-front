import { toStringCookies } from "./toStringCookies";

/**
 * Runs in the middleware (server side) – needs an absolute backend URL.
 * Returns the signed-in user, or null when logged out / backend unreachable
 * (so the middleware redirects to /auth instead of crashing with a 500).
 */
export default async function middlewareAuth(req) {
  const baseURL = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL;

  try {
    const res = await fetch(`${baseURL}/user/profile`, {
      method: "GET",
      credentials: "include",
      headers: {
        Cookie: toStringCookies(req.cookies),
      },
    });
    const json = await res.json();
    const { user } = json?.data || {};
    return user || null;
  } catch (error) {
    return null;
  }
}
