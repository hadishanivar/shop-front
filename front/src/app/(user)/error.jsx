"use client";

import ErrorFallback from "@/components/ErrorFallback";

// Catches errors thrown while rendering any page of the (user) section.
export default function Error({ error, reset }) {
  return <ErrorFallback error={error} reset={reset} />;
}