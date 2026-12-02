/**
 * Extract a human readable (Persian) message from an error thrown by axios / react-query.
 * Backends answer with `{ message }` on 4xx/5xx – anything else (network failure, HTML
 * error pages, …) is mapped to a generic message so users always get feedback.
 */
export function getErrorMessage(error, fallback = "خطایی رخ داد. لطفا دوباره تلاش کنید.") {
  const data = error?.response?.data;
  if (data && typeof data === "object" && typeof data.message === "string" && data.message) {
    return data.message;
  }
  if (!error?.response) {
    return "اتصال به سرور برقرار نشد. لطفا دوباره تلاش کنید.";
  }
  return fallback;
}
