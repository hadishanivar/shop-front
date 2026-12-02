import { toPersianNumbers, toPersianNumbersWithComma } from "@/utils/toPersianNumbers";

function ProductPrice({ price, offPrice, discount, size = "md" }) {
  const hasDiscount = Boolean(discount);
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {hasDiscount && (
        <span className="badge badge--error text-xs">{toPersianNumbers(discount)}٪</span>
      )}
      <span className={`font-bold ${size === "lg" ? "text-2xl" : "text-lg"}`}>
        {toPersianNumbersWithComma(hasDiscount ? offPrice : price)}
      </span>
      <span className="text-secondary-500 text-sm">تومان</span>
      {hasDiscount && (
        <span className="text-secondary-400 line-through text-sm">
          {toPersianNumbersWithComma(price)}
        </span>
        )}
    </div>
  );
}

export default ProductPrice;
