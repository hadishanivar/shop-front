import { getOneProdcutBySlug } from "@/services/productService";
import { notFound } from "next/navigation";
import AddToCart from "./AddToCart";
import ProductImage from "@/components/ProductImage";
import ProductPrice from "@/components/ProductPrice";
import { toPersianNumbers } from "@/utils/toPersianNumbers";

// Products are created from the admin panel at runtime, so their pages are rendered
// per request (SSR) instead of being pre-built at `next build` time.
export const dynamic = "force-dynamic";

// Shared by generateMetadata and the page (React's `cache()` needs React 19, so the
// product is simply fetched once per caller).
async function loadProduct(slug) {
  try {
    const { product } = await getOneProdcutBySlug(slug);
    return product || null;
  } catch (error) {
    console.error("[product] could not load product:", error?.message);
    return null;
  }
}

export async function generateMetadata({ params }) {
  const product = await loadProduct(params.slug);
  if (!product) return { title: "محصول یافت نشد | Next Shop Panel" };
  return {
    title: `${product.title} | Next Shop Panel`,
    description: product.description || undefined,
  };
}

async function Page({ params }) {
  const { slug } = params;
  const product = await loadProduct(slug);
  if (!product) notFound();

  const inStock = Number(product.countInStock) > 0;

  return (
    <div className="max-w-4xl">
      <div className="grid grid-cols-3 gap-8 mb-8">
        <div className="col-span-1">
          <ProductImage
            src={product.imageLink}
            alt={product.title}
            className="w-full aspect-square object-cover rounded-2xl border"
          />
        </div>
        <div className="col-span-2">
          <h1 className="font-bold text-2xl mb-3">{product.title}</h1>
          {(product.brand || product.category?.title) && (
            <p className="text-secondary-500 mb-4">
              {product.brand && <span>برند: {product.brand}</span>}
              {product.brand && product.category?.title && <span className="mx-2">•</span>}
              {product.category?.title && <span>دسته‌بندی: {product.category.title}</span>}
            </p>
          )}
          <div className="mb-4">
            <ProductPrice
              price={product.price}
              offPrice={product.offPrice}
              discount={product.discount}
              size="lg"
            />
          </div>
          <p className="mb-4">
            وضعیت:{" "}
            {inStock ? (
              <span className="badge badge--success">موجود</span>
            ) : (
              <span className="badge badge--error">ناموجود</span>
            )}
            {inStock && Number(product.countInStock) <= 5 && (
              <span className="text-secondary-500 text-sm mr-2">
                تنها {toPersianNumbers(product.countInStock)} عدد در انبار
              </span>
            )}
          </p>
          {Array.isArray(product.tags) && product.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-4">
              {product.tags.map((tag) => (
                <span key={tag} className="badge badge--secondary text-xs">
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <section className="border-t pt-6">
        <h2 className="font-bold text-lg mb-3">توضیحات محصول</h2>
        <p className="leading-8 text-secondary-800 whitespace-pre-line">
          {product.description || "توضیحاتی برای این محصول ثبت نشده است."}
        </p>
      </section>

      <div className="mt-8">
        <AddToCart product={product} />
      </div>
    </div>
  );
}
export default Page;
