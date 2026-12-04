/* ============================================================
   آرورا — کارت محصول
   ساخت HTML کارت + اتصال رویدادها (سبد، علاقه‌مندی، مقایسه،
   مشاهده‌ی سریع، کپی کد تخفیف)
   ============================================================ */
import { icon } from "../core/icons.js";
import { fmtPriceNum, fmtPrice, discountPercent, toFa, escapeHtml } from "../core/utils.js";
import { cart, wishlist, compare } from "../core/shop-state.js";
import { toast } from "../core/toast.js";
import { openModal, modalHeadHtml, starsHtml } from "./ui.js";

/**
 * @param {object} p محصول (از Repo)
 * @param {object} opts {quickAdd:bool, showCoupon:bool}
 */
export function productCardHtml(p, opts = {}) {
  const { quickAdd = true, showCoupon = true } = opts;
  const wished = wishlist.has(p.id);
  const hasAlt = p.imgAlt && p.imgAlt !== p.img;

  const ribbon = p.off > 0
    ? `<span class="ribbon-discount">${toFa(p.off)}٪</span>`
    : "";
  const newBadge = p.isNew && !p.off
    ? `<span class="badge-new">جدید</span>`
    : p.isNew
      ? `<span class="badge-new">جدید</span>`
      : "";

  const coupon = showCoupon && p.coupon
    ? `<button class="pc-coupon" data-copy-coupon="${escapeHtml(p.coupon.code)}" title="کلیک برای کپی کد">
         ${icon("tag")} کد ${fmtPriceNum(p.coupon.amount)} تومانی — کپی کد
       </button>`
    : "";

  return `
  <article class="product-card" data-product="${p.id}">
    <a class="pc-media ${hasAlt ? "" : "no-alt"}" href="product.html?id=${encodeURIComponent(p.id)}" aria-label="${escapeHtml(p.title)}">
      ${ribbon}${newBadge}
      <img class="main" src="assets/img/products/${p.img}" alt="${escapeHtml(p.title)}" loading="lazy" width="800" height="1000" />
      ${hasAlt ? `<img class="alt" src="assets/img/products/${p.imgAlt}" alt="" loading="lazy" width="800" height="1000" />` : ""}
      <span class="pc-actions">
        <button type="button" data-act="wish" class="${wished ? "wished" : ""}" aria-label="افزودن به علاقه‌مندی" title="علاقه‌مندی">
          ${icon("heart")}
        </button>
        <button type="button" data-act="compare" aria-label="افزودن به مقایسه" title="مقایسه">
          ${icon("compare")}
        </button>
        <button type="button" data-act="quick" aria-label="مشاهده‌ی سریع" title="مشاهده‌ی سریع">
          ${icon("eye")}
        </button>
      </span>
      ${quickAdd ? `<button type="button" class="pc-quickadd" data-act="add">${icon("bag")} افزودن سریع به سبد</button>` : ""}
    </a>
    <div class="pc-body">
      <a class="pc-name" href="product.html?id=${encodeURIComponent(p.id)}">${escapeHtml(p.title)}</a>
      <span class="pc-brand">${escapeHtml(p.brandName || "")}</span>
      ${coupon}
      <div class="pc-prices">
        <span class="pc-price">${fmtPriceNum(p.price)}<small>تومان</small></span>
        ${p.oldPrice ? `<span class="pc-old">${fmtPriceNum(p.oldPrice)}</span><span class="pc-off">${toFa(discountPercent(p.oldPrice, p.price))}٪−</span>` : ""}
      </div>
    </div>
  </article>`;
}

/** اتصال رویدادهای کارت‌های داخل container */
export function bindProductCards(container, { onAdd } = {}) {
  container.addEventListener("click", async (e) => {
    const card = e.target.closest("[data-product]");
    if (!card) return;
    const id = card.dataset.product;

    /* کپی کد تخفیف */
    const copyBtn = e.target.closest("[data-copy-coupon]");
    if (copyBtn) {
      e.preventDefault();
      e.stopPropagation();
      const { copyText } = await import("./ui.js");
      const ok = await copyText(copyBtn.dataset.copyCoupon);
      toast(ok ? `کد تخفیف «${copyBtn.dataset.copyCoupon}» کپی شد` : "کپی کد ممکن نشد", ok ? "success" : "error");
      return;
    }

    const actBtn = e.target.closest("[data-act]");
    if (!actBtn) return;
    e.preventDefault();
    e.stopPropagation();
    const act = actBtn.dataset.act;

    if (act === "add") {
      addToCartSimple(id);
      onAdd?.(id);
    }

    if (act === "wish") {
      const { on } = wishlist.toggle(id);
      actBtn.classList.toggle("wished", on);
      toast(on ? "به علاقه‌مندی‌ها اضافه شد" : "از علاقه‌مندی‌ها حذف شد", on ? "success" : "info");
    }

    if (act === "compare") {
      const { on, limit } = compare.toggle(id);
      if (limit) toast("حداکثر ۴ کالا را می‌توانید مقایسه کنید", "error");
      else toast(on ? "به فهرست مقایسه اضافه شد" : "از مقایسه حذف شد", on ? "success" : "info");
    }

    if (act === "quick") {
      openQuickView(id);
    }
  });
}

/* افزودن ساده (بدون واریانت) به سبد */
export function addToCartSimple(productId, qty = 1) {
  import("../data/repository.js").then(({ Repo }) => {
    Repo.productById(productId).then((p) => {
      if (!p) return;
      if (!p.inStock) { toast("این کالا موجود نیست", "error"); return; }
      cart.add(productId, qty, {});
      toast(`«${p.title}» به سبد خرید اضافه شد`, "success");
    });
  });
}

/* مودال مشاهده‌ی سریع */
async function openQuickView(id) {
  const { Repo } = await import("../data/repository.js");
  const p = await Repo.productById(id);
  if (!p) return;

  const sizeOpts = (p.attrs?.size || []).map((s) => `<button class="vg-opt" data-size="${escapeHtml(s)}">${escapeHtml(s)}</button>`).join("");
  const colorOpts = (p.attrs?.color || []).map((c) => `<button class="vg-opt color" style="background:${c.hex}" data-color="${escapeHtml(c.name)}" title="${escapeHtml(c.name)}"></button>`).join("");

  const modal = openModal(`
    ${modalHeadHtml("مشاهده‌ی سریع")}
    <div class="modal-body" style="display:grid;grid-template-columns:200px 1fr;gap:20px">
      <img src="assets/img/products/${p.img}" alt="${escapeHtml(p.title)}" style="width:100%;border-radius:12px;aspect-ratio:4/5;object-fit:cover;background:var(--bg-soft)" />
      <div>
        <div class="pc-brand">${escapeHtml(p.brandName || "")}</div>
        <h3 style="font-size:16px;font-weight:700;margin:6px 0 10px;line-height:1.9">${escapeHtml(p.title)}</h3>
        ${starsHtml(4.5)} <span class="fs-xs text-muted">(${toFa(p.sold)} فروش)</span>
        <p class="fs-sm text-2" style="margin:10px 0">${escapeHtml(p.desc || "")}</p>
        ${sizeOpts ? `<div class="variant-group" style="margin-bottom:10px"><div class="vg-label">سایز</div><div class="vg-options">${sizeOpts}</div></div>` : ""}
        ${colorOpts ? `<div class="variant-group" style="margin-bottom:14px"><div class="vg-label">رنگ</div><div class="vg-options">${colorOpts}</div></div>` : ""}
        <div class="pc-prices" style="margin-bottom:14px">
          <span class="pc-price" style="font-size:20px">${fmtPrice(p.price)}</span>
          ${p.oldPrice ? `<span class="pc-old">${fmtPrice(p.oldPrice)}</span>` : ""}
        </div>
        <div class="flex g8">
          <button class="btn btn-primary" id="qv-add">${icon("bag")} افزودن به سبد</button>
          <a class="btn btn-outline" href="product.html?id=${encodeURIComponent(p.id)}">صفحه کالا</a>
        </div>
      </div>
    </div>`, { wide: true });

  let variant = {};
  modal.querySelectorAll("[data-size]").forEach((b) => b.addEventListener("click", () => {
    modal.querySelectorAll("[data-size]").forEach((x) => x.classList.remove("selected"));
    b.classList.add("selected");
    variant.size = b.dataset.size;
  }));
  modal.querySelectorAll("[data-color]").forEach((b) => b.addEventListener("click", () => {
    modal.querySelectorAll("[data-color]").forEach((x) => x.classList.remove("selected"));
    b.classList.add("selected");
    variant.color = b.dataset.color;
  }));

  modal.querySelector("#qv-add").addEventListener("click", () => {
    cart.add(p.id, 1, variant);
    toast(`«${p.title}» به سبد خرید اضافه شد`, "success");
  });
}

/** رندر یک شبکه از محصولات + اتصال رفتارها */
export function renderProductGrid(container, products, opts = {}) {
  container.innerHTML = products.map((p) => productCardHtml(p, opts)).join("");
  if (!container.dataset.bound) {
    bindProductCards(container);
    container.dataset.bound = "1";
  }
}