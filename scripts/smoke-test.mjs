#!/usr/bin/env node
/**
 * End-to-end smoke test for a running stack: Next.js (default http://127.0.0.1:3000) with
 * its /api proxy pointed at the mock API (or any backend implementing the same contract).
 *
 *   node scripts/smoke-test.mjs                              # against localhost:3000
 *   BASE_URL=https://shop.example.com node scripts/smoke-test.mjs
 *
 * It exercises public pages, the API proxy, auth (OTP), role-based access, cart → payment
 * and the admin CRUD. Exit code is 0 only when every check passes.
 * Note: the run creates a test user + order and a temporary category/product (deleted again).
 */
const BASE_URL = (process.env.BASE_URL || "http://127.0.0.1:3000").replace(/\/+$/, "");
const ADMIN_PHONE = process.env.ADMIN_PHONE || "09120000000";

let passed = 0;
let failed = 0;

function check(name, condition, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`  ✓ ${name}`);
  } else {
    failed += 1;
    console.log(`  ✗ ${name}${detail ? ` → ${detail}` : ""}`);
  }
}

class CookieJar {
  constructor() {
    this.cookies = new Map();
  }
  absorb(res) {
    for (const cookie of res.headers.getSetCookie?.() ?? []) {
      const [pair] = cookie.split(";");
      const i = pair.indexOf("=");
      if (i > 0) this.cookies.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
    }
  }
  header() {
    return [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
  }
}

async function page(path, jar) {
  const res = await fetch(`${BASE_URL}${path}`, {
    redirect: "manual",
    headers: jar?.cookies.size ? { Cookie: jar.header() } : {},
  });
  const text = await res.text().catch(() => "");
  return { status: res.status, text, headers: res.headers, location: res.headers.get("location") || "" };
}

async function api(jar, method, path, body) {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    redirect: "manual",
    headers: {
      "Content-Type": "application/json",
      ...(jar?.cookies.size ? { Cookie: jar.header() } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  jar?.absorb(res);
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* non-JSON body */
  }
  return { status: res.status, json, headers: res.headers };
}

async function login(phoneNumber) {
  const jar = new CookieJar();
  const otp = await api(jar, "POST", "/api/user/get-otp", { phoneNumber });
  if (otp.status !== 200 || !otp.json?.data?.code) {
    return { jar, ok: false, error: `get-otp → ${otp.status} ${otp.json?.message || ""}` };
  }
  const verified = await api(jar, "POST", "/api/user/check-otp", { phoneNumber, otp: otp.json.data.code });
  if (verified.status !== 200 || !verified.json?.data?.user) {
    return { jar, ok: false, error: `check-otp → ${verified.status} ${verified.json?.message || ""}` };
  }
  return { jar, ok: true, user: verified.json.data.user };
}

const randomPhone = () => `0935${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`;

async function main() {
  console.log(`\nSmoke test → ${BASE_URL}\n`);

  console.log("Public pages & API proxy");
  const health = await api(null, "GET", "/api/health");
  check("GET /api/health → 200 ok", health.status === 200 && health.json?.data?.status === "ok", `${health.status}`);
  const home = await page("/");
  check("GET / → 200 storefront", home.status === 200 && home.text.includes("خانه"), `${home.status}`);
  check("security header X-Content-Type-Options", home.headers.get("x-content-type-options") === "nosniff");
  const productsPage = await page("/products");
  check("GET /products → 200 (SSR list)", productsPage.status === 200 && productsPage.text.includes("صفحه محصولات"), `${productsPage.status}`);
  const list = await api(null, "GET", "/api/product/list?limit=6&offset=0");
  const products = list.json?.data?.products || [];
  check("GET /api/product/list → products with category", list.status === 200 && products.length > 0 && Boolean(products[0].category?.title), `${list.status}`);
  const total = Number(list.json?.data?.total);
  if (Number.isFinite(total) && total > 6) {
    const page2 = await page("/products?page=2");
    check("pagination: /products?page=2 → 200", page2.status === 200, `${page2.status}`);
  }
  if (products[0]) {
    const detail = await page(`/products/${products[0].slug}`);
    check(
      "GET /products/:slug → 200 with product title in <title>",
      detail.status === 200 && detail.text.includes("<title>") && detail.text.includes(products[0].title.slice(0, 12)),
      `${detail.status}`
    );
  }
  const notFoundProduct = await page("/products/this-product-does-not-exist");
  check("GET /products/unknown → 404 (Persian page)", notFoundProduct.status === 404 && notFoundProduct.text.includes("۴۰۴"), `${notFoundProduct.status}`);
  const notFoundRoute = await page("/no/such/route");
  check("GET /no/such/route → 404 (Persian page)", notFoundRoute.status === 404 && notFoundRoute.text.includes("۴۰۴"), `${notFoundRoute.status}`);
  const image = await fetch(`${BASE_URL}/api/img/${encodeURIComponent(products[0]?.slug || "x")}.svg`);
  check("GET /api/img/:slug.svg → image/svg+xml", image.status === 200 && (image.headers.get("content-type") || "").includes("image/svg+xml"), `${image.status}`);

  console.log("\nAccess control (anonymous)");
  const anonProfile = await page("/profile");
  check("GET /profile (anonymous) → redirect to /auth", anonProfile.status === 307 && anonProfile.location.endsWith("/auth"), `${anonProfile.status} ${anonProfile.location}`);
  const anonAdmin = await page("/admin");
  check("GET /admin (anonymous) → redirect to /auth", anonAdmin.status === 307 && anonAdmin.location.endsWith("/auth"), `${anonAdmin.status} ${anonAdmin.location}`);
  const anonApi = await api(null, "GET", "/api/user/profile");
  check("GET /api/user/profile (anonymous) → 401", anonApi.status === 401, `${anonApi.status}`);
  const anonCart = await api(null, "POST", "/api/cart/add", { productId: "x" });
  check("POST /api/cart/add (anonymous) → 401", anonCart.status === 401, `${anonCart.status}`);

  console.log("\nAdmin");
  const admin = await login(ADMIN_PHONE);
  check(`login as ${ADMIN_PHONE} (OTP)`, admin.ok, admin.error);
  check("admin role returned", admin.user?.role === "ADMIN", String(admin.user?.role));
  if (admin.ok) {
    const adminPage = await page("/admin", admin.jar);
    check("GET /admin (admin) → 200", adminPage.status === 200, `${adminPage.status}`);
    const users = await api(admin.jar, "GET", "/api/admin/user/list");
    const userList = users.json?.data?.users || [];
    check("GET /api/admin/user/list → users", users.status === 200 && userList.length > 0, `${users.status}`);
    if (userList[0]) {
      const one = await api(admin.jar, "GET", `/api/admin/user/${userList[0]._id}`);
      check("GET /api/admin/user/:id → user + payments[]", one.status === 200 && one.json?.data?.user && Array.isArray(one.json?.data?.payments), `${one.status}`);
    }
    const payments = await api(admin.jar, "GET", "/api/admin/payment/list");
    check("GET /api/admin/payment/list → payments[]", payments.status === 200 && Array.isArray(payments.json?.data?.payments), `${payments.status}`);
    const coupons = await api(admin.jar, "GET", "/api/admin/coupon/list");
    check("GET /api/admin/coupon/list → coupons[]", coupons.status === 200 && Array.isArray(coupons.json?.data?.coupons), `${coupons.status}`);

    const category = await api(admin.jar, "POST", "/api/admin/category/add", {
      title: "دسته تست",
      englishTitle: `smoke-${Date.now()}`,
      description: "created by smoke test",
      type: "product",
    });
    const categoryId = category.json?.data?.category?._id;
    check("POST /api/admin/category/add → 201-ish", category.status === 200 && Boolean(categoryId), `${category.status} ${category.json?.message || ""}`);

    const created = await api(admin.jar, "POST", "/api/admin/product/add", {
      title: "محصول تست smoke",
      description: "temp",
      price: "1000000",
      discount: "10",
      countInStock: "3",
      tags: ["test"],
      category: categoryId,
    });
    const product = created.json?.data?.product;
    check("POST /api/admin/product/add → product with computed offPrice", created.status === 200 && product?.offPrice === 900000, `${created.status} ${created.json?.message || ""}`);

    if (product) {
      const newPage = await page(`/products/${product.slug}`);
      check("new product page is live immediately (SSR)", newPage.status === 200 && newPage.text.includes("محصول تست smoke"), `${newPage.status}`);
      const invalid = await api(admin.jar, "POST", "/api/admin/product/add", { title: "", price: "abc", category: "nope" });
      check("validation errors → 400 with message", invalid.status === 400 && Boolean(invalid.json?.message), `${invalid.status}`);
      const updated = await api(admin.jar, "PATCH", `/api/admin/product/update/${product._id}`, { title: "محصول ویرایش شد", price: "2000000", discount: "0", countInStock: "5", category: categoryId });
      check("PATCH /api/admin/product/update/:id", updated.status === 200 && updated.json?.data?.product?.title === "محصول ویرایش شد", `${updated.status}`);
      const removed = await api(admin.jar, "DELETE", `/api/admin/product/remove/${product._id}`);
      check("DELETE /api/admin/product/remove/:id", removed.status === 200, `${removed.status}`);
    }
    if (categoryId) {
      const removedCat = await api(admin.jar, "DELETE", `/api/admin/category/remove/${categoryId}`);
      check("DELETE /api/admin/category/remove/:id", removedCat.status === 200, `${removedCat.status}`);
    }
    await api(admin.jar, "POST", "/api/user/logout");
  }

  console.log("\nRegular user (new account)");
  const phone = randomPhone();
  const user = await login(phone);
  check(`login with new number ${phone}`, user.ok, user.error);
  check("new user starts inactive (→ complete-profile)", user.user?.isActive === false, String(user.user?.isActive));
  if (user.ok) {
    const forbiddenPage = await page("/admin", user.jar);
    check("GET /admin (regular user) → redirect to /", forbiddenPage.status === 307 && /\/$/.test(forbiddenPage.location), `${forbiddenPage.status} ${forbiddenPage.location}`);
    const forbiddenApi = await api(user.jar, "GET", "/api/admin/user/list");
    check("GET /api/admin/user/list (regular user) → 403", forbiddenApi.status === 403, `${forbiddenApi.status}`);
    const completed = await api(user.jar, "POST", "/api/user/complete-profile", { name: "کاربر smoke", email: `smoke-${Date.now()}@example.com` });
    check("POST /api/user/complete-profile → active", completed.status === 200 && completed.json?.data?.user?.isActive === true, `${completed.status}`);
    const profilePage = await page("/profile", user.jar);
    check("GET /profile (logged in) → 200", profilePage.status === 200, `${profilePage.status}`);

    if (products[0]) {
      const add = await api(user.jar, "POST", "/api/cart/add", { productId: products[0]._id });
      check("POST /api/cart/add → cart with payDetail", add.status === 200 && add.json?.data?.cart?.payDetail?.productIds?.length === 1, `${add.status}`);
      const pay = await api(user.jar, "POST", "/api/payment/create");
      check("POST /api/payment/create → COMPLETED", pay.status === 200 && pay.json?.data?.payment?.status === "COMPLETED", `${pay.status} ${pay.json?.message || ""}`);
      const profile = await api(user.jar, "GET", "/api/user/profile");
      check("profile shows the order and an empty cart", profile.status === 200 && profile.json?.data?.payments?.length >= 1 && profile.json?.data?.cart?.productDetail?.length === 0, `${profile.status}`);
    }
    const logout = await api(user.jar, "POST", "/api/user/logout");
    const after = await api(user.jar, "GET", "/api/user/profile");
    check("logout → session invalid (401)", logout.status === 200 && after.status === 401, `${logout.status}/${after.status}`);
  }

  console.log(`\n${passed} passed, ${failed} failed\n`);
  process.exit(failed ? 1 : 0);
}

main().catch((error) => {
  console.error("\nSmoke test crashed:", error);
  process.exit(1);
});
