"use client";

import Loading from "@/common/Loading";
import PaymentTable from "@/components/PaymentTable";
import { useGetUser } from "@/hooks/useAuth";
import { toLocalDateString } from "@/utils/toLocalDate";
import Link from "next/link";

function Profile() {
  const { data, isLoading } = useGetUser();
  const { user, payments } = data || {};

  if (isLoading) return <Loading />;

  // Session expired or the API is unreachable – never render `user.name` on undefined.
  if (!user) {
    return (
      <div className="py-10 text-center">
        <p className="font-bold mb-4">برای مشاهده این صفحه لطفا وارد حساب کاربری شوید.</p>
        <Link href="/auth" className="btn btn--primary inline-block">
          ورود
        </Link>
      </div>
    );
  }

  const latestPayments = [...(payments || [])]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 3);

  return (
    <div className="py-4">
      <h1 className="mb-4 text-xl">
        سلام ! <span className="font-bold">{user.name || "کاربر"}</span> خوش آمدی!
      </h1>
      <p>
        <span>تاریخ پیوستن:</span>
        <span> {toLocalDateString(user.createdAt)} </span>
      </p>
      <div className="border rounded-xl mt-8">
        <div className="p-4 flex items-center justify-between">
          <h2 className="font-bold text-xl">آخرین سفارشات کاربر</h2>
          <Link className="text-primary-900 font-bold" href="/profile/payments">
            مشاهده همه سفارشات
          </Link>
        </div>
        {latestPayments.length === 0 ? (
          <p className="p-4 text-secondary-500">هنوز سفارشی ثبت نکرده‌اید.</p>
        ) : (
          <PaymentTable payments={latestPayments} />
        )}
      </div>
    </div>
  );
}
export default Profile;
