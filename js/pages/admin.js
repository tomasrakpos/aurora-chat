/* ============================================================
   آرورا — پنل مدیریت
   داشبورد، محصولات، سفارش‌ها، صفحه اصلی (بنر/اسلاید)،
   تخفیف‌ها، کاربران، مقالات و تنظیمات سایت
   ============================================================ */
import { mountLayout } from "../components/layout.js";
import { Repo } from "../data/repository.js";
import { session, topbarSettings } from "../core/shop-state.js";
import { toast } from "../core/toast.js";
import { icon } from "../core/icons.js";
import { fmtPrice, fmtPriceNum, toFa, escapeHtml, fmtDate, slugify, uid } from "../core/utils.js";
import { openModal, modalHeadHtml, closeModal } from "../components/ui.js";
import { CATEGORIES, BRANDS } from "../data/seed.js";

const TABS = [
  ["dashboard", "داشبورد", "chart"],
  ["products", "محصولات", "box"],
  ["orders", "سفارش‌ها", "package"],
  ["home", "مدیریت صفحه اصلی", "image"],
  ["coupons", "تخفیف‌ها", "percent"],
  ["users", "کاربران", "users"],
  ["articles", "مقالات", "file-text"],
  ["settings", "تنظیمات سایت", "settings"],
];

let tab = new URLSearchParams(location.search).get("tab") || "dashboard";

/* ============================================================ */
function gateHtml() {
  return `
  <div class="empty-state" style="padding:70px 20px">
    <div class="es-icon">${icon("lock")}</div>
    <div class="es-title">دسترسی فقط برای مدیران</div>
    <div class="es-sub">با حساب مدیر (admin@aurora.shop / admin123) وارد شوید.</div>
    <a class="btn btn-primary" href="auth.html?mode=login&next=admin.html" style="margin-top:16px">ورود مدیر</a>
  </div>`;
}

function navHtml() {
  return `
  <aside class="admin-nav">
    ${TABS.map(([id, label, ic]) => `
      <button data-adm-tab="${id}" class="${tab === id ? "active" : ""}">${icon(ic)} ${label}</button>`).join("")}
    <button data-adm-logout style="border-top:1px solid var(--line)">${icon("logout")} خروج</button>
  </aside>`;
}

/* ---------- داشبورد ---------- */
async function panelDashboard(box) {
  const s = await Repo.stats();
  const orders = (await Repo.orders()).slice(0, 6);
  box.innerHTML = `
    <div class="ap-title" style="font-size:20px;font-weight:800">داشبورد</div>
    <div class="ap-sub">نمای کلی فروشگاه آرورا</div>
    <div class="stat-cards">
      <div class="stat-card"><span class="sc-ic" style="background:var(--brand-50);color:var(--brand-600)">${icon("box")}</span><div class="sc-num">${toFa(s.products)}</div><div class="sc-label">محصول (${toFa(s.outOfStock)} ناموجود)</div></div>
      <div class="stat-card"><span class="sc-ic" style="background:var(--gold-soft);color:var(--gold-deep)">${icon("package")}</span><div class="sc-num">${toFa(s.orders)}</div><div class="sc-label">سفارش (${toFa(s.pendingOrders)} در انتظار پرداخت)</div></div>
      <div class="stat-card"><span class="sc-ic" style="background:var(--success-soft);color:var(--success)">${icon("wallet")}</span><div class="sc-num" style="font-size:16px">${fmtPrice(s.revenue)}</div><div class="sc-label">درآمد پرداخت‌شده</div></div>
      <div class="stat-card"><span class="sc-ic" style="background:#e3edfb;color:var(--info)">${icon("users")}</span><div class="sc-num">${toFa(s.users)}</div><div class="sc-label">کاربران ثبت‌نام‌شده</div></div>
    </div>
    <h3 style="font-size:15px;font-weight:700;margin:8px 0 12px">آخرین سفارش‌ها</h3>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>کد پیگیری</th><th>مشتری</th><th>اقلام</th><th>مبلغ</th><th>وضعیت</th><th>تاریخ</th></tr></thead>
        <tbody>
          ${orders.map((o) => `
            <tr>
              <td dir="ltr" style="text-align:right"><b>${escapeHtml(o.trace)}</b></td>
              <td>${escapeHtml(o.receiver?.name || "مهمان")}</td>
              <td>${toFa(o.items?.length || 0)} قلم</td>
              <td>${fmtPrice(o.total || 0)}</td>
              <td><span class="order-status ${statusCls(o.status)}">${statusLabel(o.status)}</span></td>
              <td>${fmtDate(o.createdAt)}</td>
            </tr>`).join("")}
        </tbody>
      </table>
    </div>`;
}

const statusLabel = (s) => ({ pending: "در انتظار پرداخت", paid: "پرداخت شده", packed: "بسته‌بندی", shipped: "ارسال شده", delivered: "تحویل شده", canceled: "لغو" }[s] || s);
const statusCls = (s) => ({ pending: "os-pending", paid: "os-paid", shipped: "os-shipped", delivered: "os-paid", canceled: "os-canceled", packed: "os-shipped" }[s] || "os-pending");

/* ---------- محصولات ---------- */
async function panelProducts(box) {
  const products = await Repo.list({ perPage: 500 });
  box.innerHTML = `
    <div class="admin-toolbar">
      <input class="input" id="adm-search" placeholder="جستجوی محصول…" />
      <span class="grow"></span>
      <button class="btn btn-primary btn-sm" id="adm-add-product">${icon("plus", "", 15)} افزودن محصول</button>
    </div>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th></th><th>محصول</th><th>دسته</th><th>قیمت</th><th>موجودی</th><th>ویژه</th><th>عملیات</th></tr></thead>
        <tbody id="adm-products-body"></tbody>
      </table>
    </div>`;

  const body = box.querySelector("#adm-products-body");
  const paintRows = (q = "") => {
    const items = products.items.filter((p) => !q || p.title.includes(q) || p.brandName.includes(q));
    body.innerHTML = items.map((p) => `
      <tr data-row="${p.id}">
        <td><img class="mini-img" src="assets/img/products/${p.img}" alt="" /></td>
        <td style="max-width:280px"><b>${escapeHtml(p.title)}</b><br><span class="fs-xs text-muted">${escapeHtml(p.brandName)}</span></td>
        <td>${escapeHtml(CATEGORIES.find((c) => c.slug === p.cat)?.name || p.cat)}</td>
        <td>${fmtPrice(p.price)}${p.oldPrice ? `<br><span class="fs-xs text-muted" style="text-decoration:line-through">${fmtPriceNum(p.oldPrice)}</span>` : ""}</td>
        <td>${p.stock > 0 ? toFa(p.stock) : `<span class="chip chip-sale">ناموجود</span>`}</td>
        <td>${[p.featured && "ویژه", p.deal && "پیشنهاد", p.isNew && "جدید"].filter(Boolean).map((t) => `<span class="chip chip-brand">${t}</span>`).join(" ") || "—"}</td>
        <td>
          <button class="btn btn-ghost btn-sm" data-edit="${p.id}">${icon("edit", "", 14)} ویرایش</button>
          <button class="btn btn-danger-soft btn-sm" data-del="${p.id}">${icon("trash", "", 14)}</button>
        </td>
      </tr>`).join("") || `<tr><td colspan="7" class="text-muted" style="text-align:center">محصولی یافت نشد</td></tr>`;
  };
  paintRows();

  box.querySelector("#adm-search").addEventListener("input", (e) => paintRows(e.target.value.trim()));

  body.addEventListener("click", async (e) => {
    const edit = e.target.closest("[data-edit]");
    const del = e.target.closest("[data-del]");
    if (edit) {
      const p = products.items.find((x) => x.id === edit.dataset.edit);
      productForm(p);
    }
    if (del) {
      const id = del.dataset.del;
      if (!confirm("این محصول حذف شود؟")) return;
      await Repo.adminDeleteProduct(id);
      toast("محصول حذف شد", "info");
      panelProducts(box);
    }
  });

  box.querySelector("#adm-add-product").addEventListener("click", () => productForm(null));
}

function productForm(p) {
  const isNew = !p;
  const cats = CATEGORIES;
  const brandOpts = BRANDS.map((b) => `<option value="${b.id}" ${p?.brand === b.id ? "selected" : ""}>${escapeHtml(b.name)}</option>`).join("");
  const modal = openModal(`
    ${modalHeadHtml(isNew ? "افزودن محصول جدید" : `ویرایش: ${p.title}`)}
    <form class="modal-body" id="product-form" style="display:flex;flex-direction:column;gap:13px">
      <div class="field"><label>نام محصول <span class="req">*</span></label>
        <input class="input" name="title" required value="${escapeHtml(p?.title || "")}" /></div>
      <div class="form-grid">
        <div class="field"><label>دسته‌بندی</label>
          <select class="select" name="cat">${cats.map((c) => `<option value="${c.slug}" ${p?.cat === c.slug ? "selected" : ""}>${escapeHtml(c.name)}</option>`).join("")}</select></div>
        <div class="field"><label>زیرمجموعه</label>
          <select class="select" name="sub" id="pf-sub"></select></div>
        <div class="field"><label>برند</label><select class="select" name="brand">${brandOpts}</select></div>
        <div class="field"><label>قیمت (تومان) <span class="req">*</span></label>
          <input class="input" name="price" inputmode="numeric" required value="${p?.price || ""}" /></div>
        <div class="field"><label>قیمت قبل از تخفیف</label>
          <input class="input" name="oldPrice" inputmode="numeric" value="${p?.oldPrice || ""}" /></div>
        <div class="field"><label>موجودی</label>
          <input class="input" name="stock" inputmode="numeric" value="${p?.stock ?? 10}" /></div>
      </div>
      <div class="form-grid">
        <div class="field"><label>تصویر اصلی (نام فایل در assets/img/products)</label>
          <input class="input" name="img" dir="ltr" value="${escapeHtml(p?.images?.[0] || "")}" placeholder="c1.jpg" /></div>
        <div class="field"><label>تصویر دوم (اختیاری)</label>
          <input class="input" name="img2" dir="ltr" value="${escapeHtml(p?.images?.[1] || "")}" placeholder="c2.jpg" /></div>
        <div class="field"><label>سایزها (با کاما)</label>
          <input class="input" name="sizes" dir="ltr" value="${escapeHtml((p?.attrs?.size || []).join(", "))}" placeholder="S, M, L" /></div>
        <div class="field"><label>جنس</label><input class="input" name="material" value="${escapeHtml(p?.attrs?.material || "")}" /></div>
        <div class="field"><label>طرح</label><input class="input" name="pattern" value="${escapeHtml(p?.attrs?.pattern || "")}" /></div>
        <div class="field"><label>فصل</label><input class="input" name="season" value="${escapeHtml(p?.attrs?.season || "چهارفصل")}" /></div>
      </div>
      <div class="field"><label>توضیحات</label>
        <textarea class="textarea" name="desc" style="min-height:70px">${escapeHtml(p?.desc || "")}</textarea></div>
      <div class="flex g16 fwrap">
        <label class="check"><input type="checkbox" name="featured" ${p?.featured ? "checked" : ""} /> محصول ویژه</label>
        <label class="check"><input type="checkbox" name="deal" ${p?.deal ? "checked" : ""} /> پیشنهاد شگفت‌انگیز</label>
        <label class="check"><input type="checkbox" name="isNew" ${p?.isNew ? "checked" : ""} /> تازه وارد</label>
      </div>
      <div class="modal-foot" style="padding:14px 0 0">
        <button class="btn btn-primary" type="submit">${icon("check")} ${isNew ? "افزودن" : "ذخیره‌ی تغییرات"}</button>
        <button class="btn btn-ghost" type="button" data-modal-close>انصراف</button>
      </div>
    </form>`, { wide: true });

  /* زیرمجموعه‌ها با دسته آپدیت شوند */
  const subSel = modal.querySelector("#pf-sub");
  const fillSubs = () => {
    const cat = cats.find((c) => c.slug === modal.querySelector('[name="cat"]').value);
    subSel.innerHTML = (cat?.subs || []).map((s) => `<option value="${s.slug}" ${p?.sub === s.slug ? "selected" : ""}>${escapeHtml(s.name)}</option>`).join("");
  };
  modal.querySelector('[name="cat"]').addEventListener("change", fillSubs);
  fillSubs();

  modal.querySelector("#product-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const num = (k) => (fd.get(k) ? Number(String(fd.get(k)).replace(/[^\d]/g, "")) : null);
    const cat = fd.get("cat");
    const sub = fd.get("sub");
    const colors = (p?.attrs?.color || [{ name: "مشکی", hex: "#2b2b30" }]);
    const product = {
      ...(p || {}),
      id: p?.id || uid("p"),
      title: String(fd.get("title")).trim(),
      cat, sub,
      brand: fd.get("brand"),
      price: num("price") || 0,
      oldPrice: num("oldPrice"),
      stock: num("stock") ?? 0,
      images: [String(fd.get("img")).trim(), String(fd.get("img2")).trim()].filter(Boolean),
      attrs: {
        ...(p?.attrs || {}),
        size: String(fd.get("sizes")).split(",").map((s) => s.trim()).filter(Boolean),
        color: colors,
        material: String(fd.get("material")).trim(),
        pattern: String(fd.get("pattern")).trim(),
        season: String(fd.get("season")).trim() || "چهارفصل",
      },
      desc: String(fd.get("desc")).trim(),
      featured: fd.has("featured"),
      deal: fd.has("deal"),
      isNew: fd.has("isNew"),
      createdAt: p?.createdAt || new Date().toISOString().slice(0, 10),
      sold: p?.sold || 0,
    };
    if (!product.images.length) product.images = ["x5.jpg"];
    await Repo.adminUpsertProduct(product, isNew);
    closeModal();
    toast(isNew ? "محصول جدید افزوده شد" : "تغییرات ذخیره شد", "success");
    location.reload();
  });
}

/* ---------- سفارش‌ها ---------- */
async function panelOrders(box) {
  const orders = await Repo.orders();
  box.innerHTML = `
    <div class="ap-title" style="font-size:20px;font-weight:800">سفارش‌ها</div>
    <div class="ap-sub">${toFa(orders.length)} سفارش ثبت شده</div>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>کد</th><th>گیرنده</th><th>اقلام</th><th>مبلغ</th><th>پرداخت</th><th>وضعیت ارسال</th><th>تاریخ</th></tr></thead>
        <tbody>
          ${orders.map((o) => `
            <tr>
              <td dir="ltr" style="text-align:right"><b>${escapeHtml(o.trace)}</b></td>
              <td>${escapeHtml(o.receiver?.name || "مهمان")}<br><span class="fs-xs text-muted" dir="ltr">${escapeHtml(o.receiver?.phone || "")}</span></td>
              <td style="max-width:220px" class="fs-xs">${(o.items || []).map((i) => escapeHtml(i.productId)).join("، ")}</td>
              <td>${fmtPrice(o.total || 0)}</td>
              <td>${o.payStatus === "paid" ? `<span class="chip chip-success">پرداخت شده</span>` : o.payStatus === "failed" ? `<span class="chip chip-sale">ناموفق</span>` : `<span class="chip chip-gold">در انتظار</span>`}</td>
              <td>
                <select class="select" data-order-status="${o.id}" style="padding:5px 9px;font-size:12px;width:auto">
                  ${["pending", "paid", "packed", "shipped", "delivered", "canceled"].map((s) => `<option value="${s}" ${o.status === s ? "selected" : ""}>${statusLabel(s)}</option>`).join("")}
                </select>
              </td>
              <td>${fmtDate(o.createdAt)}</td>
            </tr>`).join("")}
        </tbody>
      </table>
    </div>`;

  box.querySelectorAll("[data-order-status]").forEach((sel) =>
    sel.addEventListener("change", async () => {
      await Repo.updateOrderStatus(sel.dataset.orderStatus, sel.value);
      toast("وضعیت سفارش به‌روزرسانی شد", "success");
      panelOrders(box);
    }));
}

/* ---------- مدیریت صفحه اصلی ---------- */
async function panelHome(box) {
  const [slides, banners] = await Promise.all([Repo.slides(), Repo.banners()]);
  box.innerHTML = `
    <div class="ap-title" style="font-size:20px;font-weight:800">مدیریت صفحه اصلی</div>
    <div class="ap-sub">متن و پیوند اسلایدها و بنرها را بدون تغییر کد ویرایش کنید</div>

    <h3 style="font-size:15px;font-weight:700;margin:14px 0 10px">اسلایدر قهرمان</h3>
    ${slides.map((s) => `
      <div class="co-panel" style="margin-bottom:12px;padding:16px">
        <div class="flex g12 aic fwrap">
          <img src="${s.image}" alt="" style="width:110px;height:56px;object-fit:cover;border-radius:8px" />
          <b class="fs-sm">${escapeHtml(s.kicker || "")}</b>
          <span class="grow"></span>
          <button class="btn btn-soft btn-sm" data-edit-slide="${s.id}">${icon("edit", "", 14)} ویرایش</button>
        </div>
      </div>`).join("")}

    <h3 style="font-size:15px;font-weight:700;margin:20px 0 10px">بنرهای تبلیغاتی</h3>
    ${banners.map((b) => `
      <div class="co-panel" style="margin-bottom:12px;padding:16px">
        <div class="flex g12 aic fwrap">
          <img src="${b.image}" alt="" style="width:110px;height:56px;object-fit:cover;border-radius:8px" />
          <span>
            <b class="fs-sm">${escapeHtml(b.title)}</b><br>
            <span class="fs-xs text-muted">محل نمایش: ${b.placement}</span>
          </span>
          <span class="grow"></span>
          <button class="btn btn-soft btn-sm" data-edit-banner="${b.id}">${icon("edit", "", 14)} ویرایش</button>
        </div>
      </div>`).join("")}`;

  box.querySelectorAll("[data-edit-slide]").forEach((b) => b.addEventListener("click", () => {
    const s = slides.find((x) => x.id === b.dataset.editSlide);
    bannerForm(s, "slide");
  }));
  box.querySelectorAll("[data-edit-banner]").forEach((b) => b.addEventListener("click", () => {
    const b2 = banners.find((x) => x.id === b.dataset.editBanner);
    bannerForm(b2, "banner");
  }));
}

function bannerForm(item, kind) {
  const save = kind === "slide" ? Repo.adminUpdateSlide : Repo.adminUpdateBanner;
  const modal = openModal(`
    ${modalHeadHtml(kind === "slide" ? "ویرایش اسلاید" : "ویرایش بنر")}
    <form class="modal-body" id="bn-form" style="display:flex;flex-direction:column;gap:13px">
      <div class="field"><label>تیتر کوچک (kicker)</label><input class="input" name="kicker" value="${escapeHtml(item.kicker || "")}" /></div>
      <div class="field"><label>عنوان</label><input class="input" name="title" value="${escapeHtml(item.title || "")}" /></div>
      <div class="field"><label>زیرعنوان</label><textarea class="textarea" name="sub" style="min-height:60px">${escapeHtml(item.sub || "")}</textarea></div>
      <div class="form-grid">
        <div class="field"><label>متن دکمه</label><input class="input" name="ctaLabel" value="${escapeHtml(item.cta?.label || "")}" /></div>
        <div class="field"><label>لینک دکمه</label><input class="input" name="ctaHref" dir="ltr" value="${escapeHtml(item.cta?.href || item.href || "")}" /></div>
      </div>
      <div class="modal-foot" style="padding:14px 0 0">
        <button class="btn btn-primary" type="submit">${icon("check")} ذخیره</button>
        <button class="btn btn-ghost" type="button" data-modal-close>انصراف</button>
      </div>
    </form>`);

  modal.querySelector("#bn-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const patch = {
      kicker: String(fd.get("kicker")),
      title: String(fd.get("title")),
      sub: String(fd.get("sub")),
      cta: { label: String(fd.get("ctaLabel")), href: String(fd.get("ctaHref")) },
      href: String(fd.get("ctaHref")),
    };
    await save(item.id, patch);
    closeModal();
    toast("تغییرات ذخیره شد؛ صفحه اصلی را ببینید", "success");
  });
}

/* ---------- تخفیف‌ها ---------- */
async function panelCoupons(box) {
  const coupons = await Repo.coupons();
  box.innerHTML = `
    <div class="admin-toolbar">
      <span class="fw-7">کدهای تخفیف</span>
      <span class="grow"></span>
      <button class="btn btn-primary btn-sm" id="add-coupon">${icon("plus", "", 15)} کد جدید</button>
    </div>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>کد</th><th>نوع</th><th>مقدار</th><th>حداقل سفارش</th><th>استفاده</th><th>اعتبار تا</th><th>وضعیت</th><th></th></tr></thead>
        <tbody>
          ${coupons.map((c) => `
            <tr>
              <td dir="ltr" style="text-align:right"><b>${escapeHtml(c.code)}</b><br><span class="fs-xs text-muted">${escapeHtml(c.title || "")}</span></td>
              <td>${c.type === "percent" ? "درصدی" : "مبلغ ثابت"}</td>
              <td>${c.type === "percent" ? `${toFa(c.value)}٪` : fmtPrice(c.value)}</td>
              <td>${c.minAmount ? fmtPrice(c.minAmount) : "—"}</td>
              <td>${toFa(c.used || 0)} از ${toFa(c.maxUses || "∞")}</td>
              <td>${c.endsAt ? fmtDate(c.endsAt) : "—"}</td>
              <td>${c.active ? `<span class="chip chip-success">فعال</span>` : `<span class="chip">غیرفعال</span>`}</td>
              <td>
                <button class="btn btn-ghost btn-sm" data-toggle-coupon="${c.code}">${c.active ? "غیرفعال" : "فعال"}</button>
                <button class="btn btn-danger-soft btn-sm" data-del-coupon="${c.code}">${icon("trash", "", 14)}</button>
              </td>
            </tr>`).join("")}
        </tbody>
      </table>
    </div>`;

  box.querySelector("#add-coupon").addEventListener("click", () => couponForm(null));
  box.querySelectorAll("[data-toggle-coupon]").forEach((b) => b.addEventListener("click", async () => {
    const c = coupons.find((x) => x.code === b.dataset.toggleCoupon);
    await Repo.adminUpsertCoupon({ ...c, active: !c.active });
    toast("وضعیت کد تغییر کرد", "success");
    panelCoupons(box);
  }));
  box.querySelectorAll("[data-del-coupon]").forEach((b) => b.addEventListener("click", async () => {
    if (!confirm("این کد تخفیف حذف شود؟")) return;
    await Repo.adminDeleteCoupon(b.dataset.delCoupon);
    toast("کد حذف شد", "info");
    panelCoupons(box);
  }));
}

function couponForm(c) {
  const modal = openModal(`
    ${modalHeadHtml(c ? "ویرایش کد تخفیف" : "کد تخفیف جدید")}
    <form class="modal-body" id="cp-form" style="display:flex;flex-direction:column;gap:13px">
      <div class="form-grid">
        <div class="field"><label>کد (لاتین) <span class="req">*</span></label>
          <input class="input" name="code" dir="ltr" required value="${escapeHtml(c?.code || "")}" placeholder="GOLD20" /></div>
        <div class="field"><label>عنوان</label><input class="input" name="title" value="${escapeHtml(c?.title || "")}" /></div>
        <div class="field"><label>نوع</label>
          <select class="select" name="type">
            <option value="percent" ${c?.type === "percent" ? "selected" : ""}>درصدی</option>
            <option value="fixed" ${c?.type === "fixed" ? "selected" : ""}>مبلغ ثابت</option>
          </select></div>
        <div class="field"><label>مقدار <span class="req">*</span></label>
          <input class="input" name="value" inputmode="numeric" required value="${c?.value ?? ""}" /></div>
        <div class="field"><label>حداقل سفارش (تومان)</label>
          <input class="input" name="minAmount" inputmode="numeric" value="${c?.minAmount ?? ""}" /></div>
        <div class="field"><label>سقف تخفیف (تومان)</label>
          <input class="input" name="maxDiscount" inputmode="numeric" value="${c?.maxDiscount ?? ""}" /></div>
        <div class="field"><label>شروع اعتبار</label><input class="input" name="startsAt" type="date" value="${c?.startsAt?.slice(0, 10) || ""}" /></div>
        <div class="field"><label>پایان اعتبار</label><input class="input" name="endsAt" type="date" value="${c?.endsAt?.slice(0, 10) || ""}" /></div>
        <div class="field"><label>حداکثر استفاده</label><input class="input" name="maxUses" inputmode="numeric" value="${c?.maxUses ?? 100}" /></div>
        <div class="field"><label>محدوده</label>
          <select class="select" name="scope">
            <option value="all" ${(!c || c.scope === "all") ? "selected" : ""}>همه‌ی محصولات</option>
            <option value="categories" ${c?.scope === "categories" ? "selected" : ""}>دسته‌بندی خاص</option>
          </select></div>
      </div>
      <div class="field"><label>دسته‌بندی‌های مشمول (اسلاگ، با کاما)</label>
        <input class="input" name="scopeCategories" dir="ltr" value="${escapeHtml((c?.scopeCategories || []).join(", "))}" placeholder="beauty, home-kitchen" /></div>
      <div class="modal-foot" style="padding:14px 0 0">
        <button class="btn btn-primary" type="submit">${icon("check")} ذخیره</button>
        <button class="btn btn-ghost" type="button" data-modal-close>انصراف</button>
      </div>
    </form>`);

  modal.querySelector("#cp-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const num = (k) => (fd.get(k) ? Number(String(fd.get(k)).replace(/[^\d]/g, "")) : null);
    const code = String(fd.get("code")).trim().toUpperCase();
    if (!code) return;
    await Repo.adminUpsertCoupon({
      code,
      title: String(fd.get("title")),
      type: fd.get("type"),
      value: num("value") || 0,
      minAmount: num("minAmount"),
      maxDiscount: num("maxDiscount"),
      startsAt: fd.get("startsAt") || null,
      endsAt: fd.get("endsAt") || null,
      maxUses: num("maxUses") || 100,
      used: c?.used || 0,
      scope: fd.get("scope"),
      scopeCategories: String(fd.get("scopeCategories")).split(",").map((s) => s.trim()).filter(Boolean),
      active: c?.active ?? true,
    });
    closeModal();
    toast("کد تخفیف ذخیره شد", "success");
    location.reload();
  });
}

/* ---------- کاربران ---------- */
async function panelUsers(box) {
  const users = await Repo.users();
  box.innerHTML = `
    <div class="ap-title" style="font-size:20px;font-weight:800">کاربران</div>
    <div class="ap-sub">${toFa(users.length)} حساب کاربری</div>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th>کاربر</th><th>ایمیل</th><th>نقش</th><th>سفارش‌ها</th><th>کیف پول</th><th>وضعیت</th><th></th></tr></thead>
        <tbody>
          ${users.map((u) => `
            <tr>
              <td><b>${escapeHtml(u.name)}</b></td>
              <td dir="ltr" style="text-align:right">${escapeHtml(u.email)}</td>
              <td>${u.role === "admin" ? `<span class="chip chip-brand">مدیر</span>` : "کاربر"}</td>
              <td>${toFa(u.ordersCount || 0)}</td>
              <td>${fmtPrice(u.wallet || 0)}</td>
              <td>${u.status === "blocked" ? `<span class="chip chip-sale">مسدود</span>` : `<span class="chip chip-success">فعال</span>`}</td>
              <td>${u.role === "admin" ? "—" : `<button class="btn btn-${u.status === "blocked" ? "soft" : "danger-soft"} btn-sm" data-user-status="${escapeHtml(u.email)}" data-next="${u.status === "blocked" ? "active" : "blocked"}">${u.status === "blocked" ? "رفع مسدودی" : "مسدودسازی"}</button>`}</td>
            </tr>`).join("")}
        </tbody>
      </table>
    </div>`;

  box.querySelectorAll("[data-user-status]").forEach((b) => b.addEventListener("click", async () => {
    await Repo.adminSetUserStatus(b.dataset.userStatus, b.dataset.next);
    toast(b.dataset.next === "blocked" ? "کاربر مسدود شد" : "دسترسی کاربر فعال شد", "success");
    panelUsers(box);
  }));
}

/* ---------- مقالات ---------- */
async function panelArticles(box) {
  const articles = await Repo.articles();
  box.innerHTML = `
    <div class="admin-toolbar">
      <span class="fw-7">مقالات مجله</span>
      <span class="grow"></span>
      <button class="btn btn-primary btn-sm" id="add-article">${icon("plus", "", 15)} مقاله جدید</button>
    </div>
    <div class="table-wrap">
      <table class="data-table">
        <thead><tr><th></th><th>عنوان</th><th>دسته</th><th>نویسنده</th><th>تاریخ</th><th></th></tr></thead>
        <tbody>
          ${articles.map((a) => `
            <tr>
              <td><img class="mini-img" style="width:64px;height:44px" src="${a.image}" alt="" /></td>
              <td style="max-width:300px"><b>${escapeHtml(a.title)}</b></td>
              <td>${escapeHtml(a.category)}</td>
              <td>${escapeHtml(a.author)}</td>
              <td>${fmtDate(a.date)}</td>
              <td>
                <button class="btn btn-ghost btn-sm" data-edit-article="${a.slug}">${icon("edit", "", 14)}</button>
                <button class="btn btn-danger-soft btn-sm" data-del-article="${a.slug}">${icon("trash", "", 14)}</button>
              </td>
            </tr>`).join("")}
        </tbody>
      </table>
    </div>`;

  box.querySelector("#add-article").addEventListener("click", () => articleForm(null));
  box.querySelectorAll("[data-edit-article]").forEach((b) => b.addEventListener("click", () =>
    articleForm(articles.find((x) => x.slug === b.dataset.editArticle))));
  box.querySelectorAll("[data-del-article]").forEach((b) => b.addEventListener("click", async () => {
    if (!confirm("این مقاله حذف شود؟")) return;
    await Repo.adminDeleteArticle(b.dataset.delArticle);
    toast("مقاله حذف شد", "info");
    panelArticles(box);
  }));
}

function articleForm(a) {
  const isNew = !a;
  const modal = openModal(`
    ${modalHeadHtml(isNew ? "مقاله جدید" : "ویرایش مقاله")}
    <form class="modal-body" id="art-form" style="display:flex;flex-direction:column;gap:13px">
      <div class="field"><label>عنوان <span class="req">*</span></label><input class="input" name="title" required value="${escapeHtml(a?.title || "")}" /></div>
      <div class="form-grid">
        <div class="field"><label>دسته</label><input class="input" name="category" value="${escapeHtml(a?.category || "مجله آرورا")}" /></div>
        <div class="field"><label>نویسنده</label><input class="input" name="author" value="${escapeHtml(a?.author || "تیم محتوا آرورا")}" /></div>
        <div class="field"><label>تاریخ</label><input class="input" name="date" type="date" value="${a?.date || new Date().toISOString().slice(0, 10)}" /></div>
        <div class="field"><label>دقیقه مطالعه</label><input class="input" name="readMin" inputmode="numeric" value="${a?.readMin || 4}" /></div>
      </div>
      <div class="field"><label>تصویر (مسیر فایل)</label><input class="input" name="image" dir="ltr" value="${escapeHtml(a?.image || "assets/img/blog/blog-1.jpg")}" /></div>
      <div class="field"><label>چکیده</label><textarea class="textarea" name="excerpt" style="min-height:60px">${escapeHtml(a?.excerpt || "")}</textarea></div>
      <div class="field"><label>متن مقاله (HTML ساده)</label><textarea class="textarea" name="content" style="min-height:130px">${escapeHtml(a?.content || "")}</textarea></div>
      <div class="modal-foot" style="padding:14px 0 0">
        <button class="btn btn-primary" type="submit">${icon("check")} ذخیره</button>
        <button class="btn btn-ghost" type="button" data-modal-close>انصراف</button>
      </div>
    </form>`, { wide: true });

  modal.querySelector("#art-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const article = {
      slug: a?.slug || slugify(String(fd.get("title"))) || uid("art"),
      title: String(fd.get("title")),
      category: String(fd.get("category")),
      author: String(fd.get("author")),
      date: String(fd.get("date")),
      readMin: Number(fd.get("readMin")) || 4,
      image: String(fd.get("image")),
      excerpt: String(fd.get("excerpt")),
      content: String(fd.get("content")),
    };
    await Repo.adminUpsertArticle(article, isNew);
    closeModal();
    toast("مقاله ذخیره شد", "success");
    location.reload();
  });
}

/* ---------- تنظیمات سایت ---------- */
function panelSettings(box) {
  const s = topbarSettings.get();
  box.innerHTML = `
    <div class="ap-title" style="font-size:20px;font-weight:800">تنظیمات سایت</div>
    <div class="ap-sub">نوار اعلان بالای هدر را مدیریت کنید</div>
    <div class="co-panel" style="max-width:640px">
      <label class="check" style="margin-bottom:14px">
        <input type="checkbox" id="tb-enabled" ${s.enabled ? "checked" : ""} /> نمایش نوار اعلان در همه‌ی صفحات
      </label>
      <div class="field"><label>پیام‌های نوار اعلان (هر خط یک پیام — چرخشی نمایش داده می‌شوند)</label>
        <textarea class="textarea" id="tb-messages" style="min-height:110px">${escapeHtml(s.messages.join("\n"))}</textarea></div>
      <button class="btn btn-primary" id="tb-save" style="margin-top:14px">${icon("check")} ذخیره‌ی تنظیمات</button>
    </div>`;

  box.querySelector("#tb-save").addEventListener("click", () => {
    const enabled = box.querySelector("#tb-enabled").checked;
    const messages = box.querySelector("#tb-messages").value.split("\n").map((x) => x.trim()).filter(Boolean);
    topbarSettings.set({ enabled, messages: messages.length ? messages : s.messages });
    toast("تنظیمات ذخیره شد — برای مشاهده، صفحه را رفرش کنید", "success");
  });
}

/* ============================================================ */
async function boot() {
  await mountLayout();
  const user = session.get();
  const wrap = document.getElementById("admin-wrap");

  if (!user || user.role !== "admin") {
    wrap.innerHTML = gateHtml();
    document.title = "پنل مدیریت | آرورا";
    return;
  }

  const paint = async () => {
    wrap.innerHTML = `${navHtml()}<div class="admin-panel" id="admin-panel"></div>`;
    const box = document.getElementById("admin-panel");
    wrap.querySelectorAll("[data-adm-tab]").forEach((b) => b.addEventListener("click", () => {
      tab = b.dataset.admTab;
      history.replaceState(null, "", `admin.html?tab=${tab}`);
      paint();
    }));
    wrap.querySelector("[data-adm-logout]")?.addEventListener("click", () => {
      session.logout();
      location.href = "index.html";
    });

    if (tab === "dashboard") await panelDashboard(box);
    else if (tab === "products") await panelProducts(box);
    else if (tab === "orders") await panelOrders(box);
    else if (tab === "home") await panelHome(box);
    else if (tab === "coupons") await panelCoupons(box);
    else if (tab === "users") await panelUsers(box);
    else if (tab === "articles") await panelArticles(box);
    else panelSettings(box);
  };

  await paint();
  document.title = "پنل مدیریت | آرورا";
}

boot();