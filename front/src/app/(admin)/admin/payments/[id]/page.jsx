"use client";

import Loading from "@/common/Loading";
import DetailList from "@/components/DetailList";
import PaymentStatus from "@/components/PaymentStatus";
import { useGetPaymentById } from "@/hooks/usePayments";
import { getErrorMessage } from "@/utils/errors";
import { toLocalDateString } from "@/utils/toLocalDate";
import {
  toPersianNumbers,
  toPersianNumbersWithComma,
} from "@/utils/toPersianNumbers";
import Link from "next/link";
import { useParams } from "next/navigation";

function PaymentDetailPage() {
  const { id } = useParams();
  const { data, isLoading, error } = useGetPaymentById(id);
  const { payment } = data || {};

  if (isLoading) return <Loading />;

  if (error || !payment) {
    return (
      <div className="text-center py-16">
        <p className="text-xl font-bold mb-6">
          {getErrorMessage(error, "سفارشی با این شناسه یافت نشد.")}
        </p>
        <Link href="/admin/payments" className="btn btn--primary">
          بازگشت به لیست سفارشات
        </Link>
      </div>
    );
  }

  const items = payment.cart?.productDetail || [];
  const payDetail = payment.cart?.payDetail || {};

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold">سفارش {payment.invoiceNumber}</h1>
        <Link href="/admin/payments" className="text-primary-900 font-bold">
          بازگشت به لیست سفارشات
        </Link>
      </div>

      <DetailList
        items={[
          { label: "شماره فاکتور", value: payment.invoiceNumber },
          { label: "تاریخ", value: toLocalDateString(payment.createdAt) },
          { label: "وضعیت", value: <PaymentStatus status={payment.status} /> },
          { label: "مبلغ", value: `${toPersianNumbersWithComma(payment.amount)} تومان` },
          { label: "توضیحات", value: payment.description },
        ]}
      />

      {payment.user && (
        <DetailList
          title="مشتری"
          items={[
            { label: "نام", value: payment.user.name },
            { label: "ایمیل", value: payment.user.email },
            { label: "شماره موبایل", value: payment.user.phoneNumber },
          ]}
        />
      )}

      <h2 className="font-bold text-lg mb-3">محصولات سفارش</h2>
      <div className="shadow-sm overflow-auto mb-8">
        <table className="border-collapse table-auto w-full min-w-[640px] text-sm">
          <thead>
            <tr>
              <th className="table__th">#</th>
              <th className="table__th">محصول</th>
              <th className="table__th">قیمت واحد</th>
              <th className="table__th">تعداد</th>
              <th className="table__th">جمع</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => {
              const unit = item.offPrice || item.price;
              return (
                <tr key={item._id}>
                  <td className="table__td">{toPersianNumbers(index + 1)}</td>
                  <td className="table__td font-bold">{item.title}</td>
                  <td className="table__td">{toPersianNumbersWithComma(unit)}</td>
                  <td className="table__td">{toPersianNumbers(item.quantity)}</td>
                  <td className="table__td font-bold">
                    {toPersianNumbersWithComma(unit * item.quantity)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="max-w-sm border rounded-xl px-4 py-4 space-y-3">
        <div className="flex items-center justify-between">
          <span>جمع کل</span>
          <span>{toPersianNumbersWithComma(payDetail.totalGrossPrice)}</span>
        </div>
        <div className="flex items-center justify-between">
          <span>تخفیف</span>
          <span>{toPersianNumbersWithComma(payDetail.totalOffAmount)} -</span>
        </div>
        <div className="flex items-center justify-between font-bold text-lg">
          <span>مبلغ پرداخت‌شده</span>
          <span>{toPersianNumbersWithComma(payDetail.totalPrice ?? payment.amount)}</span>
        </div>
      </div>
    </div>
  );
}
export default PaymentDetailPage;
