import Link from "next/link";
import { HiChevronLeft, HiChevronRight } from "react-icons/hi";
import { toPersianNumbers } from "@/utils/toPersianNumbers";

function buildHref(basePath, searchParams, page) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams || {})) {
    // Keep filters (category, sort, search…) but never the page number itself.
    if (key === "page" || !value) continue;
    params.set(key, Array.isArray(value) ? value.join(",") : value);
  }
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

const base =
  "min-w-[2.5rem] h-10 px-3 inline-flex items-center justify-center rounded-xl border text-sm font-bold transition-colors";
const idle = "border-secondary-100 text-secondary-600 hover:border-primary-300 hover:text-primary-900";
const active = "border-primary-900 bg-primary-900 text-white";
const disabled = "border-secondary-100 text-secondary-300 cursor-default";

/**
 * Server component – renders nothing when there is a single page.
 * `total` comes from the API; if the backend does not report it we simply don't paginate.
 */
export default function Pagination({ page, totalPages, basePath, searchParams }) {
  if (!totalPages || totalPages <= 1) return null;

  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

  return (
    <nav className="flex items-center justify-center gap-x-2 mt-10" aria-label="صفحه‌بندی">
      {page > 1 ? (
        <Link href={buildHref(basePath, searchParams, page - 1)} className={`${base} ${idle}`} aria-label="صفحه قبل">
          <HiChevronRight className="w-5 h-5" />
        </Link>
      ) : (
        <span className={`${base} ${disabled}`} aria-hidden="true">
          <HiChevronRight className="w-5 h-5" />
        </span>
      )}

      {pages.map((p) =>
        p === page ? (
          <span key={p} className={`${base} ${active}`} aria-current="page">
            {toPersianNumbers(p)}
          </span>
        ) : (
          <Link key={p} href={buildHref(basePath, searchParams, p)} className={`${base} ${idle}`}>
            {toPersianNumbers(p)}
          </Link>
        )
      )}

      {page < totalPages ? (
        <Link href={buildHref(basePath, searchParams, page + 1)} className={`${base} ${idle}`} aria-label="صفحه بعد">
          <HiChevronLeft className="w-5 h-5" />
        </Link>
      ) : (
        <span className={`${base} ${disabled}`} aria-hidden="true">
          <HiChevronLeft className="w-5 h-5" />
        </span>
      )}
    </nav>
  );
}
