"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { HiSearch } from "react-icons/hi";

function ProductsSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const current = searchParams.get("search") || "";
  const [value, setValue] = useState(current);

  // Keep the box in sync when the query string changes (e.g. browser back).
  useEffect(() => {
    setValue(current);
  }, [current]);

  const submitHandler = (e) => {
    e.preventDefault();
    const params = new URLSearchParams(searchParams);
    params.delete("page"); // a new search starts from the first page
    const term = value.trim();
    if (term) params.set("search", term);
    else params.delete("search");
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  return (
    <form onSubmit={submitHandler} className="mb-8" role="search">
      <div className="relative">
        <input
          type="search"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="جستجوی محصول…"
          aria-label="جستجوی محصول"
          className="textField__input pl-12"
        />
        <button
          type="submit"
          aria-label="جستجو"
          className="absolute left-2 top-1/2 -translate-y-1/2 p-1 text-secondary-500 hover:text-primary-900"
        >
          <HiSearch className="w-5 h-5" />
        </button>
      </div>
    </form>
  );
}

export default ProductsSearch;
