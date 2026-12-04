/* ============================================================
   آرورا — تست جریان‌های اصلی (بدون مرورگر، با jsdom)
   اجرا:  npm test
   پوشش: ریاضی سبد/کد تخفیف، فیلتر و جستجو، سبد خرید،
         checkout، احراز هویت، پنل مدیریت و state محلی
   ============================================================ */
import { JSDOM } from "jsdom";
import assert from "node:assert/strict";

/* ---------- DOM/globals قبل از import ماژول‌ها ---------- */
const dom = new JSDOM("<!DOCTYPE html><html><body><div class='toast-root'></div></body></html>", {
  url: "http://localhost:8080/",
  pretendToBeVisual: true,
});
const { window } = dom;
const g = globalThis;
g.window = window;
g.document = window.document;
g.localStorage = window.localStorage;
g.sessionStorage = window.sessionStorage;
g.CustomEvent = window.CustomEvent;
g.Event = window.Event;
g.requestAnimationFrame = (fn) => setTimeout(fn, 0);
g.cancelAnimationFrame = clearTimeout;
g.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
g.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
if (!window.matchMedia) window.matchMedia = g.matchMedia;

/* ---------- harness ---------- */
let passed = 0;
const failures = [];
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (e) {
    failures.push([name, e]);
    console.log(`  ✗ ${name}\n      ${String(e.message).split("\n")[0]}`);
  }
}
const section = (t) => console.log(`\n— ${t} —`);

/* ---------- importها ---------- */
const { cartTotals, couponDiscount, shippingCost, validateCoupon, FREE_SHIPPING_THRESHOLD } = await import("../js/core/cart-math.js");
const { discountPercent } = await import("../js/core/utils.js");
const { toFa, toEn, escapeHtml, fmtPrice, parseNum, makeTraceCode, slugify } = await import("../js/core/utils.js");
const { cart, wishlist, compare, session } = await import("../js/core/shop-state.js");
const { Repo } = await import("../js/data/repository.js");

/* ============================================================ */
section("ریاضی سبد و تخفیف");

await test("درصد تخفیف درست محاسبه می‌شود", () => {
  assert.equal(discountPercent(1000000, 800000), 20);
  assert.equal(discountPercent(500000, 500000), 0);
  assert.equal(discountPercent(0, 100), 0);
});

await test("آستانه ارسال رایگان", () => {
  assert.equal(FREE_SHIPPING_THRESHOLD, 2_000_000);
  assert.ok(shippingCost("ordinary", 2_500_000) <= shippingCost("ordinary", 1_000_000));
});

await test("کد درصدی با سقف تخفیف", () => {
  const coupon = { code: "X", type: "percent", value: 50, maxDiscount: 200000, active: true, minAmount: 0 };
  const d1 = couponDiscount(coupon, [{ price: 1000000, qty: 1 }]);
  assert.equal(d1, 200000, "باید به سقف بخورد");
  const d2 = couponDiscount(coupon, [{ price: 300000, qty: 1 }]);
  assert.equal(d2, 150000);
});

await test("کد مبلغ ثابت از جمع کمتر نمی‌شود", () => {
  const coupon = { code: "Y", type: "fixed", value: 500000, active: true, minAmount: 0 };
  const d = couponDiscount(coupon, [{ price: 300000, qty: 1 }]);
  assert.equal(d, 300000);
});

await test("cartTotals: جمع، تخفیف و هزینه ارسال", () => {
  const items = [
    { productId: "a", price: 900000, qty: 2 },
    { productId: "b", price: 250000, qty: 1 },
  ];
  const t = cartTotals(items, { shippingMethod: "ordinary" });
  assert.equal(t.subtotal, 2050000);
  assert.ok(t.shipping >= 0);
  assert.equal(t.total, t.subtotal - (t.discount || 0) + t.shipping);
});

await test("validateCoupon: منقضی / زیر حداقل / نامعتبر", () => {
  const coupons = [
    { code: "OLD", type: "percent", value: 10, active: true, startsAt: "2020-01-01", endsAt: "2021-01-01" },
    { code: "MIN10", type: "fixed", value: 50000, active: true, minAmount: 5000000 },
    { code: "OFF", type: "percent", value: 10, active: false },
  ];
  assert.equal(validateCoupon(coupons, "OLD", [{ price: 100000, qty: 1 }]).ok, false);
  const r = validateCoupon(coupons, "MIN10", [{ price: 100000, qty: 1 }]);
  assert.equal(r.ok, false);
  assert.equal(validateCoupon(coupons, "NONE", [{ price: 100000, qty: 1 }]).ok, false);
});

/* ============================================================ */
section("داده و جستجو (Repo)");

await test("لیست محصولات صفحه‌بندی و مرتب‌سازی", async () => {
  const r = await Repo.list({ perPage: 12, sort: "cheapest" });
  assert.ok(r.items.length <= 12);
  assert.ok(r.total > 50, "باید کاتالوگ معقولی داشته باشیم");
  for (let i = 1; i < r.items.length; i++) assert.ok(r.items[i - 1].price <= r.items[i].price);
  const r2 = await Repo.list({ perPage: 12, sort: "expensive" });
  assert.ok(r2.items[0].price >= r2.items[1].price);
});

await test("فیلتر دسته + زیرمجموعه هم‌زمان", async () => {
  const r = await Repo.list({ cat: "women-wear", perPage: 100 });
  assert.ok(r.items.length > 0);
  assert.ok(r.items.every((p) => p.cat === "women-wear"));
  const sub = r.items[0].sub;
  const r2 = await Repo.list({ cat: "women-wear", sub: [sub], perPage: 100 });
  assert.ok(r2.items.every((p) => p.sub === sub));
});

await test("فیلتر برند با شناسه", async () => {
  const brands = await Repo.brands();
  const r = await Repo.list({ brand: [brands[0].id], perPage: 100 });
  assert.ok(r.items.every((p) => p.brand === brands[0].id));
});

await test("فیلتر قیمت و موجودی", async () => {
  const r = await Repo.list({ min: 500000, max: 1000000, inStock: true, perPage: 200 });
  assert.ok(r.items.every((p) => p.price >= 500000 && p.price <= 1000000 && p.inStock));
});

await test("جستجو نتیجه‌ی واقعی برمی‌گرداند", async () => {
  const r = await Repo.list({ q: "پالتو", perPage: 50 });
  assert.ok(r.items.length >= 1, "«پالتو» باید حداقل یک نتیجه داشته باشد");
  const s = await Repo.searchSuggest("پا");
  assert.ok(s.products.length + s.categories.length + s.brands.length > 0);
});

await test("فکت‌ها با دسته محدود می‌شوند", async () => {
  const f = await Repo.facets("beauty");
  assert.ok(f.priceRange[0] <= f.priceRange[1]);
  assert.ok(Object.keys(f.subNames).length > 0);
  assert.ok(Array.isArray(f.brands));
});

/* ============================================================ */
section("سبد خرید و state محلی");

await test("افزودن/تغییر/حذف آیتم سبد", () => {
  cart.clear?.();
  localStorage.removeItem("aurora:cart");
  cart.add("w-coat-luna", 2, { size: "M", color: "مشکی" });
  cart.add("w-coat-luna", 1, { size: "M", color: "مشکی" });
  cart.add("b-bag-mila", 1, {});
  assert.equal(cart.count(), 4); // جمع تعدادها
  const line = cart.items().find((i) => i.productId === "w-coat-luna");
  assert.equal(line.qty, 3);
  cart.setQty(line.key, 1);
  assert.equal(cart.items().find((i) => i.productId === "w-coat-luna").qty, 1);
  cart.remove(line.key);
  assert.equal(cart.count(), 1);
});

await test("پایداری سبد بین بارگذاری‌ها (localStorage)", () => {
  const raw = localStorage.getItem("aurora:cart");
  assert.ok(raw && JSON.parse(raw).length >= 1);
});

await test("علاقه‌مندی و مقایسه", () => {
  wishlist.toggle("w-coat-luna");
  assert.ok(wishlist.has("w-coat-luna"));
  compare.toggle("w-coat-luna");
  assert.ok(compare.has("w-coat-luna"));
  for (let i = 0; i < 8; i++) compare.toggle(`cmp-x${i}`);
  assert.ok(compare.ids().length <= 4, "حداکثر ۴ کالا");
  compare.toggle("w-coat-luna");
  assert.ok(!compare.has("w-coat-luna"));
});

/* ============================================================ */
section("احراز هویت");

await test("ورود با حساب مدیر", async () => {
  const r = await Repo.findUser("admin@aurora.shop", "admin123");
  assert.equal(r.ok, true);
  assert.equal(r.user.role, "admin");
  assert.equal(r.user.password, undefined, "رمز نباید برگردد");
});

await test("ورود با رمز غلط رد می‌شود", async () => {
  const r = await Repo.findUser("admin@aurora.shop", "wrong");
  assert.equal(r.ok, false);
});

await test("حساب مسدود وارد نمی‌شود", async () => {
  const r = await Repo.findUser("reza@example.com", "123456");
  assert.equal(r.ok, false);
});

await test("ثبت‌نام با ایمیل تکراری رد می‌شود", async () => {
  const r = await Repo.registerUser({ name: "تکراری", email: "admin@aurora.shop", password: "x123456" });
  assert.equal(r.ok, false);
});

await test("session بعد از ورود کاربر را نگه می‌دارد", async () => {
  const r = await Repo.findUser("demo@aurora.shop", "123456");
  assert.equal(r.ok, true);
  session.set(r.user);
  assert.ok(session.get());
  session.logout();
  assert.equal(session.get(), null);
});

/* ============================================================ */
section("checkout و سفارش");

await test("ثبت سفارش و دیده‌شدن در حساب کاربری", async () => {
  cart.clear();
  const prods = await Repo.list({ perPage: 2 });
  prods.items.forEach((p) => cart.add(p.id, 1, {}));
  const items = cart.items().map((i) => ({ ...i }));
  const order = await Repo.createOrder({
    trace: makeTraceCode(),
    userId: "u-demo",
    status: "paid",
    payMethod: "online",
    payStatus: "paid",
    items,
    receiver: { name: "تست کاربر", phone: "09120000000" },
    address: "تهران، خیابان تست ۱",
    shipping: "ordinary",
    total: 100000,
    timeline: [{ status: "placed", at: new Date().toISOString(), desc: "سفارش ثبت شد" }],
  });
  assert.ok(order.trace?.startsWith("AR-"));
  const mine = await Repo.ordersByUser("u-demo");
  assert.ok(mine.some((o) => o.trace === order.trace));
  const found = await Repo.orderByTrace(order.trace);
  assert.ok(found);
  const byPhone = await Repo.orderByTrace(order.trace, "09120000000");
  assert.ok(byPhone);
});

await test("تغییر کاربر (کیف پول/امتیاز) اعمال می‌شود", async () => {
  const r = await Repo.findUser("demo@aurora.shop", "123456");
  const u = r.user;
  await Repo.updateUser(u.email, { wallet: (u.wallet || 0) + 500000, clubPoints: (u.clubPoints || 0) + 10 });
  const after = (await Repo.findUser("demo@aurora.shop", "123456")).user;
  assert.equal(after.wallet, (u.wallet || 0) + 500000);
  assert.equal(after.clubPoints, (u.clubPoints || 0) + 10);
  await Repo.updateUser(u.email, { wallet: u.wallet || 0, clubPoints: u.clubPoints || 0 });
});

/* ============================================================ */
section("پنل مدیریت (CRUD)");

await test("افزودن محصول جدید و ویرایش آن", async () => {
  const p = {
    id: "test-new-1", title: "کالای آزمایشی", cat: "beauty", sub: "skincare",
    brand: "derma+", price: 100000, stock: 5, images: ["e1.jpg"],
    attrs: { size: [], color: [{ name: "مشکی", hex: "#000" }], material: "آزمایش", pattern: "", season: "چهارفصل" },
    desc: "تست", createdAt: "2026-12-01", sold: 0, featured: false, deal: false, isNew: true,
  };
  await Repo.adminUpsertProduct(p, true);
  const found = await Repo.productById("test-new-1");
  assert.equal(found.title, "کالای آزمایشی");
  await Repo.adminUpsertProduct({ ...p, price: 120000 }, false);
  const edited = await Repo.productById("test-new-1");
  assert.equal(edited.price, 120000);
  await Repo.adminDeleteProduct("test-new-1");
  assert.equal(await Repo.productById("test-new-1"), null);
});

await test("ایجاد/تغییر/حذف کد تخفیف", async () => {
  await Repo.adminUpsertCoupon({ code: "TESTADM", type: "percent", value: 15, active: true, maxUses: 10, used: 0 });
  let c = (await Repo.coupons()).find((x) => x.code === "TESTADM");
  assert.ok(c);
  await Repo.adminUpsertCoupon({ ...c, active: false });
  c = (await Repo.coupons()).find((x) => x.code === "TESTADM");
  assert.equal(c.active, false);
  await Repo.adminDeleteCoupon("TESTADM");
  assert.equal((await Repo.coupons()).some((x) => x.code === "TESTADM"), false);
});

await test("تغییر وضعیت سفارش در تایم‌لاین ثبت می‌شود", async () => {
  const orders = await Repo.orders();
  const o = orders[0];
  await Repo.updateOrderStatus(o.id, "shipped");
  const after = (await Repo.orders()).find((x) => x.id === o.id);
  assert.equal(after.status, "shipped");
  assert.ok(after.timeline.some((t) => t.status === "shipped"));
});

await test("آمار داشبورد", async () => {
  const s = await Repo.stats();
  assert.ok(s.products > 0 && s.orders > 0);
});

/* ============================================================ */
section("ابزارها");

await test("toFa/toEn و escapeHtml", () => {
  assert.equal(toEn("۱۲۳"), "123");
  assert.equal(toFa("123"), "۱۲۳");
  assert.equal(escapeHtml("<b>&</b>"), "&lt;b&gt;&amp;&lt;/b&gt;");
  assert.equal(parseNum("۱٬۲۵۰"), 1250);
});

await test("کد پیگیری یکتا و قالب درست", () => {
  const t = makeTraceCode();
  assert.match(t, /^AR-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
});

await test("قیمت‌گذاری فارسی", () => {
  assert.ok(fmtPrice(1250000).includes("۱"));
  assert.ok(!/[a-zA-Z]/.test(fmtPrice(50000)));
});

/* ---------- نتیجه ---------- */
console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) {
  for (const [name, e] of failures) console.log(`FAIL: ${name}\n${e.stack?.split("\n").slice(0, 3).join("\n")}`);
  process.exit(1);
}
process.exit(0);