import { notFound } from "next/navigation";

// Catch-all for URLs that match no page: renders (user)/not-found.jsx inside the storefront
// layout (Persian, RTL). /api/* is handled earlier by the rewrites in next.config.js.
export default function CatchAllPage() {
  notFound();
}
