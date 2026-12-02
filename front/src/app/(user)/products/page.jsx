import { getCategories } from "@/services/categoryService";
import { getProducts } from "@/services/productService";
import CategorySidebar from "./CategorySidebar";
import Pagination from "@/components/Pagination";
import ProductImage from "@/components/ProductImage";
import ProductPrice from "@/components/ProductPrice";
import { toLocalDateStringShort } from "@/utils/toLocalDate";
import Link from "next/link";
import AddToCart from "./[slug]/AddToCart";
import LikeProduct from "./LikeProduct";
import { cookies } from "next/headers";
import { toStringCookies } from "@/utils/toStringCookies";

export const dynamic = "force-dynamic"; // eq to {cache :"no-store"} or SSR in pages Dir. :)

export const metadata = {
  title: "محصولات | Next Shop Panel",
};

const PAGE_SIZE = 6;

// searchParams values may be string | string[] – the API expects comma separated values.
const flat = (value) => (Array.isArray(value) ? value.join(",") : value);

function buildQuery(searchParams, offset) {
  const params = new URLSearchParams();
  const category = flat(searchParams.category);
  const sort = flat(searchParams.sort);
  const search = flat(searchParams.search);
  if (category) params.set("category", category);
  if (sort) params.set("sort", sort);
  if (search) params.set("search", search);
  params.set("limit", String(PAGE_SIZE));
  params.set("offset", String(offset));
  return params.toString();
}

async function Products({ searchParams }) {
  const cookieStore = cookies();
  const strCookies = toStringCookies(cookieStore);

  const page = Math.max(1, Number(flat(searchParams.page)) || 1);
  const offset = (page - 1) * PAGE_SIZE;

  // The list is rendered on the server, so a backend outage must not take the whole
  // page down – fall back to an empty list and show a notice instead of a 500.
  let products = [];
  let categories = [];
  let total;
  let apiError = null;
  try {
    const [productsData, categoriesData] = await Promise.all([
      getProducts(buildQuery(searchParams, offset), strCookies),
      getCategories(),
    ]);
    products = productsData?.products ?? [];
    total = productsData?.total;
    categories = categoriesData?.categories ?? [];
  } catch (error) {
    console.error("[products] could not load data from the API:", error?.message);
    apiError = "اتصال به سرور برقرار نشد. لطفا چند لحظه دیگر دوباره تلاش کنید.";
  }

  // Backends that don't report `total` simply get a single (unpaged) list.
  const totalPages = Number.isFinite(Number(total)) ? Math.max(1, Math.ceil(Number(total) / PAGE_SIZE)) : 1;
  const hasFilters = Boolean(flat(searchParams.category) || flat(searchParams.search));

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
            <div className="border rounded-xl p-10 text-center text-secondary-500">
              {hasFilters ? "محصولی با این فیلترها پیدا نشد." : "محصولی برای نمایش وجود ندارد."}
            </div>
          )}
          <div className="grid grid-cols-3 gap-4">
            {products.map((product) => {
              return (
                <div
                  className="col-span-1 border rounded-xl shadow-md p-4 flex flex-col bg-white"
                  key={product._id}
                >
                  <Link
                    href={`/products/${product.slug}`}
                    className="block overflow-hidden rounded-xl mb-4"
                  >
                    <ProductImage
                      src={product.imageLink}
                      alt={product.title}
                      className="w-full aspect-[4/3] object-cover"
                    />
                  </Link>
                  <h2 className="font-bold text-lg mb-2 line-clamp-2 min-h-[3.5rem]">
                    <Link href={`/products/${product.slug}`}>{product.title}</Link>
                  </h2>
                  <div className="text-secondary-500 text-sm mb-3">
                    {toLocalDateStringShort(product.createdAt)}
                  </div>
                  <div className="mb-4">
                    <ProductPrice
                      price={product.price}
                      offPrice={product.offPrice}
                      discount={product.discount}
                    />
                  </div>
                  <div className="mt-auto">
                    <LikeProduct product={product} />
                    <AddToCart product={product} />
                  </div>
                </div>
              );
            })}
          </div>
          <Pagination
            page={page}
            totalPages={totalPages}
            basePath="/products"
            searchParams={searchParams}
          />
        </div>
      </div>
    </div>
  );
}
export default Products;
