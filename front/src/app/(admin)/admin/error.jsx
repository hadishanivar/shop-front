"use client";

import ErrorFallback from "@/components/ErrorFallback";

// Catches errors thrown while rendering any page of the admin panel.
export default function Error({ error, reset }) {
  return <ErrorFallback error={error} reset={reset} />;
}