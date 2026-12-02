import ProductsFilter from "./ProductsFilter";
import ProductsSearch from "./ProductsSearch";
import ProductsSort from "./ProductsSort";

function CategorySidebar({ categories }) {
  return (
    <div className="col-span-1">
      <ProductsSearch />
      <ProductsFilter categories={categories} />
      <ProductsSort />
    </div>
  );
}
export default CategorySidebar;
