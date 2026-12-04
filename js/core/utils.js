/* ============================================================
   آرورا — توابع کمکی خالص (بدون وابستگی به DOM)
   ============================================================ */

const FA_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
const AR_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

/** تبدیل ارقام لاتین/عربی به فارسی */
export function toFa(input) {
  return String(input).replace(/\d/g, (d) => FA_DIGITS[+d]);
}

/** تبدیل ارقام فارسی/عربی به لاتین (برای پردازش ورودی کاربر) */
export function toEn(input) {
  return String(input)
    .replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 0x06f0)
    .replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x0660);
}

/** استخراج عدد از رشته‌ای ممکن است رقم فارسی داشته باشد */
export function parseNum(input, fallback = 0) {
  const n = parseFloat(toEn(String(input)).replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : fallback;
}

/** فرمت عدد با جداکننده هزارگان و ارقام فارسی */
export function fmtNumber(n) {
  const grouped = Math.round(parseNum(n)).toLocaleString("en-US");
  return toFa(grouped);
}

/** فرمت قیمت + واحد */
export function fmtPrice(n) {
  return `${fmtNumber(n)} تومان`;
}

/** فقط رقم قیمت (برای جاهایی که واحد جدا نوشته می‌شود) */
export function fmtPriceNum(n) {
  return fmtNumber(n);
}

const FA_DATE_FMT = new Intl.DateTimeFormat("fa-IR", {
  year: "numeric", month: "long", day: "numeric",
});
const FA_DATETIME_FMT = new Intl.DateTimeFormat("fa-IR", {
  year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit",
});

/** تاریخ شمسی از ISO — در محیط بدون ICU_full به فرمت لاتین برمی‌گردد */
export function fmtDate(iso, withTime = false) {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return (withTime ? FA_DATETIME_FMT : FA_DATE_FMT).format(d);
  } catch {
    return String(iso || "");
  }
}

/** درصد تخفیف دو قیمت */
export function discountPercent(oldPrice, price) {
  if (!oldPrice || oldPrice <= price) return 0;
  return Math.round(((oldPrice - price) / oldPrice) * 100);
}

export function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

export function uid(prefix = "id") {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function slugify(str) {
  return String(str)
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^\p{L}\p{N}-]/gu, "");
}

export function debounce(fn, wait = 250) {
  let t;
  return function (...args) {
    clearTimeout(t);
    t = setTimeout(() => fn.apply(this, args), wait);
  };
}

/** پارامترهای URL */
export function getParams(search = window.location.search) {
  const p = new URLSearchParams(search);
  const out = {};
  for (const [k, v] of p.entries()) out[k] = v;
  return out;
}

export function buildUrl(base, params = {}) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "" || (Array.isArray(v) && !v.length)) continue;
    if (Array.isArray(v)) p.set(k, v.join(","));
    else p.set(k, v);
  }
  const qs = p.toString();
  return qs ? `${base}?${qs}` : base;
}

/** فاصله‌ی زمانی نسبی ساده */
export function timeAgo(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "همین الان";
  if (m < 60) return `${toFa(m)} دقیقه پیش`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${toFa(h)} ساعت پیش`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${toFa(d)} روز پیش`;
  return fmtDate(iso);
}

/** اعتبارسنجی موبایل ایرانی */
export function isValidMobile(v) {
  return /^09\d{9}$/.test(toEn(String(v)).replace(/\s/g, ""));
}

export function isValidEmail(v) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v).trim());
}

/** یکسان‌سازی کد پیگیری/تخفیف */
export function normalizeCode(v) {
  return toEn(String(v)).toUpperCase().replace(/[^A-Z0-9-]/g, "");
}

/** تولید کد پیگیری خوانا */
export function makeTraceCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 8; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return `AR-${s.slice(0, 4)}-${s.slice(4)}`;
}