"use client";

import Loading from "@/common/Loading";
import DetailList from "@/components/DetailList";
import PaymentTable from "@/components/PaymentTable";
import { useGetUserById } from "@/hooks/useAuth";
import { getErrorMessage } from "@/utils/errors";
import { toLocalDateString } from "@/utils/toLocalDate";
import Link from "next/link";
import { useParams } from "next/navigation";

function UserDetailPage() {
  const { id } = useParams();
  const { data, isLoading, error } = useGetUserById(id);
  const { user, payments } = data || {};

  if (isLoading) return <Loading />;

  if (error || !user) {
    return (
      <div className="text-center py-16">
        <p className="text-xl font-bold mb-6">
          {getErrorMessage(error, "کاربری با این شناسه یافت نشد.")}
        </p>
        <Link href="/admin/users" className="btn btn--primary">
          بازگشت به لیست کاربران
        </Link>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold">{user.name || "کاربر بدون نام"}</h1>
        <Link href="/admin/users" className="text-primary-900 font-bold">
          بازگشت به لیست کاربران
        </Link>
      </div>

      <DetailList
        items={[
          { label: "نام و نام خانوادگی", value: user.name },
          { label: "ایمیل", value: user.email },
          { label: "شماره موبایل", value: user.phoneNumber },
          { label: "نقش", value: user.role === "ADMIN" ? "مدیر" : "کاربر" },
          { label: "وضعیت پروفایل", value: user.isActive ? "تکمیل شده" : "تکمیل نشده" },
          { label: "تاریخ پیوستن", value: toLocalDateString(user.createdAt) },
        ]}
      />

      <div className="border rounded-xl p-4">
        <h2 className="font-bold text-xl mb-2">
          سفارش‌های کاربر{" "}
          {Array.isArray(payments) && payments.length > 0 && (
            <span className="text-secondary-500 text-base font-normal">({payments.length} سفارش)</span>
          )}
        </h2>
        {Array.isArray(payments) && payments.length > 0 ? (
          <PaymentTable payments={payments} />
        ) : (
          <p className="py-4 text-secondary-500">این کاربر هنوز سفارشی ثبت نکرده است.</p>
        )}
      </div>
    </div>
  );
}
export default UserDetailPage;
