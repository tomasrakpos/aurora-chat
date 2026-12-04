/* ============================================================
   آرورا — سبد خرید
   ============================================================ */
import { mountLayout } from "../components/layout.js";
import { Repo } from "../data/repository.js";
import { cart, wishlist, couponState, refreshBadges } from "../core/shop-state.js";
import { cartTotals, validateCoupon, FREE_SHIPPING_THRESHOLD } from "../core/cart-math.js";
import { toast } from "../core/toast.js";
import { icon } from "../core/icons.js";
import { fmtPrice, fmtPriceNum, toFa, escapeHtml } from "../core/utils.js";
import { breadcrumbHtml, emptyStateHtml } from "../components/ui.js";

async function render() {
  const wrap = document.getElementById("cart-wrap");
  const lines = cart.items();

  if (!lines.length) {
    wrap.innerHTML = emptyStateHtml({
      iconName: "bag",
      title: "سبد خرید شما خالی است",
      sub: "با گشتی در فروشگاه، کالاهای دلخواه‌تان را اینجا بچینید.",
      action: { label: "شروع خرید", href: "shop.html" },
    });
    return;
  }

  const products = await Promise.all(lines.map((l) => Repo.productById(l.productId)));
  const rows = lines.map((l, i) => ({ line: l, product: products[i] })).filter((r) => r.product);

  const itemsForMath = rows.map((r) => ({ productId: r.product.id, price: r.product.price, qty: r.line.qty, category: r.product.cat }));
  const applied = couponState.get();
  const totals = cartTotals(itemsForMath, { coupon: applied, shipping: "express" });

  wrap.innerHTML = `
  ${breadcrumbHtml([{ label: "خانه", href: "index.html" }, { label: "سبد خرید" }])}
  <h1 class="section-title" style="margin:6px 0 18px"><span class="bar"></span>سبد خرید <span class="chip chip-brand">${toFa(totals.count)} کالا</span></h1>

  <div class="cart-layout">
    <div class="cart-list">
      ${rows.map(({ line, product: p }) => `
        <div class="cart-item" data-line="${line.key}">
          <a href="product.html?id=${encodeURIComponent(p.id)}"><img class="ci-img" src="assets/img/products/${p.img}" alt="${escapeHtml(p.title)}" loading="lazy" /></a>
          <div class="ci-info">
            <a class="ci-name" href="product.html?id=${encodeURIComponent(p.id)}">${escapeHtml(p.title)}</a>
            <div class="ci-variant">
              ${line.variant?.size ? `<span>سایز: ${escapeHtml(line.variant.size)}</span>` : ""}
              ${line.variant?.color ? `<span>رنگ: ${escapeHtml(line.variant.color)}</span>` : ""}
              <span>فروشنده: ${escapeHtml(p.brandName)}</span>
            </div>
            <div class="ci-unit">قیمت واحد: ${fmtPrice(p.price)}</div>
            <div class="flex g12 aic" style="margin-top:10px">
              <span class="stepper">
                <button data-dec aria-label="کاهش">${icon("minus", "", 14)}</button>
                <input type="text" value="${toFa(line.qty)}" readonly aria-label="تعداد" />
                <button data-inc aria-label="افزایش">${icon("plus", "", 14)}</button>
              </span>
              <button class="ci-remove" data-wish>${icon("heart")} انتقال به علاقه‌مندی</button>
              <button class="ci-remove" data-remove>${icon("trash")} حذف</button>
            </div>
          </div>
          <div class="ci-side">
            <span class="ci-price">
              ${fmtPriceNum(p.price * line.qty)} <small>تومان</small>
              ${p.oldPrice ? `<span class="old">${fmtPriceNum(p.oldPrice * line.qty)}</span>` : ""}
            </span>
          </div>
        </div>`).join("")}
    </div>

    <aside class="summary-card">
      <div class="sc-title">خلاصه سفارش</div>

      <div class="free-ship-hint">
        ${totals.subtotal >= FREE_SHIPPING_THRESHOLD
          ? `${icon("truck", "", 13)} تبریک! ارسال این سفارش <b>رایگان</b> است.`
          : `با ${fmtPrice(FREE_SHIPPING_THRESHOLD - totals.subtotal)} خرید دیگر، <b>ارسال رایگان</b> بگیرید.`}
      </div>

      <div class="coupon-row">
        <input class="input" id="coupon-input" placeholder="کد تخفیف…" value="${escapeHtml(applied?.code || "")}" />
        <button class="btn btn-outline" id="coupon-apply">اعمال</button>
      </div>
      ${applied ? `<div class="applied-coupon"><span>${icon("check-circle", "", 15)} کد «${escapeHtml(applied.code)}» اعمال شد</span><button id="coupon-remove">حذف</button></div>` : ""}

      <div class="sum-row"><span>جمع کالاها</span><span>${fmtPrice(totals.subtotal)}</span></div>
      ${totals.discount ? `<div class="sum-row"><span>تخفیف کد</span><span class="discount-val">${toFa("−")} ${fmtPrice(totals.discount)}</span></div>` : ""}
      <div class="sum-row"><span>هزینه ارسال (برآورد)</span><span>${totals.shipping ? fmtPrice(totals.shipping) : "رایگان"}</span></div>
      <div class="sum-row total"><span>جمع قابل پرداخت</span><span>${fmtPrice(totals.total)}</span></div>

      <a class="btn btn-primary btn-lg btn-block" href="checkout.html" style="margin-top:16px">ادامه فرآیند خرید ${icon("arrow-left")}</a>
      <a class="btn btn-ghost btn-block" href="shop.html" style="margin-top:8px">مشاهده‌ی فروشگاه</a>
    </aside>
  </div>`;

  /* ---------- رویدادها ---------- */
  wrap.querySelectorAll(".cart-item").forEach((el) => {
    const key = el.dataset.line;
    const row = rows.find((r) => r.line.key === key);
    if (!row) return;

    el.querySelector("[data-inc]")?.addEventListener("click", () => {
      if (row.line.qty >= Math.min(20, row.product.stock || 20)) return toast("حداکثر تعداد مجاز", "error");
      cart.setQty(key, row.line.qty + 1);
      render();
    });
    el.querySelector("[data-dec]")?.addEventListener("click", () => {
      cart.setQty(key, row.line.qty - 1);
      render();
    });
    el.querySelector("[data-remove]")?.addEventListener("click", () => {
      cart.remove(key);
      toast("کالا از سبد حذف شد", "info");
      render();
    });
    el.querySelector("[data-wish]")?.addEventListener("click", () => {
      wishlist.toggle(row.product.id);
      cart.remove(key);
      toast("کالا به علاقه‌مندی‌ها منتقل شد", "success");
      render();
    });
  });

  const couponInput = document.getElementById("coupon-input");
  document.getElementById("coupon-apply")?.addEventListener("click", async () => {
    const res = validateCoupon(await Repo.coupons(), couponInput.value, itemsForMath);
    if (!res.ok) return toast(res.reason, "error");
    couponState.set(res.coupon);
    toast(`کد «${res.coupon.code}» اعمال شد`, "success");
    render();
  });
  document.getElementById("coupon-remove")?.addEventListener("click", () => {
    couponState.clear();
    render();
  });

  refreshBadges(document);
}

async function boot() {
  await mountLayout();
  await render();
  document.title = "سبد خرید | آرورا";
}

boot();