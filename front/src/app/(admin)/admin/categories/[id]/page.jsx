"use client";

import Loading from "@/common/Loading";
import DetailList from "@/components/DetailList";
import { categoryTypes } from "@/components/CategoryForm";
import { useGetCategoryById } from "@/hooks/useCategories";
import { getErrorMessage } from "@/utils/errors";
import Link from "next/link";
import { useParams } from "next/navigation";

function CategoryDetailPage() {
  const { id } = useParams();
  const { data, isLoading, error } = useGetCategoryById(id);
  const { category } = data || {};

  if (isLoading) return <Loading />;

  if (error || !category) {
    return (
      <div className="text-center py-16">
        <p className="text-xl font-bold mb-6">
          {getErrorMessage(error, "دسته‌بندی با این شناسه یافت نشد.")}
        </p>
        <Link href="/admin/categories" className="btn btn--primary">
          بازگشت به لیست دسته‌بندی‌ها
        </Link>
      </div>
    );
  }

  const typeLabel = categoryTypes.find((c) => c.value === category.type)?.label || category.type;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold">{category.title}</h1>
        <div className="flex items-center gap-x-4">
          <Link href={`/admin/categories/edit/${category._id}`} className="text-primary-900 font-bold">
            ویرایش
          </Link>
          <Link href="/admin/categories" className="text-secondary-500 hover:text-primary-900">
            بازگشت به لیست
          </Link>
        </div>
      </div>

      <DetailList
        items={[
          { label: "عنوان", value: category.title },
          { label: "عنوان انگلیسی", value: category.englishTitle },
          { label: "نوع", value: typeLabel },
          { label: "توضیحات", value: category.description },
        ]}
      />
    </div>
  );
}
export default CategoryDetailPage;
