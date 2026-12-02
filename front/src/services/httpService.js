import axios from "axios";

/**
 * Browser  → NEXT_PUBLIC_API_URL (relative "/api", proxied by Next.js to the backend).
 * Server   → BACKEND_URL (absolute URL of the backend; Node needs an absolute URL).
 */
const isServer = typeof window === "undefined";
const baseURL = isServer
  ? process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL
  : process.env.NEXT_PUBLIC_API_URL;

const app = axios.create({
  baseURL,
  withCredentials: true,
});

app.interceptors.request.use(
  (res) => res,
  (err) => Promise.reject(err)
);

app.interceptors.response.use(
  (res) => res,
  async (err) => {
    const originalConfig = err.config;
    // `err.response` is undefined on network errors – don't turn those into a TypeError.
    if (err.response?.status === 401 && !originalConfig._retry) {
      originalConfig._retry = true;
      try {
        const { data } = await axios.get(`${baseURL}/user/refresh-token`, {
          withCredentials: true,
        });
        if (data) return app(originalConfig);
      } catch (error) {
        return Promise.reject(error);
      }
    }
    return Promise.reject(err);
  }
);

const http = {
  get: app.get,
  post: app.post,
  delete: app.delete,
  put: app.put,
  patch: app.patch,
};

export default http;
