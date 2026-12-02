"use client";

import { useEffect } from "react";
import { HiExclamation } from "react-icons/hi";
import Link from "next/link";

export default function ErrorFallback({ error, reset }) {
  useEffect(() => {
    // Keep the stack in the console / logs for debugging.
    console.error(error);
  }, [error]);

  return (
    <div className="max-w-md mx-auto text-center py-16">
      <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center">
        <HiExclamation className="w-8 h-8" />
      </div>
      <h1 className="text-xl font-bold mb-2">مشکلی پیش آمد</h1>
      <p className="text-secondary-500 mb-6">
        در نمایش این صفحه خطایی رخ داد. لطفا دوباره تلاش کنید.
      </p>
      <div className="flex items-center justify-center gap-x-4">
        <button onClick={reset} className="btn btn--primary">
          تلاش مجدد
        </button>
        <Link href="/" className="btn btn--primary bg-white !text-primary-900 hover:!bg-primary-50">
          صفحه اصلی
        </Link>
      </div>
    </div>
  );
}
