"use client";

import Loading from "@/common/Loading";
import DetailList from "@/components/DetailList";
import { useGetOneCoupon } from "@/hooks/useCoupons";
import { getErrorMessage } from "@/utils/errors";
import { toLocalDateString } from "@/utils/toLocalDate";
import {
  toPersianNumbers,
  toPersianNumbersWithComma,
} from "@/utils/toPersianNumbers";
import Link from "next/link";
import { useParams } from "next/navigation";

const typeLabels = { percent: "درصدی", fixedProduct: "قیمت ثابت" };

function CouponDetailPage() {
  const { id } = useParams();
  const { data, isLoading, error } = useGetOneCoupon(id);
  const { coupon } = data || {};

  if (isLoading) return <Loading />;

  if (error || !coupon) {
    return (
      <div className="text-center py-16">
        <p className="text-xl font-bold mb-6">
          {getErrorMessage(error, "کد تخفیف با این شناسه یافت نشد.")}
        </p>
        <Link href="/admin/coupons" className="btn btn--primary">
          بازگشت به لیست کد تخفیف
        </Link>
      </div>
    );
  }

  const productIds = coupon.productIds || [];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold">
          کد تخفیف <span className="font-mono">{coupon.code}</span>
        </h1>
        <div className="flex items-center gap-x-4">
          <Link href={`/admin/coupons/edit/${coupon._id}`} className="text-primary-900 font-bold">
            ویرایش
          </Link>
          <Link href="/admin/coupons" className="text-secondary-500 hover:text-primary-900">
            بازگشت به لیست
          </Link>
        </div>
      </div>

      <DetailList
        items={[
          { label: "کد", value: coupon.code },
          { label: "نوع", value: typeLabels[coupon.type] || coupon.type },
          {
            label: "مقدار",
            value: `${toPersianNumbersWithComma(coupon.amount)}${coupon.type === "percent" ? "٪" : " تومان"}`,
          },
          {
            label: "مصرف‌شده / ظرفیت",
            value: `${toPersianNumbers(coupon.usageCount ?? 0)} / ${toPersianNumbers(coupon.usageLimit ?? 0)}`,
          },
          { label: "تاریخ انقضا", value: toLocalDateString(coupon.expireDate) },
          {
            label: "وضعیت",
            value: new Date(coupon.expireDate) < new Date() ? (
              <span className="badge badge--error">منقضی شده</span>
            ) : (
              <span className="badge badge--success">فعال</span>
            ),
          },
        ]}
      />

      <h2 className="font-bold text-lg mb-3">شامل محصولات</h2>
      {productIds.length === 0 ? (
        <p className="text-secondary-500">این کد روی همه محصولات قابل استفاده است.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {productIds.map((p) => (
            <span key={p._id} className="badge badge--secondary">
              {p.title}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
export default CouponDetailPage;
