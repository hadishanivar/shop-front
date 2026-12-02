import { getCategories } from "@/services/categoryService";
import { getProducts } from "@/services/productService";
import CategorySidebar from "./CategorySidebar";
import queryString from "query-string";
import { toLocalDateStringShort } from "@/utils/toLocalDate";
import Link from "next/link";
import AddToCart from "./[slug]/AddToCart";
import LikeProduct from "./LikeProduct";
import { cookies } from "next/headers";
import { toStringCookies } from "@/utils/toStringCookies";

export const dynamic = "force-dynamic"; // eq to {cache :"no-store"} or SSR in pages Dir. :)

async function Products({ searchParams }) {
  const cookieStore = cookies();
  const strCookies = toStringCookies(cookieStore);

  // The list is rendered on the server, so a backend outage must not take the whole
  // page down – fall back to an empty list and show a notice instead of a 500.
  let products = [];
  let categories = [];
  let apiError = null;
  try {
    const [productsData, categoriesData] = await Promise.all([
      getProducts(queryString.stringify(searchParams), strCookies),
      getCategories(),
    ]);
    products = productsData?.products ?? [];
    categories = categoriesData?.categories ?? [];
  } catch (error) {
    console.error("[products] could not load data from the API:", error?.message);
    apiError = "اتصال به سرور برقرار نشد. لطفا چند لحظه دیگر دوباره تلاش کنید.";
  }

  return (
    <div>
      <h1 className="text-xl font-bold mb-6">صفحه محصولات</h1>
      {apiError && (
        <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-amber-800">
          {apiError}
        </div>
      )}
      <div className="grid grid-cols-4">
        <CategorySidebar categories={categories} />
        <div className="col-span-3">
          {!apiError && products.length === 0 && (
            <p className="text-secondary-500">محصولی برای نمایش وجود ندارد.</p>
          )}
          <div className="grid grid-cols-3 gap-4">
            {products.map((product) => {
              return (
                <div
                  className="col-span-1 border rounded-xl shadow-md p-4"
                  key={product._id}
                >
                  <h2 className="font-bold text-xl mb-4">{product.title}</h2>
                  <div className="mb-4">
                    <span>تاریخ ساختن: </span>
                    <span className="font-bold">
                      {toLocalDateStringShort(product.createdAt)}
                    </span>
                  </div>
                  <Link
                    className="text-primary-900 font-bold mb-4 block"
                    href={`/products/${product.slug}`}
                  >
                    مشاهده محصول
                  </Link>
                  <LikeProduct product={product} />
                  <AddToCart product={product} />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
export default Products;
