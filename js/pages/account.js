/* ============================================================
   آرورا — داشبورد حساب کاربری
   پروفایل، سفارش‌ها، آدرس‌ها، علاقه‌مندی، کیف پول، نظرات،
   اعلان‌ها و تنظیمات
   ============================================================ */
import { mountLayout } from "../components/layout.js";
import { Repo } from "../data/repository.js";
import { session, wishlist, notifications } from "../core/shop-state.js";
import { toast } from "../core/toast.js";
import { icon } from "../core/icons.js";
import { fmtPrice, fmtPriceNum, toFa, escapeHtml, fmtDate } from "../core/utils.js";
import { emptyStateHtml, starsHtml } from "../components/ui.js";
import { productCardHtml, bindProductCards } from "../components/product-card.js";

const TABS = [
  ["profile", "پروفایل", "user"],
  ["orders", "سفارش‌های من", "package"],
  ["addresses", "آدرس‌های من", "map-pin"],
  ["wishlist", "علاقه‌مندی‌ها", "heart"],
  ["wallet", "کیف پول و باشگاه", "wallet"],
  ["reviews", "نظرات من", "file-text"],
  ["notifications", "اعلان‌ها", "bell"],
  ["settings", "تنظیمات حساب", "settings"],
];

const STATUS_LABEL = {
  pending: ["در انتظار پرداخت", "os-pending"],
  paid: ["پرداخت شده", "os-paid"],
  packed: ["در حال آماده‌سازی", "os-shipped"],
  shipped: ["ارسال شده", "os-shipped"],
  delivered: ["تحویل داده شده", "os-paid"],
  canceled: ["لغو شده", "os-canceled"],
};

let tab = new URLSearchParams(location.search).get("tab") || "profile";
let user = null;

function sideHtml() {
  return `
  <aside class="account-side">
    <div class="as-user">
      <span class="avatar">${escapeHtml(user.name?.[0] || "؟")}</span>
      <span>
        <span class="u-name">${escapeHtml(user.name)}</span><br>
        <span class="u-mail">${escapeHtml(user.email)}</span>
      </span>
    </div>
    <nav>
      ${TABS.map(([id, label, ic]) => `
        <a href="account.html?tab=${id}" class="${tab === id ? "active" : ""}" data-tab="${id}">
          ${icon(ic)} ${label}
          ${id === "notifications" && notifications.unreadCount() ? `<span class="chip chip-sale" style="margin-inline-start:auto">${toFa(notifications.unreadCount())}</span>` : ""}
        </a>`).join("")}
      <button data-logout>${icon("logout")} خروج از حساب</button>
    </nav>
  </aside>`;
}

async function panelHtml() {
  const box = document.getElementById("account-panel");

  if (tab === "profile") {
    const orders = await Repo.ordersByUser(user.id);
    const totalSpent = orders.filter((o) => o.payStatus === "paid").reduce((s, o) => s + (o.total || 0), 0);
    box.innerHTML = `
      <div class="ap-title">پروفایل من</div>
      <div class="ap-sub">خلاصه‌ای از وضعیت حساب و خریدهای شما</div>
      <div class="stat-cards">
        <div class="stat-card"><span class="sc-ic" style="background:var(--brand-50);color:var(--brand-600)">${icon("package")}</span><div class="sc-num">${toFa(orders.length)}</div><div class="sc-label">سفارش ثبت‌شده</div></div>
        <div class="stat-card"><span class="sc-ic" style="background:var(--success-soft);color:var(--success)">${icon("wallet")}</span><div class="sc-num" style="font-size:17px">${fmtPrice(totalSpent)}</div><div class="sc-label">مجموع خرید</div></div>
        <div class="stat-card"><span class="sc-ic" style="background:var(--gold-soft);color:var(--gold-deep)">${icon("sparkle")}</span><div class="sc-num">${toFa(user.clubPoints || 0)}</div><div class="sc-label">امتیاز باشگاه</div></div>
        <div class="stat-card"><span class="sc-ic" style="background:var(--sale-soft);color:var(--sale)">${icon("heart")}</span><div class="sc-num">${toFa(wishlist.ids().length)}</div><div class="sc-label">علاقه‌مندی</div></div>
      </div>
      <div class="form-grid">
        <div class="field"><label>نام و نام خانوادگی</label><input class="input" id="pf-name" value="${escapeHtml(user.name)}" /></div>
        <div class="field"><label>موبایل</label><input class="input" id="pf-phone" value="${escapeHtml(user.phone || "")}" dir="ltr" style="text-align:right" /></div>
      </div>
      <button class="btn btn-primary" style="margin-top:14px" id="pf-save">${icon("check")} ذخیره‌ی تغییرات</button>`;

    box.querySelector("#pf-save").addEventListener("click", async () => {
      const patch = { name: box.querySelector("#pf-name").value.trim(), phone: box.querySelector("#pf-phone").value.trim() };
      if (!patch.name) return toast("نام نمی‌تواند خالی باشد", "error");
      await Repo.updateUser(user.email, patch);
      session.set({ ...user, ...patch });
      toast("اطلاعات حساب به‌روزرسانی شد", "success");
      paint();
    });
    return;
  }

  if (tab === "orders") {
    const orders = await Repo.ordersByUser(user.id);
    if (!orders.length) {
      box.innerHTML = `<div class="ap-title">سفارش‌های من</div><div class="ap-sub">هنوز سفارشی ثبت نکرده‌اید.</div>` +
        emptyStateHtml({ iconName: "package", title: "سفارشی پیدا نشد", sub: "اولین خریدتان را در آرورا ثبت کنید.", action: { label: "شروع خرید", href: "shop.html" } });
      return;
    }
    const products = {};
    const allItems = orders.flatMap((o) => o.items);
    await Promise.all([...new Set(allItems.map((i) => i.productId))].map(async (pid) => { products[pid] = await Repo.productById(pid); }));

    box.innerHTML = `
      <div class="ap-title">سفارش‌های من</div>
      <div class="ap-sub">${toFa(orders.length)} سفارش — برای جزئیات روی هر سفارش کلیک کنید</div>
      ${orders.map((o) => {
        const [label, cls] = STATUS_LABEL[o.status] || [o.status, "os-pending"];
        return `
        <div class="order-card">
          <div class="oc-head">
            <span>کد پیگیری: <b dir="ltr">${escapeHtml(o.trace)}</b></span>
            <span>تاریخ: <b>${fmtDate(o.createdAt)}</b></span>
            <span class="order-status ${cls}">${label}</span>
            <span style="margin-inline-start:auto">جمع: <b>${fmtPrice(o.total || 0)}</b></span>
          </div>
          <div class="oc-body">
            ${o.items.slice(0, 3).map((it) => {
              const p = products[it.productId];
              return p ? `<img src="assets/img/products/${p.img}" alt="${escapeHtml(p.title)}" title="${escapeHtml(p.title)}" />` : "";
            }).join("")}
            <span class="oc-items">${o.items.map((it) => escapeHtml(products[it.productId]?.title || it.productId)).join("، ")}</span>
            <button class="btn btn-soft btn-sm" data-order-detail="${o.id}">جزئیات و رهگیری</button>
          </div>
        </div>`;
      }).join("")}`;

    box.querySelectorAll("[data-order-detail]").forEach((b) =>
      b.addEventListener("click", () => showOrderDetail(orders.find((o) => o.id === b.dataset.orderDetail))));
    return;
  }

  if (tab === "addresses") {
    const addrs = user.addresses || [];
    box.innerHTML = `
      <div class="ap-title">آدرس‌های من</div>
      <div class="ap-sub">آدرس‌های ذخیره‌شده برای تسویه‌ی سریع‌تر</div>
      <div class="form-grid" style="margin-bottom:20px">
        ${addrs.map((a) => `
          <div class="address-card ${a.isDefault ? "default" : ""}">
            ${a.isDefault ? `<span class="chip chip-brand a-tag">پیش‌فرض</span>` : ""}
            <div class="a-name">${escapeHtml(a.receiver || user.name)} — ${escapeHtml(a.alias || "آدرس")}</div>
            <div class="text-2 fs-sm" style="margin-top:6px">${escapeHtml(a.text)}، ${escapeHtml(a.city || "")}، ${escapeHtml(a.state || "")}</div>
            <div class="fs-xs text-muted" style="margin-top:6px">موبایل: ${escapeHtml(a.phone || "")} ${a.postal ? `— کد پستی: ${toFa(a.postal)}` : ""}</div>
            <div class="a-actions">
              ${!a.isDefault ? `<button class="btn btn-ghost btn-sm" data-set-default="${a.id}">پیش‌فرض کردن</button>` : ""}
              <button class="btn btn-danger-soft btn-sm" data-del-addr="${a.id}">${icon("trash", "", 14)} حذف</button>
            </div>
          </div>`).join("")}
      </div>
      <details class="co-panel" style="padding:18px">
        <summary style="cursor:pointer;font-weight:700">${icon("plus", "", 16)} افزودن آدرس جدید</summary>
        <form class="form-grid" style="margin-top:16px" id="addr-form">
          <div class="field"><label>گیرنده</label><input class="input" name="receiver" value="${escapeHtml(user.name)}" /></div>
          <div class="field"><label>موبایل</label><input class="input" name="phone" value="${escapeHtml(user.phone || "")}" dir="ltr" style="text-align:right" /></div>
          <div class="field"><label>استان</label><input class="input" name="state" placeholder="تهران" /></div>
          <div class="field"><label>شهر</label><input class="input" name="city" /></div>
          <div class="field full"><label>آدرس کامل</label><textarea class="textarea" name="text"></textarea></div>
          <div class="field"><label>کد پستی</label><input class="input" name="postal" inputmode="numeric" /></div>
          <div class="field"><label>عنوان آدرس</label><input class="input" name="alias" placeholder="خانه" /></div>
          <div class="full"><button class="btn btn-primary" type="submit">ذخیره‌ی آدرس</button></div>
        </form>
      </details>`;

    box.querySelector("#addr-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const a = Object.fromEntries(fd.entries());
      if (!a.city || !a.text) return toast("شهر و آدرس کامل الزامی است", "error");
      a.id = `ad${Date.now()}`;
      a.isDefault = addrs.length === 0;
      const addresses = [...addrs, a];
      await Repo.updateUser(user.email, { addresses });
      session.set({ ...user, addresses });
      toast("آدرس ذخیره شد", "success");
      paint();
    });
    box.querySelectorAll("[data-del-addr]").forEach((b) => b.addEventListener("click", async () => {
      const addresses = addrs.filter((x) => x.id !== b.dataset.delAddr);
      await Repo.updateUser(user.email, { addresses });
      session.set({ ...user, addresses });
      paint();
    }));
    box.querySelectorAll("[data-set-default]").forEach((b) => b.addEventListener("click", async () => {
      const addresses = addrs.map((x) => ({ ...x, isDefault: x.id === b.dataset.setDefault }));
      await Repo.updateUser(user.email, { addresses });
      session.set({ ...user, addresses });
      paint();
    }));
    return;
  }

  if (tab === "wishlist") {
    const ids = wishlist.ids();
    const products = (await Promise.all(ids.map((id) => Repo.productById(id)))).filter(Boolean);
    box.innerHTML = `
      <div class="ap-title">علاقه‌مندی‌ها</div>
      <div class="ap-sub">${toFa(products.length)} کالا برای بعد ذخیره کرده‌اید</div>
      ${products.length
        ? `<div class="products-grid">${products.map((p) => productCardHtml(p, { quickAdd: false })).join("")}</div>`
        : emptyStateHtml({ iconName: "heart", title: "لیست علاقه‌مندی خالی است", sub: "با زدن آیکون قلب روی کالاها، اینجا ذخیره‌شان کنید.", action: { label: "گشتن در فروشگاه", href: "shop.html" } })}`;
    bindProductCards(box);
    return;
  }

  if (tab === "wallet") {
    box.innerHTML = `
      <div class="ap-title">کیف پول و باشگاه مشتریان</div>
      <div class="ap-sub">موجودی و امتیازهای باشگاه آرورا</div>
      <div class="wallet-card">
        <div class="w-label">موجودی کیف پول</div>
        <div class="w-amount">${fmtPriceNum(user.wallet || 0)} <small>تومان</small></div>
        <div style="margin-top:16px;display:flex;gap:10px;position:relative">
          <button class="btn btn-gold btn-sm" id="wallet-topup">+۱٫۰۰۰٫۰۰۰ تومان شارژ (نمایشی)</button>
        </div>
      </div>
      <div class="stat-cards" style="margin-top:20px">
        <div class="stat-card"><span class="sc-ic" style="background:var(--gold-soft);color:var(--gold-deep)">${icon("sparkle")}</span><div class="sc-num">${toFa(user.clubPoints || 0)}</div><div class="sc-label">امتیاز باشگاه (هر ۱۰۰هزار تومان = ۱ امتیاز)</div></div>
        <div class="stat-card"><span class="sc-ic" style="background:var(--brand-50);color:var(--brand-600)">${icon("gift")}</span><div class="sc-num">${toFa(Math.floor((user.clubPoints || 0) / 100))}</div><div class="sc-label">کد هدیه‌ی قابل تبدیل</div></div>
      </div>
      <p class="fs-sm text-muted">شارژ نمایشی در این دمو، فقط برای تست جریان خرید با کیف پول است.</p>`;
    box.querySelector("#wallet-topup").addEventListener("click", async () => {
      const wallet = (user.wallet || 0) + 1_000_000;
      await Repo.updateUser(user.email, { wallet });
      session.set({ ...user, wallet });
      toast("کیف پول شارژ شد (نمایشی)", "success");
      paint();
    });
    return;
  }

  if (tab === "reviews") {
    const mine = await Repo.reviewsByUser(user.id, user.name);
    box.innerHTML = `
      <div class="ap-title">نظرات من</div>
      <div class="ap-sub">دیدگاه‌هایی که ثبت کرده‌اید</div>
      ${mine.length
        ? mine.map((r) => `
          <div class="review-item">
            <div class="ri-head">
              <a href="product.html?id=${r.product.id}" class="fw-7">${escapeHtml(r.product.title)}</a>
              <span class="ri-date">${fmtDate(r.date)}</span>
            </div>
            <div style="margin-top:6px">${starsHtml(r.rating)}</div>
            ${r.title ? `<div class="ri-title">${escapeHtml(r.title)}</div>` : ""}
            <p class="ri-text">${escapeHtml(r.text)}</p>
          </div>`).join("")
        : emptyStateHtml({ iconName: "file-text", title: "هنوز دیدگاهی ننوشته‌اید", sub: "تجربه‌ی خریدتان را با دیگران به اشتراک بگذارید.", action: { label: "مشاهده‌ی سفارش‌ها", href: "account.html?tab=orders" } })}`;
    return;
  }

  if (tab === "notifications") {
    const list = notifications.all();
    notifications.markAllRead();
    box.innerHTML = `
      <div class="ap-title">اعلان‌ها</div>
      <div class="ap-sub">پیام‌های سیستم و وضعیت سفارش‌ها</div>
      ${list.length
        ? list.map((n) => `
          <div class="review-item">
            <div class="ri-head">
              <span class="ri-avatar" style="background:var(--gold-soft);color:var(--gold-deep)">${icon(n.icon || "bell", "", 17)}</span>
              <span class="ri-name">${escapeHtml(n.title)}</span>
              <span class="ri-date">${fmtDate(n.date, true)}</span>
            </div>
            <p class="ri-text">${escapeHtml(n.body)}</p>
          </div>`).join("")
        : emptyStateHtml({ iconName: "bell", title: "اعلانی ندارید", sub: "پیام‌های سفارش و تخفیف‌ها اینجا نمایش داده می‌شوند." })}`;
    return;
  }

  if (tab === "settings") {
    box.innerHTML = `
      <div class="ap-title">تنظیمات حساب</div>
      <div class="ap-sub">تغییر رمز عبور و مدیریت داده‌ها</div>
      <form class="form-grid" id="pw-form" style="max-width:520px">
        <div class="field full"><label>رمز عبور فعلی</label><input class="input" name="old" type="password" /></div>
        <div class="field"><label>رمز جدید</label><input class="input" name="new" type="password" /></div>
        <div class="field"><label>تکرار رمز جدید</label><input class="input" name="again" type="password" /></div>
        <div class="full"><button class="btn btn-primary" type="submit">تغییر رمز عبور</button></div>
      </form>
      <hr style="border:0;border-top:1px solid var(--line);margin:26px 0" />
      <div class="fs-sm text-2">داده‌های نمایشی این دمو (سبد، علاقه‌مندی‌ها، سفارش‌ها و تغییرات پنل مدیریت) در مرورگر شما ذخیره می‌شوند.</div>
      <button class="btn btn-danger-soft btn-sm" style="margin-top:12px" id="reset-demo">${icon("refresh", "", 15)} بازنشانی داده‌های محلی</button>`;

    box.querySelector("#pw-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const full = await Repo.findUser(user.email, String(fd.get("old")));
      if (!full.ok) return toast("رمز عبور فعلی اشتباه است", "error");
      if (String(fd.get("new")).length < 6) return toast("رمز جدید حداقل ۶ حرف باشد", "error");
      if (fd.get("new") !== fd.get("again")) return toast("تکرار رمز جدید مطابقت ندارد", "error");
      await Repo.updateUser(user.email, { password: String(fd.get("new")) });
      toast("رمز عبور تغییر کرد", "success");
      e.target.reset();
    });
    box.querySelector("#reset-demo").addEventListener("click", () => {
      Repo.resetLocalData();
      toast("داده‌های محلی بازنشانی شد؛ صفحه reload می‌شود", "info");
      setTimeout(() => location.reload(), 900);
    });
    return;
  }
}

async function showOrderDetail(o) {
  const { openModal, modalHeadHtml } = await import("../components/ui.js");
  const products = {};
  await Promise.all([...new Set(o.items.map((i) => i.productId))].map(async (pid) => { products[pid] = await Repo.productById(pid); }));
  const [label, cls] = STATUS_LABEL[o.status] || [o.status, "os-pending"];
  const modal = openModal(`
    ${modalHeadHtml(`سفارش ${o.trace}`)}
    <div class="modal-body">
      <div class="flex g8 aic fwrap" style="margin-bottom:14px">
        <span class="order-status ${cls}">${label}</span>
        <span class="fs-sm text-muted">${fmtDate(o.createdAt, true)}</span>
      </div>
      ${o.items.map((it) => {
        const p = products[it.productId];
        return `<div class="order-review-line">
          <span class="flex g8 aic">
            <img src="assets/img/products/${p?.img || ""}" alt="" style="width:40px;height:50px;object-fit:cover;border-radius:6px" />
            ${escapeHtml(p?.title || it.productId)}
          </span>
          <span>${toFa(it.qty)} × ${fmtPriceNum(p?.price || 0)}</span>
        </div>`;
      }).join("")}
      <div class="order-review-line"><span>آدرس</span><span style="max-width:46ch;text-align:left">${escapeHtml(o.address || "")}</span></div>
      <div class="order-review-line"><span>جمع کل</span><b>${fmtPrice(o.total || 0)}</b></div>
      <h4 style="margin:18px 0 4px">روند سفارش</h4>
      <div class="timeline">
        ${(o.timeline || []).map((t, i) => `
          <div class="tl-item ${i < o.timeline.length - 1 ? "done" : "current"}">
            <div class="tl-title">${escapeHtml(t.desc)}</div>
            <div class="tl-date">${fmtDate(t.at, true)}</div>
          </div>`).join("")}
      </div>
    </div>`);
  return modal;
}

let wrapEl = null;

async function paint() {
  wrapEl.innerHTML = `${sideHtml()}<div class="account-panel" id="account-panel"></div>`;
  wrapEl.querySelector("[data-logout]")?.addEventListener("click", () => {
    session.logout();
    toast("از حساب خارج شدید", "info");
    location.href = "index.html";
  });
  wrapEl.querySelectorAll("[data-tab]").forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault();
    tab = a.dataset.tab;
    history.replaceState(null, "", `account.html?tab=${tab}`);
    paint();
  }));
  await panelHtml();
}

async function boot() {
  await mountLayout();
  user = session.get();
  wrapEl = document.getElementById("account-wrap");
  if (!user) {
    wrapEl.innerHTML = `
      <div class="empty-state">
        <div class="es-icon">${icon("lock")}</div>
        <div class="es-title">برای مشاهده‌ی حساب کاربری وارد شوید</div>
        <div class="es-sub">با حساب نمایشی demo@aurora.shop / 123456 می‌توانید همه‌ی بخش‌ها را ببینید.</div>
        <a class="btn btn-primary" href="auth.html?mode=login&next=account.html" style="margin-top:16px">ورود به حساب</a>
      </div>`;
    document.title = "حساب کاربری | آرورا";
    return;
  }
  await paint();
  document.title = "حساب کاربری | آرورا";
}

boot();