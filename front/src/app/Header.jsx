"use client";

import { useGetUser } from "@/hooks/useAuth";
import { logout } from "@/services/authServices";
import { getErrorMessage } from "@/utils/errors";
import { toPersianNumbers } from "@/utils/toPersianNumbers";
import Link from "next/link";
import { toast } from "react-hot-toast";
import { HiOutlineLogout } from "react-icons/hi";

function Header() {
  const { data, isLoading } = useGetUser();
  const { user, cart } = data || {};

  const logoutHandler = async () => {
    try {
      await logout();
      document.location.href = "/";
    } catch (error) {
      toast.error(getErrorMessage(error, "خروج از حساب کاربری انجام نشد."));
    }
  };

  const cartCount = cart?.payDetail?.productIds?.length ?? 0;

  return (
    <header
      className={`shadow-md mb-10 sticky top-0 transition-all duration-200 bg-white ${
        isLoading ? "blur-sm opacity-70" : "opacity-100 blur-0"
      }`}
    >
      <nav>
        <ul className="flex items-center justify-between py-2 container xl:max-w-screen-xl">
          <li>
            <Link className="block py-2" href="/">
              خانه
            </Link>
          </li>
          <li>
            <Link className="block py-2" href="/products">
              محصولات
            </Link>
          </li>
          <li>
            <Link className="block py-2" href="/profile">
              پنل کاربر
            </Link>
          </li>
          <li>
            <Link className="block py-2" href="/admin">
              پنل ادمین
            </Link>
          </li>
          <li>
            <Link className="block py-2" href="/cart">
              سبد خرید ({toPersianNumbers(cartCount)})
            </Link>
          </li>
          {user ? (
            <li className="flex items-center gap-x-4">
              <span className="font-bold">{user.name}</span>
              <button
                onClick={logoutHandler}
                className="flex items-center gap-x-1 text-secondary-500 hover:text-rose-600"
                title="خروج از حساب کاربری"
              >
                <HiOutlineLogout className="w-5 h-5" />
                <span>خروج</span>
              </button>
            </li>
          ) : (
            <li>
              <Link className="block py-2" href="/auth">
                ورود
              </Link>
            </li>
          )}
        </ul>
      </nav>
    </header>
  );
}
export default Header;
