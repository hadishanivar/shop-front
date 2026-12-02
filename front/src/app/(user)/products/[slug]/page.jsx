import { getOneProdcutBySlug } from "@/services/productService";
import { notFound } from "next/navigation";
import AddToCart from "./AddToCart";
import {
  toPersianNumbers,
  toPersianNumbersWithComma,
} from "@/utils/toPersianNumbers";

// Products are created from the admin panel at runtime, so their pages are rendered
// per request (SSR) instead of being pre-built at `next build` time.
export const dynamic = "force-dynamic";

async function Page({ params }) {
  const { slug } = params;

  let product;
  try {
    ({ product } = await getOneProdcutBySlug(slug));
  } catch (error) {
    console.error("[product] could not load product:", error?.message);
  }
  if (!product) notFound();

  return (
    <div>
      <h1 className="font-bold text-2xl mb-6">{product.title}</h1>
      <p className="mb-6">{product.description}</p>
      <p className="mb-6">
        قیمت محصول :{" "}
        <span className={`${product.discount ? "line-through" : "font-bold"}`}>
          {toPersianNumbersWithComma(product.price)}
        </span>
      </p>
      {!!product.discount && (
        <div className="flex items-center gap-x-2 mb-6">
          <p className="text-xl font-bold">
            قیمت با تخفیف : {toPersianNumbersWithComma(product.offPrice)}
          </p>
          <div className="bg-rose-500 px-2 py-0.5 rounded-xl text-white text-sm">
            {toPersianNumbers(product.discount)} %
          </div>
        </div>
      )}
      <AddToCart product={product} />
    </div>
  );
}
export default Page;
