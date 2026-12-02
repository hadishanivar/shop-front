"use client";

import Loading from "@/common/Loading";
import { useGetUser } from "@/hooks/useAuth";
import PaymentTable from "@/components/PaymentTable";

function Payments() {
  const { data, isLoading } = useGetUser();
  const { user, payments } = data || {};

  if (isLoading) return <Loading />;

  if (!user) {
    return <p className="text-secondary-500">برای مشاهده سفارشات لطفا وارد حساب کاربری شوید.</p>;
  }

  return (
    <div>
      <h1 className="text-xl font-bold">سفارشات کاربر</h1>
      {payments?.length ? (
        <PaymentTable payments={payments} />
      ) : (
        <p className="my-8 text-secondary-500">هنوز سفارشی ثبت نکرده‌اید.</p>
      )}
    </div>
  );
}
export default Payments;
