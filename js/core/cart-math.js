/* ============================================================
   آرورا — محاسبات سبد خرید و کد تخفیف (توابع خالص، قابل تست)
   ============================================================ */

/** هزینه‌های ارسال بر اساس روش */
export const SHIPPING_METHODS = [
  { id: "express", name: "پست پیشتاز (۲ تا ۴ روز کاری)", desc: "ارسال به سراسر کشور", price: 65_000 },
  { id: "fast", name: "ارسارو سریع (۲۴ ساعته)", desc: "فقط تهران و کرج", price: 120_000 },
  { id: "pickup", name: "دریافت از انبار", desc: "تهران، خیابان ولیعصر، مجتمع آرورا", price: 0 },
];

export const FREE_SHIPPING_THRESHOLD = 2_000_000; // ارسال رایگان بالای ۲ میلیون

/**
 * اعتبارسنجی کد تخفیف
 * @param {object[]} coupons فهرست کدها
 * @param {string} code کد واردشده
 * @param {object[]} items آیتم‌های سبد {productId, price, qty, category}
 * @returns {{ok:boolean, coupon?:object, reason?:string}}
 */
export function validateCoupon(coupons, code, items) {
  const normalized = String(code || "").trim().toUpperCase();
  if (!normalized) return { ok: false, reason: "کد تخفیف را وارد کنید." };

  const c = coupons.find((x) => String(x.code).toUpperCase() === normalized);
  if (!c) return { ok: false, reason: "این کد تخفیف معتبر نیست." };
  if (!c.active) return { ok: false, reason: "این کد تخفیف غیرفعال شده است." };

  const now = Date.now();
  if (c.startsAt && now < new Date(c.startsAt).getTime())
    return { ok: false, reason: "زمان استفاده از این کد فرا نرسیده است." };
  if (c.endsAt && now > new Date(c.endsAt).getTime())
    return { ok: false, reason: "اعتبار این کد تخفیف به پایان رسیده است." };
  if (typeof c.maxUses === "number" && typeof c.used === "number" && c.used >= c.maxUses)
    return { ok: false, reason: "ظرفیت استفاده از این کد تکمیل شده است." };

  const relevant = c.scope === "all" || !c.scope
    ? items
    : items.filter((it) => (c.scopeCategories || []).includes(it.category));
  const relevantTotal = relevant.reduce((s, it) => s + it.price * it.qty, 0);

  if (c.minAmount && relevantTotal < c.minAmount)
    return { ok: false, reason: `حداقل سفارش این کد ${Math.round(c.minAmount).toLocaleString("en-US")} تومان است.` };

  return { ok: true, coupon: c, relevantTotal };
}

/** مبلغ تخفیف یک کد روی سبد */
export function couponDiscount(coupon, items) {
  if (!coupon) return 0;
  const relevant = coupon.scope === "all" || !coupon.scope
    ? items
    : items.filter((it) => (coupon.scopeCategories || []).includes(it.category));
  const total = relevant.reduce((s, it) => s + it.price * it.qty, 0);
  if (total <= 0) return 0;

  let amount = coupon.type === "percent" ? (total * coupon.value) / 100 : coupon.value;
  if (coupon.maxDiscount) amount = Math.min(amount, coupon.maxDiscount);
  return Math.min(Math.round(amount), total);
}

/** هزینه ارسال با در نظر گرفتن آستانه رایگان */
export function shippingCost(methodId, subtotal) {
  if (methodId === "pickup") return 0;
  if (subtotal >= FREE_SHIPPING_THRESHOLD) return 0;
  const m = SHIPPING_METHODS.find((x) => x.id === methodId) || SHIPPING_METHODS[0];
  return m.price;
}

/**
 * محاسبه کامل سبد
 * @param {{price:number, qty:number, category?:string}[]} items
 * @param {{coupon?:object, shipping?:string}} opts
 */
export function cartTotals(items, opts = {}) {
  const list = Array.isArray(items) ? items : [];
  const subtotal = list.reduce((s, it) => s + it.price * it.qty, 0);
  const discount = couponDiscount(opts.coupon, list);
  const shipping = shippingCost(opts.shipping || "express", subtotal - discount);
  const total = Math.max(0, subtotal - discount + shipping);
  const count = list.reduce((s, it) => s + it.qty, 0);
  return { subtotal, discount, shipping, total, count };
}

/** ساخت شناسه یکتا برای ردیف سبد (محصول + واریانت) */
export function lineKey(productId, variant = {}) {
  const v = variant.size || variant.color || variant.weight || "-";
  return `${productId}::${v}`;
}