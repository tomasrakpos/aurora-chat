/* ============================================================
   آرورا — وضعیت برنامه‌ای پایدار (سبد، علاقه‌مندی، مقایسه، نشست)
   لایه‌ی state مستقل از UI؛ روی localStorage نشسته و رویداد پخش می‌کند
   ============================================================ */

const NS = "aurora:";

function load(key, fallback) {
  try {
    const raw = localStorage.getItem(NS + key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(NS + key, JSON.stringify(value));
  } catch {
    /* حافظه پر یا خصوصی */
  }
}

/* ----------.pubsub ساده---------- */
const listeners = new Map(); // topic -> Set<fn>

export function on(topic, fn) {
  if (!listeners.has(topic)) listeners.set(topic, new Set());
  listeners.get(topic).add(fn);
  return () => off(topic, fn);
}

export function off(topic, fn) {
  listeners.get(topic)?.delete(fn);
}

function emit(topic, payload) {
  listeners.get(topic)?.forEach((fn) => {
    try { fn(payload); } catch (e) { console.error("[aurora]", e); }
  });
}

/* ---------- سبد خرید ---------- */
export const cart = {
  /** @returns {{key:string, productId:string, qty:number, variant:object}[]} */
  items() { return load("cart", []); },

  count() { return this.items().reduce((s, it) => s + it.qty, 0); },

  add(productId, qty = 1, variant = {}) {
    const items = this.items();
    const key = `${productId}::${variant.size || variant.color || variant.weight || "-"}`;
    const found = items.find((it) => it.key === key);
    if (found) found.qty = Math.min(20, found.qty + qty);
    else items.push({ key, productId, qty, variant });
    save("cart", items);
    emit("cart", items);
    return items;
  },

  setQty(key, qty) {
    let items = this.items();
    const it = items.find((x) => x.key === key);
    if (!it) return items;
    it.qty = Math.max(0, Math.min(20, qty));
    items = items.filter((x) => x.qty > 0);
    save("cart", items);
    emit("cart", items);
    return items;
  },

  remove(key) {
    const items = this.items().filter((x) => x.key !== key);
    save("cart", items);
    emit("cart", items);
    return items;
  },

  clear() {
    save("cart", []);
    emit("cart", []);
  },
};

/* ---------- کد تخفیف اعمال‌شده ---------- */
export const couponState = {
  get() { return load("coupon", null); },
  set(coupon) { save("coupon", coupon); emit("coupon", coupon); },
  clear() { save("coupon", null); emit("coupon", null); },
};

/* ---------- علاقه‌مندی‌ها ---------- */
export const wishlist = {
  ids() { return load("wishlist", []); },
  has(id) { return this.ids().includes(id); },
  toggle(id) {
    let ids = this.ids();
    const on = ids.includes(id);
    ids = on ? ids.filter((x) => x !== id) : [...ids, id];
    save("wishlist", ids);
    emit("wishlist", ids);
    return { on: !on, ids };
  },
  clear() { save("wishlist", []); emit("wishlist", []); },
};

/* ---------- مقایسه ---------- */
export const compare = {
  ids() { return load("compare", []); },
  has(id) { return this.ids().includes(id); },
  toggle(id) {
    let ids = this.ids();
    const on = ids.includes(id);
    if (!on && ids.length >= 4) return { on: false, limit: true, ids };
    ids = on ? ids.filter((x) => x !== id) : [...ids, id];
    save("compare", ids);
    emit("compare", ids);
    return { on: !on, ids };
  },
  clear() { save("compare", []); emit("compare", []); },
};

/* ---------- نشست کاربر ---------- */
export const session = {
  get() { return load("session", null); },
  set(user) { save("session", user); emit("session", user); },
  logout() { save("session", null); emit("session", null); },
  isAdmin() { return this.get()?.role === "admin"; },
};

/* ---------- مشاهده‌شده‌ها ---------- */
export const recentlyViewed = {
  ids() { return load("recent", []); },
  push(id) {
    let ids = this.ids().filter((x) => x !== id);
    ids.unshift(id);
    ids = ids.slice(0, 12);
    save("recent", ids);
    return ids;
  },
};

/* ---------- اعلان‌های کاربر ---------- */
export const notifications = {
  all() { return load("notifications", []); },
  push(note) {
    const list = [{ id: `n${Date.now()}`, read: false, date: new Date().toISOString(), ...note }, ...this.all()];
    save("notifications", list.slice(0, 40));
    emit("notifications", list);
  },
  markAllRead() {
    const list = this.all().map((n) => ({ ...n, read: true }));
    save("notifications", list);
    emit("notifications", list);
  },
  unreadCount() { return this.all().filter((n) => !n.read).length; },
};

/* ---------- پیام‌های نوار اعلان (از پنل مدیریت قابل تغییر) ---------- */
export const topbarSettings = {
  get() {
    return load("topbar", {
      enabled: true,
      messages: [
        "ارسال رایگان برای خریدهای بالای ۲ میلیون تومان",
        "۱۰٪ تخفیف اولین خرید با کد AURORA10",
        "ضمانت اصالت کالا یا بازگشت وجه",
      ],
    });
  },
  set(v) { save("topbar", v); emit("topbar", v); },
};

/* ---------- به‌روزرسانی بج هدر ---------- */
export function refreshBadges(scope = document) {
  const cartBadge = scope.querySelector("[data-badge='cart']");
  const wishBadge = scope.querySelector("[data-badge='wishlist']");
  const compareBadge = scope.querySelector("[data-badge='compare']");
  const n = cart.count();
  if (cartBadge) {
    cartBadge.textContent = n > 99 ? "۹۹+" : n.toLocaleString("fa-IR").replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);
    cartBadge.classList.toggle("hide", n === 0);
    cartBadge.classList.remove("pop");
    void cartBadge.offsetWidth;
    cartBadge.classList.add("pop");
  }
  const w = wishlist.ids().length;
  if (wishBadge) {
    wishBadge.textContent = w;
    wishBadge.classList.toggle("hide", w === 0);
  }
  const c = compare.ids().length;
  if (compareBadge) {
    compareBadge.textContent = c;
    compareBadge.classList.toggle("hide", c === 0);
  }
}