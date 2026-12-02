#!/usr/bin/env node
/**
 * Mock REST API for the shop-front Next.js app (../front).
 *
 * Zero dependencies – plain Node.js (>= 18). It implements every endpoint the frontend
 * calls (see front/src/services/*.js) with in-memory data, so the UI can be exercised
 * end-to-end without the real backend. Data is re-seeded on every start.
 *
 *   node mock-api/server.mjs                          # 0.0.0.0:5000  →  http://localhost:5000/api
 *   PORT=5000 HOST=0.0.0.0 node mock-api/server.mjs
 *
 * Demo account : 09120000000 → ADMIN. Any other Iranian mobile number → new USER
 *                (the OTP code is echoed in the response message – there is no SMS gateway).
 */
import http from "node:http";
import { randomBytes } from "node:crypto";

const PORT = Number(process.env.PORT) || 5000;
const HOST = process.env.HOST || "0.0.0.0";
const PREFIX = "/api";

const ACCESS_TTL = 60 * 60; // 1 hour
const REFRESH_TTL = 7 * 24 * 60 * 60; // 7 days
const OTP_TTL = 2 * 60 * 1000; // 2 minutes
const PHONE_RE = /^09\d{9}$/;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const badRequest = (m) => new HttpError(400, m);
const unauthorized = () => new HttpError(401, "لطفا ابتدا وارد حساب کاربری خود شوید");
const forbidden = () => new HttpError(403, "دسترسی غیرمجاز");
const notFound = (m = "منبع مورد نظر یافت نشد") => new HttpError(404, m);

let idCounter = 0x1000;
const newId = () => (++idCounter).toString(16).padStart(24, "0"); // Mongo-like id
const randomToken = () => randomBytes(32).toString("hex");
const daysAgo = (d, h = 0) => new Date(Date.now() - d * 864e5 - h * 36e5).toISOString();
const daysFromNow = (d) => new Date(Date.now() + d * 864e5).toISOString();
const toNumber = (v, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};
const round = (n) => Math.round(n);
const slugify = (s) =>
  String(s || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");

function parseCookies(header = "") {
  const out = {};
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function serializeCookie(name, value, { maxAge, httpOnly = true, path = "/" } = {}) {
  let s = `${name}=${encodeURIComponent(value)}; Path=${path}; SameSite=Lax`;
  if (maxAge !== undefined) s += `; Max-Age=${maxAge}`;
  if (httpOnly) s += "; HttpOnly";
  return s;
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (c) => {
      raw += c;
      if (raw.length > 1e6) {
        reject(badRequest("حجم درخواست بیش از حد مجاز است"));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(badRequest("بدنه درخواست JSON معتبر نیست"));
      }
    });
    req.on("error", reject);
  });
}

function corsHeaders(req) {
  const origin = req.headers.origin;
  if (!origin) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    Vary: "Origin",
  };
}

function sendJson(req, res, status, body, extraHeaders = {}) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
    "Cache-Control": "no-store",
    ...corsHeaders(req),
    ...extraHeaders,
  });
  res.end(payload);
}

// ---------------------------------------------------------------------------
// Seed data
// ---------------------------------------------------------------------------
const categories = new Map(); // id → category
const products = new Map(); // id → product
const users = new Map(); // id → user
const coupons = new Map(); // id → coupon
const payments = []; // ordered list
const carts = new Map(); // userId → [{ productId, quantity }]
const likedBy = new Map(); // productId → Set<userId>
const sessions = new Map(); // token → { userId, kind, exp }
const otps = new Map(); // phoneNumber → { code, exp }

function seed() {
  const cat = (title, englishTitle, description, type = "product") => {
    const c = { _id: newId(), title, englishTitle, description, type, createdAt: daysAgo(220) };
    categories.set(c._id, c);
    return c;
  };
  const laptop = cat("لپ‌تاپ", "laptop", "لپ‌تاپ‌های اداری و گیمینگ");
  const mobile = cat("موبایل", "mobile", "گوشی‌های هوشمند اندروید و iOS");
  const headphone = cat("هدفون و هندزفری", "headphone", "هدفون، هندزفری و ایرباد");
  const watch = cat("ساعت هوشمند", "smartwatch", "ساعت و مچ‌بند هوشمند");

  const prod = (p, category, days, likes) => {
    const price = toNumber(p.price);
    const discount = toNumber(p.discount);
    const offPrice = discount ? round(price - (price * discount) / 100) : price;
    const product = {
      _id: newId(),
      title: p.title,
      description: p.description,
      slug: p.slug,
      brand: p.brand,
      price,
      discount,
      offPrice,
      countInStock: toNumber(p.stock, 0),
      // Seeded products use the built-in SVG illustrations served by this mock (see productSvg).
      imageLink: p.imageLink || `/api/img/${p.slug}.svg`,
      tags: p.tags || [],
      category: category._id,
      likes,
      createdAt: daysAgo(days, p.hours || 0),
      updatedAt: daysAgo(days, p.hours || 0),
    };
    products.set(product._id, product);
    likedBy.set(product._id, new Set());
    return product;
  };

  const iphone = prod(
    {
      title: "گوشی موبایل اپل مدل iPhone 14 Pro ظرفیت 256 گیگابایت",
      slug: "iphone-14-pro-256gb",
      brand: "Apple",
      price: 78_000_000,
      discount: 3,
      stock: 6,
      tags: ["اپل", "آیفون", "پرچمدار"],
      description: "گوشی هوشمند اپل آیفون ۱۴ پرو با نمایشگر ۶.۱ اینچی Super Retina XDR، تراشه A16 Bionic و دوربین سه‌گانه ۴۸ مگاپیکسلی.",
    },
    mobile,
    12,
    148
  );
  prod(
    {
      title: "گوشی موبایل سامسونگ مدل Galaxy S23 ظرفیت 128 گیگابایت",
      slug: "samsung-galaxy-s23-128gb",
      brand: "Samsung",
      price: 52_000_000,
      discount: 0,
      stock: 11,
      tags: ["سامسونگ", "گلکسی"],
      description: "گلکسی S23 با نمایشگر Dynamic AMOLED 2X، تراشه Snapdragon 8 Gen 2 و باتری ۳۹۰۰ میلی‌آمپری.",
    },
    mobile,
    30,
    96
  );
  const redmi = prod(
    {
      title: "گوشی موبایل شیائومی مدل Redmi Note 12 ظرفیت 128 گیگابایت",
      slug: "xiaomi-redmi-note-12-128gb",
      brand: "Xiaomi",
      price: 11_800_000,
      discount: 15,
      stock: 30,
      tags: ["شیائومی", "ردمی", "اقتصادی"],
      description: "ردمی نوت ۱۲ با نمایشگر AMOLED ۶.۶۷ اینچی ۱۲۰ هرتز و شارژ سریع ۳۳ وات؛ انتخابی اقتصادی برای استفاده روزمره.",
    },
    mobile,
    5,
    211
  );
  const macbook = prod(
    {
      title: "لپ‌تاپ اپل مدل MacBook Pro 14 M2",
      slug: "macbook-pro-14-m2",
      brand: "Apple",
      price: 125_000_000,
      discount: 5,
      stock: 8,
      tags: ["اپل", "مک‌بوک", "حرفه‌ای"],
      description: "مک‌بوک پرو ۱۴ اینچ با تراشه M2، ۱۶ گیگابایت حافظه و ۵۱۲ گیگابایت SSD؛ مناسب توسعه‌دهندگان و ویرایشگران ویدیو.",
    },
    laptop,
    45,
    73
  );
  prod(
    {
      title: "لپ‌تاپ لنوو مدل IdeaPad 3 - Core i5",
      slug: "lenovo-ideapad-3-i5",
      brand: "Lenovo",
      price: 32_500_000,
      discount: 0,
      stock: 15,
      tags: ["لنوو", "اداری"],
      description: "لپ‌تاپ اقتصادی لنوو با پردازنده Core i5 نسل دوازدهم، ۸ گیگابایت رم و ۵۱۲ گیگابایت SSD؛ مناسب کارهای اداری و دانشجویی.",
    },
    laptop,
    60,
    41
  );
  prod(
    {
      title: "لپ‌تاپ ایسوس مدل TUF Gaming F15 - RTX 3050",
      slug: "asus-tuf-gaming-f15-rtx3050",
      brand: "ASUS",
      price: 58_900_000,
      discount: 10,
      stock: 5,
      tags: ["ایسوس", "گیمینگ"],
      description: "لپ‌تاپ گیمینگ TUF F15 با پردازنده Core i5، کارت گرافیک RTX 3050 و نمایشگر ۱۴۴ هرتز؛ ساخته‌شده برای گیمرها.",
    },
    laptop,
    20,
    58
  );
  const sony = prod(
    {
      title: "هدفون بی‌سیم سونی مدل WH-1000XM5",
      slug: "sony-wh-1000xm5",
      brand: "Sony",
      price: 24_500_000,
      discount: 0,
      stock: 9,
      tags: ["سونی", "نویز کنسلینگ"],
      description: "هدفون_over-ear سونی با بهترین نویزکنسلینگ کلاس خود، ۳۰ ساعت پخش موسیقی و طراحی سبک و راحت.",
    },
    headphone,
    8,
    87
  );
  const airpods = prod(
    {
      title: "هندزفری بی‌سیم اپل مدل AirPods Pro نسل دوم",
      slug: "airpods-pro-2",
      brand: "Apple",
      price: 14_900_000,
      discount: 8,
      stock: 20,
      tags: ["اپل", "ایرپاد"],
      description: "ایرپادز پرو ۲ با نویزکنسلینگ فعال، حالت شفافیت و کیس MagSafe با بلندگو؛ صدای فضایی شخصی‌سازی‌شده.",
    },
    headphone,
    3,
    132
  );
  const appleWatch = prod(
    {
      title: "ساعت هوشمند اپل واچ سری 8 - 45 میلی‌متر",
      slug: "apple-watch-series-8-45mm",
      brand: "Apple",
      price: 29_000_000,
      discount: 0,
      stock: 7,
      tags: ["اپل", "اپل واچ", "سلامت"],
      description: "اپل واچ سری ۸ با سنسور دمای بدن، تشخیص تصادف و نمایشگر همیشه‌روشن؛ همراه سلامتی شما در مچ دست.",
    },
    watch,
    15,
    64
  );
  prod(
    {
      title: "مچ‌بند هوشمند شیائومی مدل Mi Band 8",
      slug: "xiaomi-mi-band-8",
      brand: "Xiaomi",
      price: 3_900_000,
      discount: 20,
      stock: 50,
      tags: ["شیائومی", "می بند", "ورزشی"],
      description: "می بند ۸ با نمایشگر AMOLED ۱.۶۲ اینچی، ۱۵۰ حالت ورزشی و ۱۶ روز شارژدهی؛ سبک و مقرون‌به‌صرفه.",
    },
    watch,
    2,
    175
  );

  const admin = {
    _id: newId(),
    name: "مدیر سایت",
    email: "admin@shop.ir",
    phoneNumber: "09120000000",
    biography: "مدیر فروشگاه",
    role: "ADMIN",
    isActive: true,
    isVerifiedPhoneNumber: true,
    createdAt: daysAgo(300),
  };
  const customer = {
    _id: newId(),
    name: "علی محمدی",
    email: "ali.mohammadi@example.com",
    phoneNumber: "09121234567",
    biography: "",
    role: "USER",
    isActive: true,
    isVerifiedPhoneNumber: true,
    createdAt: daysAgo(90),
  };
  users.set(admin._id, admin);
  users.set(customer._id, customer);

  // A completed order for the demo customer so the admin tables are not empty.
  payments.push({
    _id: newId(),
    invoiceNumber: "INV-1402-0001",
    description: "پرداخت سفارش از طریق درگاه بانکی",
    amount: round(redmi.offPrice * 1 + airpods.offPrice * 1),
    status: "COMPLETED",
    createdAt: daysAgo(6, 3),
    user: customer._id,
    cart: {
      productDetail: [
        { _id: redmi._id, title: redmi.title, price: redmi.price, offPrice: redmi.offPrice, discount: redmi.discount, quantity: 1 },
        { _id: airpods._id, title: airpods.title, price: airpods.price, offPrice: airpods.offPrice, discount: airpods.discount, quantity: 1 },
      ],
      payDetail: {
        productIds: [redmi._id, airpods._id],
        totalGrossPrice: redmi.price + airpods.price,
        totalOffAmount: redmi.price - redmi.offPrice + (airpods.price - airpods.offPrice),
        totalPrice: redmi.offPrice + airpods.offPrice,
      },
    },
  });

  const coupon = (code, type, amount, usageLimit, usageCount, expireDate, productIds = []) => {
    const c = { _id: newId(), code, type, amount, usageCount, usageLimit, expireDate, productIds, createdAt: daysAgo(40) };
    coupons.set(c._id, c);
    return c;
  };
  coupon("NOWRUZ1402", "percent", 10, 100, 2, daysFromNow(120), [iphone._id, sony._id]);
  coupon("WELCOME", "fixedProduct", 500_000, 1000, 0, daysFromNow(60));
}

// ---------------------------------------------------------------------------
// Serializers
// ---------------------------------------------------------------------------
const populateCategory = (id) => {
  const c = categories.get(String(id));
  return c ? { ...c } : { _id: String(id), title: "—", englishTitle: "", description: "", type: "product" };
};

function serializeProduct(p, userId) {
  const likes = likedBy.get(p._id)?.size ?? p.likes ?? 0;
  return {
    ...p,
    category: populateCategory(p.category),
    likes: Math.max(likes, p.likes ?? 0),
    isLiked: userId ? (likedBy.get(p._id)?.has(userId) ?? false) : false,
  };
}

function cartItems(userId) {
  return carts.get(userId) ?? [];
}

function cartView(userId) {
  const items = cartItems(userId);
  const productDetail = items
    .map((i) => {
      const p = products.get(i.productId);
      return p ? { ...serializeProduct(p, userId), quantity: i.quantity } : null;
    })
    .filter(Boolean);

  let totalGrossPrice = 0;
  let totalOffAmount = 0;
  let totalPrice = 0;
  for (const item of productDetail) {
    const effective = item.offPrice || item.price;
    totalGrossPrice += item.price * item.quantity;
    totalPrice += effective * item.quantity;
    totalOffAmount += (item.price - effective) * item.quantity;
  }
  return {
    productDetail,
    payDetail: {
      productIds: productDetail.map((p) => p._id),
      totalGrossPrice,
      totalOffAmount,
      totalPrice,
    },
  };
}

function serializePayment(pay, { withUser = false } = {}) {
  const cart = pay.cart
    ? {
        productDetail: pay.cart.productDetail.map(({ _id, title, price, offPrice, discount, quantity }) => ({
          _id,
          title,
          price,
          offPrice,
          discount,
          quantity,
        })),
        payDetail: pay.cart.payDetail,
      }
    : { productDetail: [], payDetail: { productIds: [], totalGrossPrice: 0, totalOffAmount: 0, totalPrice: 0 } };
  const out = {
    _id: pay._id,
    invoiceNumber: pay.invoiceNumber,
    description: pay.description,
    amount: pay.amount,
    status: pay.status,
    createdAt: pay.createdAt,
    cart,
  };
  if (withUser) {
    const u = users.get(pay.user);
    out.user = u ? { _id: u._id, name: u.name, email: u.email, phoneNumber: u.phoneNumber } : null;
  }
  return out;
}

function purchasedProducts(userId) {
  const out = [];
  for (const pay of payments) {
    if (pay.user !== userId) continue;
    for (const item of pay.cart?.productDetail ?? []) out.push({ _id: item._id, title: item.title });
  }
  return out;
}

function serializeUser(u) {
  return {
    ...u,
    cart: { products: cartItems(u._id) },
    Products: purchasedProducts(u._id),
  };
}

function profilePayload(u) {
  return {
    user: serializeUser(u),
    cart: cartView(u._id),
    payments: payments.filter((p) => p.user === u._id).map((p) => serializePayment(p)),
  };
}

function serializeCoupon(c) {
  return {
    ...c,
    productIds: c.productIds.map((id) => {
      const p = products.get(id);
      return p ? { _id: p._id, title: p.title } : null;
    }).filter(Boolean),
  };
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------
function userFromCookie(ctx, name) {
  const t = ctx.cookies[name];
  if (!t) return null;
  const s = sessions.get(t);
  if (!s) return null;
  if (s.exp < Date.now()) {
    sessions.delete(t);
    return null;
  }
  return users.get(s.userId) ?? null;
}

// Any valid access/refresh cookie authenticates the request (keeps the demo from
// logging people out unexpectedly); /user/refresh-token re-issues both cookies.
function optionalUser(ctx) {
  return userFromCookie(ctx, "accessToken") || userFromCookie(ctx, "refreshToken");
}

function requireUser(ctx) {
  const u = optionalUser(ctx);
  if (!u) throw unauthorized();
  return u;
}

function issueSession(ctx, user) {
  const access = randomToken();
  const refresh = randomToken();
  const now = Date.now();
  sessions.set(access, { userId: user._id, kind: "access", exp: now + ACCESS_TTL * 1000 });
  sessions.set(refresh, { userId: user._id, kind: "refresh", exp: now + REFRESH_TTL * 1000 });
  ctx.setCookie("accessToken", access, { maxAge: ACCESS_TTL });
  ctx.setCookie("refreshToken", refresh, { maxAge: REFRESH_TTL });
}

function clearSession(ctx) {
  for (const name of ["accessToken", "refreshToken"]) {
    const t = ctx.cookies[name];
    if (t) sessions.delete(t);
    ctx.setCookie(name, "", { maxAge: 0 });
  }
}

// ---------------------------------------------------------------------------
// Routes  (ctx: { params, query, body, cookies, user, setCookie })
// ---------------------------------------------------------------------------
const routes = [];
function route(method, pattern, handler, { auth = false, admin = false } = {}) {
  const keys = [];
  const source = pattern.replace(/:[A-Za-z]+/g, (k) => {
    keys.push(k.slice(1));
    return "([^/]+)";
  });
  routes.push({ method, regex: new RegExp(`^${source}/?$`), keys, handler, auth, admin });
}

// ---- health / meta ----
route("GET", "/health", () => ({ status: "ok", uptime: process.uptime() }));

// ---- auth ----
route("POST", "/user/get-otp", ({ body }) => {
  const phoneNumber = String(body.phoneNumber ?? "").trim();
  if (!PHONE_RE.test(phoneNumber)) throw badRequest("شماره موبایل معتبر نیست (مثال: 09121234567)");
  const code = String(randomBytes(2).readUInt16BE(0) % 100000).padStart(5, "0");
  otps.set(phoneNumber, { code, exp: Date.now() + OTP_TTL });
  return {
    message: `کد تایید به شماره ${phoneNumber} ارسال شد. (کد دمو: ${code})`,
    code, // only because this is a mock – no real SMS is sent
    expiresIn: OTP_TTL / 1000,
  };
});

route("POST", "/user/check-otp", (ctx) => {
  const phoneNumber = String(ctx.body.phoneNumber ?? "").trim();
  const otp = String(ctx.body.otp ?? "").trim();
  const record = otps.get(phoneNumber);
  if (!record || record.exp < Date.now() || record.code !== otp) {
    throw badRequest("کد تایید نامعتبر یا منقضی شده است");
  }
  otps.delete(phoneNumber);

  let user = [...users.values()].find((u) => u.phoneNumber === phoneNumber);
  if (!user) {
    user = {
      _id: newId(),
      name: "",
      email: "",
      phoneNumber,
      biography: "",
      role: "USER",
      isActive: false,
      isVerifiedPhoneNumber: true,
      createdAt: new Date().toISOString(),
    };
    users.set(user._id, user);
  }
  issueSession(ctx, user);
  return { message: "ورود با موفقیت انجام شد", user: serializeUser(user) };
});

route("POST", "/user/complete-profile", (ctx) => {
  const u = requireUser(ctx);
  const name = String(ctx.body.name ?? "").trim();
  const email = String(ctx.body.email ?? "").trim();
  if (!name) throw badRequest("نام و نام خانوادگی الزامی است");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw badRequest("ایمیل معتبر نیست");
  Object.assign(u, { name, email, isActive: true, updatedAt: new Date().toISOString() });
  return { message: "اطلاعات کاربری با موفقیت تکمیل شد", user: serializeUser(u) };
});

route("GET", "/user/profile", (ctx) => profilePayload(requireUser(ctx)), { auth: true });

route("PATCH", "/user/update", (ctx) => {
  const u = requireUser(ctx);
  const allowed = ["name", "email", "phoneNumber", "biography"];
  for (const key of allowed) {
    if (ctx.body[key] !== undefined) u[key] = String(ctx.body[key]).trim();
  }
  if (ctx.body.phoneNumber && !PHONE_RE.test(u.phoneNumber)) throw badRequest("شماره موبایل معتبر نیست");
  u.updatedAt = new Date().toISOString();
  return { message: "اطلاعات کاربری با موفقیت ویرایش شد", user: serializeUser(u) };
});

route("POST", "/user/logout", (ctx) => {
  clearSession(ctx);
  return { message: "خروج با موفقیت انجام شد" };
});

route("GET", "/user/refresh-token", (ctx) => {
  const u = optionalUser(ctx);
  if (!u) throw unauthorized();
  issueSession(ctx, u);
  return { message: "توکن با موفقیت تازه‌سازی شد" };
});

// ---- admin: users ----
route(
  "GET",
  "/admin/user/list",
  () => ({ users: [...users.values()].map(serializeUser) }),
  { admin: true }
);

route(
  "GET",
  "/admin/user/:id",
  (ctx) => {
    const u = users.get(ctx.params.id);
    if (!u) throw notFound("کاربری یافت نشد");
    return {
      user: serializeUser(u),
      payments: payments.filter((p) => p.user === u._id).map((p) => serializePayment(p)),
    };
  },
  { admin: true }
);

// ---- products (public) ----
route("GET", "/product/list", (ctx) => {
  const q = ctx.query;
  let list = [...products.values()];

  const categoryFilter = String(q.get("category") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (categoryFilter.length) {
    const ids = new Set(
      [...categories.values()].filter((c) => categoryFilter.includes(c.englishTitle) || categoryFilter.includes(c._id)).map((c) => c._id)
    );
    list = list.filter((p) => ids.has(p.category));
  }

  const search = String(q.get("search") ?? "").trim().toLowerCase();
  if (search) {
    list = list.filter(
      (p) => p.title.toLowerCase().includes(search) || p.brand.toLowerCase().includes(search) || p.tags.some((t) => t.toLowerCase().includes(search))
    );
  }

  const minPrice = q.get("minPrice");
  const maxPrice = q.get("maxPrice");
  if (minPrice) list = list.filter((p) => p.offPrice >= toNumber(minPrice));
  if (maxPrice) list = list.filter((p) => p.offPrice <= toNumber(maxPrice));

  switch (q.get("sort")) {
    case "earliest":
      list.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      break;
    case "popular":
      list.sort((a, b) => (likedBy.get(b._id)?.size ?? b.likes ?? 0) - (likedBy.get(a._id)?.size ?? a.likes ?? 0));
      break;
    case "cheapest":
      list.sort((a, b) => a.offPrice - b.offPrice);
      break;
    case "latest":
    default:
      list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  const total = list.length;
  const limit = q.get("limit") ? Math.max(1, toNumber(q.get("limit"), 10)) : null;
  const offset = q.get("offset") ? Math.max(0, toNumber(q.get("offset"))) : 0;
  if (limit) list = list.slice(offset, offset + limit);

  const userId = ctx.user?._id ?? null;
  return { products: list.map((p) => serializeProduct(p, userId)), total };
});

route("GET", "/product/slug/:slug", (ctx) => {
  const p = [...products.values()].find((x) => x.slug === ctx.params.slug);
  if (!p) throw notFound("محصولی با این مشخصات یافت نشد");
  return { product: serializeProduct(p, ctx.user?._id ?? null) };
});

route("GET", "/product/:id", (ctx) => {
  const p = products.get(ctx.params.id);
  if (!p) throw notFound("محصولی یافت نشد");
  return { product: serializeProduct(p, ctx.user?._id ?? null) };
});

route(
  "POST",
  "/product/like/:id",
  (ctx) => {
    const p = products.get(ctx.params.id);
    if (!p) throw notFound("محصولی یافت نشد");
    const set = likedBy.get(p._id) ?? new Set();
    if (set.has(ctx.user._id)) {
      set.delete(ctx.user._id);
      likedBy.set(p._id, set);
      return { message: "محصول از علاقه‌مندی‌های شما حذف شد", isLiked: false };
    }
    set.add(ctx.user._id);
    likedBy.set(p._id, set);
    return { message: "محصول به علاقه‌مندی‌های شما اضافه شد", isLiked: true };
  },
  { auth: true }
);

// ---- admin: products ----
function productInput(body, existing = {}) {
  const title = String(body.title ?? existing.title ?? "").trim();
  const categoryId = String(body.category?._id ?? body.category ?? existing.category ?? "");
  const category = categories.get(categoryId);
  if (!title) throw badRequest("عنوان محصول الزامی است");
  if (!category) throw badRequest("دسته‌بندی معتبر را انتخاب کنید");

  const price = toNumber(body.price ?? existing.price, NaN);
  if (!Number.isFinite(price) || price <= 0) throw badRequest("قیمت محصول معتبر نیست");

  const discount = Math.min(100, Math.max(0, toNumber(body.discount ?? existing.discount ?? 0)));
  const countInStock = Math.max(0, toNumber(body.countInStock ?? existing.countInStock ?? 0));
  const offPriceInput = toNumber(body.offPrice, NaN);
  const offPrice = discount === 0 ? price : Number.isFinite(offPriceInput) && offPriceInput > 0 && body.offPrice !== "" ? offPriceInput : round(price - (price * discount) / 100);

  const tags = Array.isArray(body.tags) ? body.tags.map((t) => String(t).trim()).filter(Boolean) : existing.tags ?? [];
  const slug = slugify(body.slug ?? existing.slug) || slugify(title) || `product-${newId()}`;

  return {
    title,
    description: String(body.description ?? existing.description ?? ""),
    slug,
    brand: String(body.brand ?? existing.brand ?? ""),
    price,
    discount,
    offPrice,
    countInStock,
    imageLink: String(body.imageLink ?? existing.imageLink ?? ""),
    tags,
    category: category._id,
  };
}

route(
  "POST",
  "/admin/product/add",
  (ctx) => {
    const input = productInput(ctx.body);
    if ([...products.values()].some((p) => p.slug === input.slug)) input.slug = `${input.slug}-${newId().slice(-4)}`;
    const product = { _id: newId(), ...input, likes: 0, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    products.set(product._id, product);
    likedBy.set(product._id, new Set());
    return { message: "محصول با موفقیت اضافه شد", product: serializeProduct(product, ctx.user._id) };
  },
  { admin: true }
);

route(
  "PATCH",
  "/admin/product/update/:id",
  (ctx) => {
    const p = products.get(ctx.params.id);
    if (!p) throw notFound("محصولی یافت نشد");
    Object.assign(p, productInput(ctx.body, p), { updatedAt: new Date().toISOString() });
    return { message: "محصول با موفقیت ویرایش شد", product: serializeProduct(p, ctx.user._id) };
  },
  { admin: true }
);

route(
  "DELETE",
  "/admin/product/remove/:id",
  (ctx) => {
    const id = ctx.params.id;
    if (!products.has(id)) throw notFound("محصولی یافت نشد");
    products.delete(id);
    likedBy.delete(id);
    for (const items of carts.values()) {
      const i = items.findIndex((it) => it.productId === id);
      if (i >= 0) items.splice(i, 1);
    }
    return { message: "محصول با موفقیت حذف شد" };
  },
  { admin: true }
);

// ---- categories (public) ----
route("GET", "/category/list", (ctx) => {
  const type = ctx.query.get("type");
  let list = [...categories.values()];
  if (type) list = list.filter((c) => c.type === type);
  list.sort((a, b) => a.title.localeCompare(b.title, "fa"));
  return { categories: list };
});

route("GET", "/category/:id", (ctx) => {
  const c = categories.get(ctx.params.id);
  if (!c) throw notFound("دسته‌بندی یافت نشد");
  return { category: c };
});

// ---- admin: categories ----
function categoryInput(body, existing = {}) {
  const title = String(body.title ?? existing.title ?? "").trim();
  const englishTitle = String(body.englishTitle ?? existing.englishTitle ?? "").trim();
  if (!title) throw badRequest("عنوان دسته‌بندی الزامی است");
  if (!englishTitle) throw badRequest("عنوان انگلیسی دسته‌بندی الزامی است");
  const type = String(body.type ?? existing.type ?? "product");
  return { title, englishTitle, type, description: String(body.description ?? existing.description ?? "") };
}

route(
  "POST",
  "/admin/category/add",
  (ctx) => {
    const input = categoryInput(ctx.body);
    if ([...categories.values()].some((c) => c.englishTitle === input.englishTitle)) throw badRequest("این عنوان انگلیسی قبلاً ثبت شده است");
    const c = { _id: newId(), ...input, createdAt: new Date().toISOString() };
    categories.set(c._id, c);
    return { message: "دسته‌بندی با موفقیت اضافه شد", category: c };
  },
  { admin: true }
);

route(
  "PATCH",
  "/admin/category/update/:id",
  (ctx) => {
    const c = categories.get(ctx.params.id);
    if (!c) throw notFound("دسته‌بندی یافت نشد");
    Object.assign(c, categoryInput(ctx.body, c));
    return { message: "دسته‌بندی با موفقیت ویرایش شد", category: c };
  },
  { admin: true }
);

route(
  "DELETE",
  "/admin/category/remove/:id",
  (ctx) => {
    const id = ctx.params.id;
    if (!categories.has(id)) throw notFound("دسته‌بندی یافت نشد");
    if ([...products.values()].some((p) => p.category === id)) throw badRequest("این دسته‌بندی به محصولات اختصاص دارد و قابل حذف نیست");
    categories.delete(id);
    return { message: "دسته‌بندی با موفقیت حذف شد" };
  },
  { admin: true }
);

// ---- cart ----
route(
  "POST",
  "/cart/add",
  (ctx) => {
    const u = requireUser(ctx);
    const id = String(ctx.body.productId ?? "");
    const p = products.get(id);
    if (!p) throw notFound("محصولی یافت نشد");
    const items = cartItems(u._id);
    const item = items.find((i) => i.productId === id);
    const quantity = (item?.quantity ?? 0) + 1;
    if (quantity > p.countInStock) throw badRequest("موجودی محصول کافی نیست");
    if (item) item.quantity = quantity;
    else items.push({ productId: id, quantity: 1 });
    carts.set(u._id, items);
    return { message: "محصول به سبد خرید اضافه شد", cart: cartView(u._id) };
  },
  { auth: true }
);

route(
  "POST",
  "/cart/remove",
  (ctx) => {
    const u = requireUser(ctx);
    const id = String(ctx.body.productId ?? "");
    const items = cartItems(u._id);
    const idx = items.findIndex((i) => i.productId === id);
    if (idx < 0) throw notFound("این محصول در سبد خرید شما وجود ندارد");
    if (items[idx].quantity > 1) items[idx].quantity -= 1;
    else items.splice(idx, 1);
    carts.set(u._id, items);
    return { message: "محصول از سبد خرید حذف شد", cart: cartView(u._id) };
  },
  { auth: true }
);

// ---- payments ----
route(
  "POST",
  "/payment/create",
  (ctx) => {
    const u = requireUser(ctx);
    const view = cartView(u._id);
    if (!view.productDetail.length) throw badRequest("سبد خرید شما خالی است");
    for (const item of view.productDetail) {
      if (item.quantity > item.countInStock) throw badRequest(`موجودی محصول «${item.title}» کافی نیست`);
    }
    const payment = {
      _id: newId(),
      invoiceNumber: `INV-${new Date().getFullYear()}-${String(payments.length + 1).padStart(4, "0")}`,
      description: "پرداخت سفارش از طریق درگاه بانکی (دمو)",
      amount: view.payDetail.totalPrice,
      status: "COMPLETED",
      createdAt: new Date().toISOString(),
      user: u._id,
      cart: {
        productDetail: view.productDetail.map(({ _id, title, price, offPrice, discount, quantity }) => ({ _id, title, price, offPrice, discount, quantity })),
        payDetail: view.payDetail,
      },
    };
    payments.push(payment);
    for (const item of view.productDetail) {
      const p = products.get(item._id);
      if (p) p.countInStock = Math.max(0, p.countInStock - item.quantity);
    }
    carts.set(u._id, []);
    return { message: "پرداخت با موفقیت انجام شد", payment: serializePayment(payment) };
  },
  { auth: true }
);

route(
  "GET",
  "/admin/payment/list",
  () => ({
    payments: [...payments]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((p) => serializePayment(p, { withUser: true })),
  }),
  { admin: true }
);

route(
  "GET",
  "/admin/payment/:id",
  (ctx) => {
    const p = payments.find((x) => x._id === ctx.params.id);
    if (!p) throw notFound("سفارشی یافت نشد");
    return { payment: serializePayment(p, { withUser: true }) };
  },
  { admin: true }
);

// ---- admin: coupons ----
function couponInput(body, existing = {}) {
  const code = String(body.code ?? existing.code ?? "").trim().toUpperCase();
  const amount = toNumber(body.amount ?? existing.amount, NaN);
  if (!code) throw badRequest("کد تخفیف الزامی است");
  if (!Number.isFinite(amount) || amount <= 0) throw badRequest("مقدار تخفیف معتبر نیست");
  const type = String(body.type ?? existing.type ?? "percent");
  if (!["percent", "fixedProduct"].includes(type)) throw badRequest("نوع کد تخفیف معتبر نیست");
  if (type === "percent" && amount > 100) throw badRequest("درصد تخفیف نمی‌تواند بیشتر از ۱۰۰ باشد");
  const expireDate = body.expireDate ?? existing.expireDate ?? daysFromNow(30);
  if (Number.isNaN(Date.parse(expireDate))) throw badRequest("تاریخ انقضا معتبر نیست");
  const productIds = Array.isArray(body.productIds)
    ? body.productIds.map(String).filter((id) => products.has(id))
    : existing.productIds ?? [];
  return {
    code,
    amount,
    type,
    usageLimit: Math.max(1, toNumber(body.usageLimit ?? existing.usageLimit ?? 100, 100)),
    usageCount: existing.usageCount ?? 0,
    expireDate: new Date(expireDate).toISOString(),
    productIds,
  };
}

route(
  "GET",
  "/admin/coupon/list",
  () => ({ coupons: [...coupons.values()].map(serializeCoupon) }),
  { admin: true }
);

route(
  "POST",
  "/admin/coupon/add",
  (ctx) => {
    const input = couponInput(ctx.body);
    if ([...coupons.values()].some((c) => c.code === input.code)) throw badRequest("این کد تخفیف قبلاً ثبت شده است");
    const c = { _id: newId(), ...input, createdAt: new Date().toISOString() };
    coupons.set(c._id, c);
    return { message: "کد تخفیف با موفقیت اضافه شد", coupon: serializeCoupon(c) };
  },
  { admin: true }
);

route(
  "GET",
  "/admin/coupon/:id",
  (ctx) => {
    const c = coupons.get(ctx.params.id);
    if (!c) throw notFound("کد تخفیف یافت نشد");
    return { coupon: serializeCoupon(c) };
  },
  { admin: true }
);

route(
  "PATCH",
  "/admin/coupon/update/:id",
  (ctx) => {
    const c = coupons.get(ctx.params.id);
    if (!c) throw notFound("کد تخفیف یافت نشد");
    Object.assign(c, couponInput(ctx.body, c));
    return { message: "کد تخفیف با موفقیت ویرایش شد", coupon: serializeCoupon(c) };
  },
  { admin: true }
);

route(
  "DELETE",
  "/admin/coupon/remove/:id",
  (ctx) => {
    const id = ctx.params.id;
    if (!coupons.has(id)) throw notFound("کد تخفیف یافت نشد");
    coupons.delete(id);
    return { message: "کد تخفیف با موفقیت حذف شد" };
  },
  { admin: true }
);

// ---------------------------------------------------------------------------
// Product illustrations (SVG) – so the storefront has images without external hosts
// ---------------------------------------------------------------------------
const ICONS = {
  laptop: '<rect x="-80" y="-62" width="160" height="104" rx="10"/><path d="M-100 42 h200 l18 22 h-236 z"/>',
  mobile: '<rect x="-46" y="-82" width="92" height="164" rx="18"/><path d="M-14 62 h28"/>',
  headphone:
    '<path d="M-72 22 v-34 a72 72 0 0 1 144 0 v34"/><rect x="-88" y="8" width="32" height="64" rx="12"/><rect x="56" y="8" width="32" height="64" rx="12"/>',
  smartwatch:
    '<rect x="-46" y="-52" width="92" height="104" rx="24"/><path d="M-30 -52 v-42 h60 v42"/><path d="M-30 52 v42 h60 v-42"/>',
  generic: '<path d="M0 -62 L62 -31 V31 L0 62 L-62 31 V-31 Z"/><path d="M-62 -31 L0 0 L62 -31 M0 0 V62"/>',
};

function productSvg(product) {
  const category = product ? populateCategory(product.category).englishTitle : "";
  const icon = ICONS[category] || ICONS.generic;
  const brand = String(product?.brand || "shop").replace(/[<>&"]/g, "");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300" role="img" aria-label="${brand}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#e9edff"/><stop offset="1" stop-color="#c9d3ff"/>
    </linearGradient>
  </defs>
  <rect width="400" height="300" fill="url(#bg)"/>
  <g fill="none" stroke="#2a2d53" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" transform="translate(200 128)">${icon}</g>
  <text x="200" y="262" text-anchor="middle" font-family="system-ui, -apple-system, Segoe UI, Roboto, sans-serif" font-size="24" font-weight="700" fill="#2a2d53">${brand}</text>
</svg>`;
}

function sendSvg(req, res, svg) {
  res.writeHead(200, {
    "Content-Type": "image/svg+xml; charset=utf-8",
    "Content-Length": Buffer.byteLength(svg),
    "Cache-Control": "public, max-age=3600",
    ...corsHeaders(req),
  });
  res.end(svg);
}

// ---------------------------------------------------------------------------
// HTTP server
// ---------------------------------------------------------------------------
const server = http.createServer(async (req, res) => {
  const started = Date.now();
  try {
    const url = new URL(req.url ?? "/", `http://${req.headers.host || "localhost"}`);

    if (req.method === "OPTIONS") {
      res.writeHead(204, corsHeaders(req));
      res.end();
      return;
    }

    // A tiny index so hitting the API root in a browser shows something useful.
    if (url.pathname === "/" || url.pathname === "/health") {
      sendJson(req, res, 200, {
        name: "shop-front mock api",
        status: "ok",
        prefix: PREFIX,
        endpoints: routes.map((r) => `${r.method} ${PREFIX}${r.regex.source.replace(/\(\[\^\/\]\+\)/g, ":id").replace(/^\^|\$\?$/g, "")}`),
      });
      return;
    }

    if (!url.pathname.startsWith(`${PREFIX}/`)) throw notFound("مسیر API یافت نشد");
    const path = url.pathname.slice(PREFIX.length);

    // Product illustrations: /api/img/<slug>.svg (also used by the seeded products' imageLink).
    if (req.method === "GET" && path.startsWith("/img/")) {
      const slug = decodeURIComponent(path.slice(5)).replace(/\.svg$/i, "");
      const product = [...products.values()].find((p) => p.slug === slug);
      sendSvg(req, res, productSvg(product));
      return;
    }

    const match = routes.find((r) => r.method === req.method && r.regex.test(path));
    if (!match) {
      const pathExists = routes.some((r) => r.regex.test(path));
      throw pathExists ? new HttpError(405, "Method Not Allowed") : notFound("مسیر API یافت نشد");
    }

    const m = match.regex.exec(path);
    const params = {};
    match.keys.forEach((k, i) => (params[k] = decodeURIComponent(m[i + 1])));

    const body = req.method === "GET" || req.method === "DELETE" || req.method === "HEAD" ? {} : await readJson(req);
    const cookies = parseCookies(req.headers.cookie);
    const setCookies = [];
    const ctx = {
      req,
      res,
      params,
      query: url.searchParams,
      body,
      cookies,
      user: null,
      setCookie: (name, value, opts) => setCookies.push(serializeCookie(name, value, opts)),
    };

    ctx.user = optionalUser(ctx);
    if (match.auth || match.admin) {
      if (!ctx.user) throw unauthorized();
      if (match.admin && ctx.user.role !== "ADMIN") throw forbidden();
    }

    const data = await match.handler(ctx);
    const headers = {};
    if (setCookies.length) headers["Set-Cookie"] = setCookies;
    sendJson(req, res, 200, { data: data ?? {} }, headers);
    console.log(`${req.method} ${url.pathname} → 200 (${Date.now() - started}ms)`);
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 500;
    if (status === 500) console.error(err);
    if (!res.headersSent) {
      sendJson(req, res, status, { message: status === 500 ? "خطای داخلی سرور" : err.message });
    } else {
      res.end();
    }
    console.log(`${req.method} ${req.url} → ${status} ${status === 500 ? err.message : ""}`);
  }
});

seed();
server.listen(PORT, HOST, () => {
  console.log(`Mock API listening on http://${HOST}:${PORT}${PREFIX}`);
  console.log(`Admin login: 09120000000 (OTP code is returned in the get-otp response)`);
});

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    console.log(`\n${sig} received – shutting down`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 2000).unref();
  });
}
