import Link from "next/link";

// Rendered (inside the storefront layout) when a product/page calls notFound().
export default function NotFound() {
  return (
    <div className="text-center py-16">
      <p className="text-7xl font-black text-primary-900 mb-4">۴۰۴</p>
      <h1 className="text-2xl font-bold mb-2">صفحه‌ای که دنبال آن هستید پیدا نشد</h1>
      <p className="text-secondary-500 mb-8">
        ممکن است آدرس اشتباه باشد یا صفحه جابه‌جا شده باشد.
      </p>
      <div className="flex items-center justify-center gap-x-4">
        <Link href="/" className="btn btn--primary">
          صفحه اصلی
        </Link>
        <Link href="/products" className="btn btn--primary bg-white !text-primary-900 hover:!bg-primary-50">
          مشاهده محصولات
        </Link>
      </div>
    </div>
  );
}
