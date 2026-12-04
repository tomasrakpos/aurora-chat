/* ============================================================
   آرورا — لایه‌ی دسترسی به داده (Repository)
   - منبع پیش‌فرض: seed.js
   - تغییرات پنل مدیریت: بازنویسی‌ها در localStorage (aurora:db)
   - داده‌های کاربر (سفارش/نظر/ثبت‌نام): همان‌جا ذخیره می‌شوند
   - همه‌ی متدها async هستند تا اتصال به backend واقعی
     (supabase-adapter.js) بدون تغییر در UI ممکن باشد.
   ============================================================ */
import {
  CATEGORIES, BRANDS, PRODUCTS, SLIDES, BANNERS, COUPONS,
  USERS, ORDERS, REVIEWS, ARTICLES, FAQS, SITE,
} from "./seed.js";
import { discountPercent, toFa } from "../core/utils.js";
import { validateCoupon } from "../core/cart-math.js";

const DB_KEY = "aurora:db";

/* ---------- خواندن/نوشتن لایه‌ی بازنویسی ---------- */
function readDb() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return {
    productOverrides: {},   // id -> partial
    removedProducts: [],
    customProducts: [],
    categoryOverrides: {},
    bannerOverrides: {},
    slideOverrides: {},
    articleOverrides: {},
    removedArticles: [],
    customArticles: [],
    couponOverrides: {},
    removedCoupons: [],
    customCoupons: [],
    users: {},              // email(lower) -> user (ثبت‌نامی‌ها + وضعیت‌ها)
    orders: [],             // سفارش‌های ساخته‌شده
    reviews: [],            // نظرات کاربران
    siteOverride: {},       // تنظیمات عمومی (نوار اعلان و ...)
  };
}

function writeDb(db) {
  try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch { /* ignore */ }
}

function mutate(fn) {
  const db = readDb();
  fn(db);
  writeDb(db);
  return db;
}

const delay = (ms = 60) => new Promise((r) => setTimeout(r, ms));

/* ---------- ترکیب داده ---------- */
function allProducts() {
  const db = readDb();
  const base = PRODUCTS.map((p) => ({ ...p, ...(db.productOverrides[p.id] || {}) }))
    .filter((p) => !db.removedProducts.includes(p.id));
  const custom = db.customProducts.map((p) => ({ ...p, ...(db.productOverrides[p.id] || {}) }));
  return [...custom, ...base].map(decorate);
}

function decorate(p) {
  const brand = BRANDS.find((b) => b.id === p.brand);
  return {
    ...p,
    brandName: brand ? brand.name : p.brand,
    off: p.oldPrice ? discountPercent(p.oldPrice, p.price) : 0,
    inStock: (p.stock ?? 0) > 0,
    img: p.images?.[0] || "",
    imgAlt: p.images?.[1] || p.images?.[0] || "",
  };
}

function allCategories() {
  const db = readDb();
  return CATEGORIES.map((c) => ({ ...c, ...(db.categoryOverrides[c.slug] || {}) }));
}

function allBrands() {
  const db = readDb();
  const products = allProducts();
  return BRANDS.map((b) => ({
    ...b,
    count: products.filter((p) => p.brand === b.id).length,
  }));
}

function allCoupons() {
  const db = readDb();
  const base = COUPONS.map((c) => ({ ...c, ...(db.couponOverrides[c.code] || {}) }))
    .filter((c) => !db.removedCoupons.includes(c.code));
  return [...(db.customCoupons || []), ...base];
}

function allArticles() {
  const db = readDb();
  const base = ARTICLES.map((a) => ({ ...a, ...(db.articleOverrides[a.slug] || {}) }))
    .filter((a) => !db.removedArticles.includes(a.slug));
  return [...(db.customArticles || []), ...base];
}

function allUsers() {
  const db = readDb();
  const seeded = USERS.map((u) => ({ ...u, ...(db.users[u.email.toLowerCase()] || {}) }));
  const extra = Object.values(db.users).filter((u) => !seeded.some((s) => s.email.toLowerCase() === u.email.toLowerCase()));
  return [...extra, ...seeded];
}

function allOrders() {
  const db = readDb();
  return [...db.orders, ...ORDERS];
}

function allReviews() {
  const db = readDb();
  return [...db.reviews, ...REVIEWS];
}

/* ---------- موتور جستجو ---------- */
function searchScore(p, q) {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const haystacks = [
    [p.title, 3], [p.brandName, 2], [p.desc || "", 1],
    [p.attrs?.material || "", 1], [p.attrs?.pattern || "", 1],
    [categoryName(p.cat), 1],
  ];
  let score = 0;
  for (const t of terms) {
    let hit = false;
    for (const [text, weight] of haystacks) {
      if (String(text || "").toLowerCase().includes(t)) { score += weight; hit = true; }
    }
    if (!hit) return 0; // همه‌ی واژه‌ها باید جایی پیدا شوند
  }
  return score;
}

function categoryName(slug) {
  return allCategories().find((c) => c.slug === slug)?.name || slug;
}

/* ============================================================
   API عمومی
   ============================================================ */
export const Repo = {
  /* ---------- محصولات ---------- */
  async products() {
    await delay();
    return allProducts();
  },

  async productById(id) {
    await delay(30);
    return allProducts().find((p) => p.id === id) || null;
  },

  /**
   * فیلتر + مرتب‌سازی + صفحه‌بندی
   */
  async list(query = {}) {
    await delay();
    const {
      q = "", cat = "", sub = "", brand = [],
      sizes = [], colors = [], materials = [], patterns = [], seasons = [],
      min = null, max = null, inStock = false, dealOnly = false,
      sort = "recommended", page = 1, perPage = 24,
    } = query;

    let items = allProducts();

    if (q) {
      items = items
        .map((p) => ({ p, score: searchScore(p, q) }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .map((x) => x.p);
    }
    if (cat) items = items.filter((p) => p.cat === cat);
    if (sub?.length) items = items.filter((p) => (Array.isArray(sub) ? sub : [sub]).includes(p.sub));
    if (brand.length) items = items.filter((p) => brand.includes(p.brand));
    if (sizes.length) items = items.filter((p) => (p.attrs?.size || []).some((s) => sizes.includes(s)));
    if (colors.length) items = items.filter((p) => (p.attrs?.color || []).some((c) => colors.includes(c.name)));
    if (materials.length) items = items.filter((p) => materials.includes(p.attrs?.material));
    if (patterns.length) items = items.filter((p) => patterns.includes(p.attrs?.pattern));
    if (seasons.length) items = items.filter((p) => seasons.includes(p.attrs?.season));
    if (min !== null && min !== "") items = items.filter((p) => p.price >= Number(min));
    if (max !== null && max !== "") items = items.filter((p) => p.price <= Number(max));
    if (inStock) items = items.filter((p) => p.inStock);
    if (dealOnly) items = items.filter((p) => p.deal || p.off > 0);

    /* مرتب‌سازی */
    const sorters = {
      recommended: (a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || b.sold - a.sold,
      newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
      cheapest: (a, b) => a.price - b.price,
      expensive: (a, b) => b.price - a.price,
      discount: (a, b) => b.off - a.off,
      bestseller: (a, b) => b.sold - a.sold,
    };
    items = [...items].sort(sorters[sort] || sorters.recommended);

    const total = items.length;
    const pages = Math.max(1, Math.ceil(total / perPage));
    const safePage = Math.min(Math.max(1, Number(page) || 1), pages);
    const paged = items.slice((safePage - 1) * perPage, safePage * perPage);

    return { items: paged, total, page: safePage, pages, all: items };
  },

  async related(productId, limit = 10) {
    await delay(30);
    const p = await this.productById(productId);
    if (!p) return [];
    const same = allProducts().filter((x) => x.id !== p.id && x.cat === p.cat);
    const rest = allProducts().filter((x) => x.id !== p.id && x.cat !== p.cat && (x.featured || x.off > 0));
    return [...same, ...rest].slice(0, limit);
  },

  async featured(flag, limit = 12) {
    await delay(30);
    const items = allProducts();
    const pool = flag === "deal"
      ? items.filter((p) => p.deal || p.off >= 25)
      : flag === "new"
        ? items.filter((p) => p.isNew)
        : flag === "best"
          ? [...items].sort((a, b) => b.sold - a.sold)
          : items.filter((p) => p.featured);
    return pool.slice(0, limit);
  },

  async searchSuggest(q, limit = 7) {
    if (!q || q.trim().length < 2) return { products: [], categories: [], brands: [] };
    const res = await this.list({ q, perPage: limit });
    const terms = q.toLowerCase();
    return {
      products: res.items.slice(0, 5),
      categories: allCategories().filter((c) => c.name.includes(q) || c.slug.includes(terms)).slice(0, 3),
      brands: allBrands().filter((b) => b.name.includes(q)).slice(0, 3),
    };
  },

  /* ---------- فکت‌های فیلتر (برای ساخت پنل فیلتر) ---------- */
  async facets(cat = "") {
    await delay(20);
    let items = allProducts();
    if (cat) items = items.filter((p) => p.cat === cat);
    const count = (fn) => {
      const m = new Map();
      items.forEach((p) => fn(p).forEach?.((v) => m.set(v, (m.get(v) || 0) + 1)));
      return [...m.entries()].sort((a, b) => b[1] - a[1]);
    };
    const colors = new Map();
    items.forEach((p) => (p.attrs?.color || []).forEach((c) => colors.set(c.name, { hex: c.hex, n: (colors.get(c.name)?.n || 0) + 1 })));
    return {
      subs: count((p) => {
        const c = allCategories().find((x) => x.slug === p.cat);
        const s = c?.subs.find((x) => x.slug === p.sub);
        return s ? [s.name] : [];
      }),
      subSlugs: items.reduce((m, p) => { m[p.sub] = (m[p.sub] || 0) + 1; return m; }, {}),
      sizes: count((p) => p.attrs?.size || []),
      materials: count((p) => (p.attrs?.material ? [p.attrs.material] : [])),
      patterns: count((p) => (p.attrs?.pattern ? [p.attrs.pattern] : [])),
      seasons: count((p) => (p.attrs?.season ? [p.attrs.season] : [])),
      colors: [...colors.entries()].map(([name, v]) => ({ name, ...v })),
      brands: count((p) => [p.brand]).map(([id, n]) => [id, allBrands().find((b) => b.id === id)?.name || id, n]),
      subNames: Object.fromEntries(allCategories().flatMap((c) => (c.subs || []).map((s) => [s.slug, s.name]))),
      priceRange: items.length
        ? [Math.min(...items.map((p) => p.price)), Math.max(...items.map((p) => p.price))]
        : [0, 0],
    };
  },

  /* ---------- دسته‌بندی و برند ---------- */
  async categories() {
    await delay(20);
    const products = allProducts();
    return allCategories().map((c) => ({ ...c, count: products.filter((p) => p.cat === c.slug).length }));
  },

  async categoryBySlug(slug) {
    await delay(20);
    return allCategories().find((c) => c.slug === slug) || null;
  },

  async brands() {
    await delay(20);
    return allBrands();
  },

  async brandById(id) {
    await delay(20);
    return allBrands().find((b) => b.id === id) || null;
  },

  /* ---------- بنر/اسلاید/مقاله ---------- */
  async banners(placement) {
    await delay(20);
    const db = readDb();
    const all = BANNERS.map((b) => ({ ...b, ...(db.bannerOverrides[b.id] || {}) }));
    return placement ? all.filter((b) => b.placement === placement) : all;
  },

  async slides() {
    await delay(20);
    const db = readDb();
    return SLIDES.map((s) => ({ ...s, ...(db.slideOverrides[s.id] || {}) }));
  },

  async articles() {
    await delay(20);
    return allArticles().sort((a, b) => new Date(b.date) - new Date(a.date));
  },

  async articleBySlug(slug) {
    await delay(20);
    return allArticles().find((a) => a.slug === slug) || null;
  },

  /* ---------- کدهای تخفیف ---------- */
  async coupons() {
    await delay(20);
    return allCoupons();
  },

  async validateCoupon(code, items) {
    return validateCoupon(await this.coupons(), code, items);
  },

  /* ---------- نظرات ---------- */
  async reviews(productId) {
    await delay(30);
    return allReviews().filter((r) => r.productId === productId)
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  },

  async reviewStats(productId) {
    const list = await this.reviews(productId);
    const p = await this.productById(productId);
    const base = p?.rating || 0;
    if (!list.length) return { avg: base ? Number(base.toFixed(1)) : 0, count: 0, dist: [0, 0, 0, 0, 0] };
    const dist = [0, 0, 0, 0, 0];
    list.forEach((r) => { dist[r.rating - 1]++; });
    const avg = list.reduce((s, r) => s + r.rating, 0) / list.length;
    return { avg: Number(avg.toFixed(1)), count: list.length, dist };
  },

  async addReview(review) {
    mutate((db) => db.reviews.push({ ...review, id: `rv${Date.now()}`, date: new Date().toISOString().slice(0, 10) }));
    return this.reviews(review.productId);
  },

  async reviewsByUser(userId, name) {
    await delay(40);
    const db = readDb();
    const list = [...db.reviews, ...REVIEWS].filter(
      (r) => (userId && r.userId === userId) || (name && r.name === name)
    );
    const products = await this.products();
    return list
      .map((r) => ({ ...r, product: products.find((p) => p.id === r.productId) }))
      .filter((r) => r.product)
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  },

  /* ---------- کاربران و احراز هویت ---------- */
  async findUser(email, password) {
    await delay(200);
    const u = allUsers().find((x) => x.email.toLowerCase() === String(email).toLowerCase());
    if (!u) return { ok: false, reason: "کاربری با این ایمیل یافت نشد." };
    if (u.password !== password) return { ok: false, reason: "رمز عبور اشتباه است." };
    if (u.status === "blocked") return { ok: false, reason: "این حساب غیرفعال شده است. با پشتیبانی تماس بگیرید." };
    const { password: _pw, ...safe } = u;
    return { ok: true, user: safe };
  },

  async registerUser({ name, email, phone, password }) {
    await delay(300);
    const exists = allUsers().some((u) => u.email.toLowerCase() === String(email).toLowerCase());
    if (exists) return { ok: false, reason: "این ایمیل قبلاً ثبت شده است." };
    const user = {
      id: `u${Date.now()}`, name, email, password, role: "user", phone,
      wallet: 0, clubPoints: 0, status: "active", joinedAt: new Date().toISOString().slice(0, 10),
      addresses: [],
    };
    mutate((db) => { db.users[email.toLowerCase()] = user; });
    const { password: _pw, ...safe } = user;
    return { ok: true, user: safe };
  },

  async updateUser(email, patch) {
    await delay(120);
    const db = readDb();
    const key = String(email).toLowerCase();
    db.users[key] = { ...(db.users[key] || {}), ...patch, email: key };
    writeDb(db);
    return { ok: true };
  },

  async users() {
    await delay(30);
    const orders = allOrders();
    return allUsers().map((u) => ({
      ...u,
      ordersCount: orders.filter((o) => o.userId === u.id).length,
    }));
  },

  /* ---------- سفارش‌ها ---------- */
  async createOrder(order) {
    await delay(250);
    const full = {
      id: `ord-${Date.now()}`,
      trace: order.trace,
      createdAt: new Date().toISOString(),
      status: order.payMethod === "wallet" ? "paid" : "pending",
      timeline: [{ status: "placed", at: new Date().toISOString(), desc: "سفارش ثبت شد" }],
      ...order,
    };
    mutate((db) => db.orders.unshift(full));
    return full;
  },

  async ordersByUser(userId) {
    await delay(40);
    return allOrders().filter((o) => o.userId === userId);
  },

  async orderByTrace(trace, phone) {
    await delay(120);
    const o = allOrders().find(
      (x) => x.trace === String(trace).toUpperCase() && (!phone || x.receiver?.phone === phone)
    );
    return o || null;
  },

  async orders() {
    await delay(30);
    return allOrders();
  },

  async updateOrderStatus(id, status) {
    await delay(60);
    const db = readDb();
    const idx = db.orders.findIndex((o) => o.id === id);
    const label = { pending: "در انتظار پرداخت", paid: "پرداخت شده", packed: "بسته‌بندی شده", shipped: "ارسال شده", delivered: "تحویل داده شده", canceled: "لغو شده" };
    if (idx >= 0) {
      db.orders[idx].status = status;
      db.orders[idx].timeline = [...(db.orders[idx].timeline || []), { status, at: new Date().toISOString(), desc: label[status] || status }];
    } else {
      const seed = ORDERS.find((o) => o.id === id);
      if (seed) db.orders.unshift({ ...seed, status, timeline: [...seed.timeline, { status, at: new Date().toISOString(), desc: label[status] || status }] });
    }
    writeDb(db);
    return this.orders();
  },

  /* ---------- آمار داشبورد ---------- */
  async stats() {
    await delay(40);
    const products = allProducts();
    const orders = allOrders();
    const revenue = orders
      .filter((o) => o.payStatus === "paid")
      .reduce((s, o) => s + (o.total || 0), 0);
    return {
      products: products.length,
      outOfStock: products.filter((p) => !p.inStock).length,
      orders: orders.length,
      pendingOrders: orders.filter((o) => o.status === "pending").length,
      users: allUsers().length,
      revenue,
      reviews: allReviews().length,
    };
  },

  /* ---------- پنل مدیریت: نوشتن ---------- */
  async adminUpsertProduct(product, isNew) {
    mutate((db) => {
      if (isNew) db.customProducts = [{ ...product, createdAt: new Date().toISOString().slice(0, 10), stock: product.stock ?? 10, sold: 0 }, ...db.customProducts.filter((p) => p.id !== product.id)];
      else db.productOverrides[product.id] = { ...(db.productOverrides[product.id] || {}), ...product };
    });
    return this.productById(product.id);
  },

  async adminDeleteProduct(id) {
    mutate((db) => {
      db.customProducts = db.customProducts.filter((p) => p.id !== id);
      if (!db.removedProducts.includes(id)) db.removedProducts.push(id);
    });
  },

  async adminUpdateBanner(id, patch) {
    mutate((db) => { db.bannerOverrides[id] = { ...(db.bannerOverrides[id] || {}), ...patch }; });
  },

  async adminUpdateSlide(id, patch) {
    mutate((db) => { db.slideOverrides[id] = { ...(db.slideOverrides[id] || {}), ...patch }; });
  },

  async adminUpsertArticle(article, isNew) {
    mutate((db) => {
      if (isNew) db.customArticles = [article, ...db.customArticles.filter((a) => a.slug !== article.slug)];
      else db.articleOverrides[article.slug] = { ...(db.articleOverrides[article.slug] || {}), ...article };
    });
    return article;
  },

  async adminDeleteArticle(slug) {
    mutate((db) => {
      db.customArticles = db.customArticles.filter((a) => a.slug !== slug);
      if (!db.removedArticles.includes(slug)) db.removedArticles.push(slug);
    });
  },

  async adminUpsertCoupon(coupon) {
    mutate((db) => {
      const known = COUPONS.some((c) => c.code === coupon.code);
      if (known) db.couponOverrides[coupon.code] = { ...(db.couponOverrides[coupon.code] || {}), ...coupon };
      else db.customCoupons = [coupon, ...db.customCoupons.filter((c) => c.code !== coupon.code)];
    });
  },

  async adminDeleteCoupon(code) {
    mutate((db) => {
      db.customCoupons = db.customCoupons.filter((c) => c.code !== code);
      if (!db.removedCoupons.includes(code)) db.removedCoupons.push(code);
    });
  },

  async adminSetUserStatus(email, status) {
    mutate((db) => {
      const key = email.toLowerCase();
      db.users[key] = { ...(db.users[key] || {}), email: key, status };
    });
  },

  async adminUpdateSite(patch) {
    mutate((db) => { db.siteOverride = { ...db.siteOverride, ...patch }; });
  },

  site() {
    return { ...SITE, ...readDb().siteOverride };
  },

  faqs() {
    return FAQS;
  },

  /* بازنشانی کامل داده‌های محلی (برای دکمه‌ی «بازنشانی دمو» در پنل) */
  resetLocalData() {
    [DB_KEY, "aurora:cart", "aurora:coupon", "aurora:wishlist", "aurora:compare", "aurora:notifications", "aurora:topbar"].forEach((k) => {
      try { localStorage.removeItem(k); } catch { /* ignore */ }
    });
  },
};

/* خروجی کمکی برای صفحات */
export function faDigits(n) {
  return toFa(n);
}