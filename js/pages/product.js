/* ============================================================
   آرورا — صفحه جزئیات محصول
   گالری + زوم + لایت‌باکس، واریانت‌ها، خرید، مشخصات، نظرات،
   نوار خرید چسبان و JSON-LD برای SEO
   ============================================================ */
import { mountLayout } from "../components/layout.js";
import { Repo } from "../data/repository.js";
import { cart, wishlist, compare, recentlyViewed } from "../core/shop-state.js";
import { toast } from "../core/toast.js";
import { icon } from "../core/icons.js";
import { fmtPriceNum, fmtPrice, toFa, escapeHtml, discountPercent } from "../core/utils.js";
import { breadcrumbHtml, starsHtml, openLightbox, copyText } from "../components/ui.js";
import { carouselHtml, bindCarousels } from "../components/carousel.js";
import { productCardHtml, bindProductCards } from "../components/product-card.js";
import { reviewSummaryHtml, reviewListHtml, reviewFormHtml, bindReviewForm } from "../components/reviews.js";

let product = null;
let variant = {};
let qty = 1;

function sku(p) {
  return `AR-${p.id.replace(/[^a-z0-9]/gi, "").slice(0, 6).toUpperCase()}-${String(p.price).slice(0, 3)}`;
}

async function boot() {
  await mountLayout();
  const params = new URLSearchParams(location.search);
  const id = params.get("id");
  const main = document.getElementById("main");

  if (!id) return notFound(main);
  product = await Repo.productById(id);
  if (!product) return notFound(main);

  recentlyViewed.push(product.id);
  variant = {};
  qty = 1;

  const cat = await Repo.categoryBySlug(product.cat);
  const [stats, related] = await Promise.all([
    Repo.reviewStats(product.id),
    Repo.related(product.id, 10),
  ]);

  document.title = `${product.title} | ${product.brandName} — آرورا`;
  setMeta(product);
  injectJsonLd(product, stats);

  const wished = wishlist.has(product.id);
  const compared = compare.has(product.id);
  const sizes = product.attrs?.size || [];
  const colors = product.attrs?.color || [];

  main.innerHTML = `
  ${breadcrumbHtml([
    { label: "خانه", href: "index.html" },
    { label: "فروشگاه", href: "shop.html" },
    { label: cat?.name || "محصولات", href: `shop.html?cat=${product.cat}` },
    { label: product.title },
  ])}

  <div class="pdp-layout">
    <!-- گالری -->
    <div class="pdp-gallery">
      <div class="pdp-main-img" id="main-img" title="کلیک برای مشاهده‌ی بزرگ">
        <img src="assets/img/products/${product.images[0]}" alt="${escapeHtml(product.title)}" id="gallery-main" width="800" height="1000" />
        <span class="zoom-hint">${icon("zoom")} مشاهده‌ی بزرگ</span>
        ${product.off > 0 ? `<span class="ribbon-discount">${toFa(product.off)}٪</span>` : ""}
      </div>
      <div class="pdp-thumbs">
        ${product.images.map((img, i) => `
          <button data-thumb="${i}" class="${i === 0 ? "active" : ""}" aria-label="تصویر ${toFa(i + 1)}">
            <img src="assets/img/products/${img}" alt="" loading="lazy" />
          </button>`).join("")}
      </div>
    </div>

    <!-- اطلاعات -->
    <div class="pdp-info">
      <h1>${escapeHtml(product.title)}</h1>

      <div class="pdp-brand-row">
        <a class="chip chip-brand" href="brand.html?id=${product.brand}">${icon("award", "", 13)} ${escapeHtml(product.brandName)}</a>
        <span class="pdp-code">کد کالا: ${sku(product)}</span>
        ${product.inStock
          ? `<span class="chip chip-success">${icon("check-circle", "", 13)} موجود</span>`
          : `<span class="chip" style="background:var(--danger-soft);color:var(--danger)">ناموجود</span>`}
        ${product.isNew ? `<span class="chip chip-gold">جدید</span>` : ""}
      </div>

      <div class="pdp-rating-row">
        ${starsHtml(stats.avg || 0, "big")}
        <span>${stats.count ? `${toFa(stats.avg)} از ${toFa(stats.count)} دیدگاه` : "بدون دیدگاه"}</span>
        <a href="#reviews">ارسال دیدگاه</a>
      </div>

      <div class="pdp-price-box">
        <div class="pdp-price-row">
          <span class="pdp-price">${fmtPriceNum(product.price)}<small>تومان</small></span>
          ${product.oldPrice ? `
            <span class="pdp-old">${fmtPriceNum(product.oldPrice)}</span>
            <span class="pdp-off-chip">${toFa(product.off)}٪−</span>` : ""}
        </div>
        ${product.coupon ? `
          <div class="pdp-coupon-line">
            ${icon("tag")}
            <span>با کد <b dir="ltr">${escapeHtml(product.coupon.code)}</b> به مبلغ ${fmtPrice(product.coupon.amount)} همراه خرید این کالا تخفیف بگیرید.</span>
            <button class="btn btn-sm btn-gold" id="copy-coupon" style="margin-inline-start:auto">کپی کد</button>
          </div>` : ""}
      </div>

      ${sizes.length ? `
      <div class="pdp-variants">
        <div class="variant-group">
          <div class="vg-label">سایز <span class="sel" data-size-label>${variant.size ? `— ${escapeHtml(variant.size)}` : ""}</span></div>
          <div class="vg-options" id="size-opts">
            ${sizes.map((s) => `<button class="vg-opt" data-size="${escapeHtml(s)}">${escapeHtml(s)}</button>`).join("")}
          </div>
        </div>
      </div>` : ""}

      ${colors.length ? `
      <div class="pdp-variants" style="margin-top:${sizes.length ? "16px" : "18px"}">
        <div class="variant-group">
          <div class="vg-label">رنگ <span class="sel" data-color-label>${variant.color ? `— ${escapeHtml(variant.color)}` : ""}</span></div>
          <div class="vg-options" id="color-opts">
            ${colors.map((c) => `<button class="vg-opt color" style="background:${c.hex}" data-color="${escapeHtml(c.name)}" title="${escapeHtml(c.name)}" aria-label="${escapeHtml(c.name)}"></button>`).join("")}
          </div>
        </div>
      </div>` : ""}

      <div class="pdp-buy-row">
        <div class="stepper">
          <button data-qty="-" aria-label="کاهش">${icon("minus", "", 15)}</button>
          <input type="number" id="qty-input" value="1" min="1" max="${Math.min(20, product.stock || 20)}" aria-label="تعداد" />
          <button data-qty="+" aria-label="افزایش">${icon("plus", "", 15)}</button>
        </div>
        <button class="btn btn-primary btn-lg btn-add" id="add-cart" ${product.inStock ? "" : "disabled"}>
          ${icon("bag")} ${product.inStock ? "افزودن به سبد خرید" : "ناموجود"}
        </button>
        <button class="pdp-wish-btn ${wished ? "wished" : ""}" id="wish-btn" aria-label="علاقه‌مندی">${icon("heart")}</button>
        <button class="pdp-wish-btn ${compared ? "wished" : ""}" id="compare-btn" aria-label="مقایسه" title="افزودن به مقایسه">${icon("compare")}</button>
      </div>

      <div class="pdp-assure">
        <span class="as-line">${icon("truck")} ارسال با <b>پست پیشتاز</b> — تحویل ۲ تا ۴ روز کاری</span>
        <span class="as-line">${icon("shield")} ضمانت <b>اصالت کالا</b> و فاکتور رسمی</span>
        <span class="as-line">${icon("refresh")} ۷ روز ضمانت بازگشت کالا</span>
      </div>

      <div class="pdp-share-row">
        <button id="share-link">${icon("share")} کپی لینک کالا</button>
        <a href="blog.html">${icon("file-text")} راهنمای خرید از مجله</a>
      </div>
    </div>
  </div>

  <!-- نوار مزایا -->
  <div class="pdp-features">
    <div class="pdp-feature"><span class="ic">${icon("shield")}</span><span><span class="t">ضمانت اصالت</span><br><span class="s">یا بازگشت وجه</span></span></div>
    <div class="pdp-feature"><span class="ic">${icon("truck")}</span><span><span class="t">ارسال سریع</span><br><span class="s">و رایگان بالای ۲ میلیون</span></span></div>
    <div class="pdp-feature"><span class="ic">${icon("card")}</span><span><span class="t">پرداخت امن</span><br><span class="s">درگاه معتبر بانکی</span></span></div>
    <div class="pdp-feature"><span class="ic">${icon("headset")}</span><span><span class="t">پشتیبانی</span><br><span class="s">۷ روز هفته</span></span></div>
  </div>

  <!-- محصولات مرتبط -->
  <section class="section" aria-label="کالاهای مرتبط">
    <div class="section-head">
      <h2 class="section-title"><span class="bar"></span>کالاهای مرتبط</h2>
      <a class="section-link" href="shop.html?cat=${product.cat}">مشاهده همه ${icon("arrow-left")}</a>
    </div>
    ${carouselHtml("car-related", related.map((p) => productCardHtml(p)).join(""))}
  </section>

  <!-- مشخصات -->
  <section class="section" id="specs" aria-label="مشخصات محصول">
    <div class="section-head"><h2 class="section-title"><span class="bar"></span>مشخصات محصول</h2></div>
    <div class="specs-table">
      ${specRow("برند", product.brandName)}
      ${specRow("کد کالا", sku(product))}
      ${specRow("دسته‌بندی", `${cat?.name || ""}${product.sub ? " — " + (cat?.subs.find((s) => s.slug === product.sub)?.name || "") : ""}`)}
      ${specRow("نوع", cat?.subs.find((s) => s.slug === product.sub)?.name || "محصول آرورا")}
      ${product.attrs?.material ? specRow("جنس", product.attrs.material) : ""}
      ${product.attrs?.color ? specRow("رنگ‌بندی", product.attrs.color.map((c) => c.name).join("، ")) : ""}
      ${product.attrs?.size ? specRow("سایزهای موجود", product.attrs.size.join("، ")) : ""}
      ${product.attrs?.pattern ? specRow("طرح", product.attrs.pattern) : ""}
      ${product.attrs?.season ? specRow("مناسب فصل", product.attrs.season) : ""}
      ${specRow("وضعیت موجودی", product.inStock ? `موجود (${toFa(product.stock)} عدد)` : "ناموجود")}
      ${specRow("توضیحات", product.desc || "—")}
    </div>
  </section>

  <!-- نظرات -->
  <section class="section" id="reviews" aria-label="نظرات کاربران">
    <div class="section-head">
      <h2 class="section-title"><span class="bar"></span>نظرات کاربران</h2>
      <span class="chip">${toFa(stats.count)} دیدگاه</span>
    </div>
    <div id="review-summary">${reviewSummaryHtml(stats)}</div>
    <div class="reviews-layout" style="margin-top:16px">
      <div id="review-form-slot">${reviewFormHtml(product.id)}</div>
      <div id="review-list">${reviewListHtml(await Repo.reviews(product.id))}</div>
    </div>
  </section>

  <!-- نوار خرید چسبان -->
  <div class="sticky-buy" id="sticky-buy">
    <div class="container sb-inner">
      <img src="assets/img/products/${product.images[0]}" alt="" />
      <span>
        <span class="sb-name">${escapeHtml(product.title)}</span><br>
        <span class="sb-price">${fmtPriceNum(product.price)} <small>تومان</small></span>
      </span>
      <span class="sb-actions">
        <button class="btn btn-outline btn-sm" id="sticky-wish" aria-label="علاقه‌مندی">${icon("heart")}</button>
        <button class="btn btn-primary" id="sticky-add">${icon("bag")} خرید</button>
      </span>
    </div>
  </div>`;

  bindCarousels(main);
  bindProductCards(main);

  /* ---------- گالری ---------- */
  const galleryImgs = product.images.map((i) => `assets/img/products/${i}`);
  document.querySelectorAll("[data-thumb]").forEach((b) => {
    b.addEventListener("click", () => {
      document.querySelectorAll("[data-thumb]").forEach((x) => x.classList.remove("active"));
      b.classList.add("active");
      document.getElementById("gallery-main").src = galleryImgs[Number(b.dataset.thumb)];
    });
  });
  document.getElementById("main-img").addEventListener("click", () => {
    const active = document.querySelector("[data-thumb].active");
    openLightbox(galleryImgs, active ? Number(active.dataset.thumb) : 0);
  });

  /* زوم هاور (دسکتاپ) */
  const mainImgEl = document.getElementById("gallery-main");
  const imgBox = document.getElementById("main-img");
  imgBox.addEventListener("mousemove", (e) => {
    const r = imgBox.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 100;
    const y = ((e.clientY - r.top) / r.height) * 100;
    mainImgEl.style.transformOrigin = `${x}% ${y}%`;
    mainImgEl.style.transform = "scale(1.55)";
  });
  imgBox.addEventListener("mouseleave", () => { mainImgEl.style.transform = ""; });

  /* ---------- واریانت‌ها ---------- */
  document.querySelectorAll("[data-size]").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll("[data-size]").forEach((x) => x.classList.remove("selected"));
    b.classList.add("selected");
    variant.size = b.dataset.size;
    document.querySelector("[data-size-label]").textContent = `— ${variant.size}`;
  }));
  document.querySelectorAll("[data-color]").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll("[data-color]").forEach((x) => x.classList.remove("selected"));
    b.classList.add("selected");
    variant.color = b.dataset.color;
    document.querySelector("[data-color-label]").textContent = `— ${variant.color}`;
  }));

  /* ---------- تعداد ---------- */
  const qtyInput = document.getElementById("qty-input");
  main.querySelectorAll("[data-qty]").forEach((b) => b.addEventListener("click", () => {
    const max = Math.min(20, product.stock || 20);
    qty = Math.max(1, Math.min(max, qty + (b.dataset.qty === "+" ? 1 : -1)));
    qtyInput.value = toFa(qty);
  }));
  qtyInput.addEventListener("change", () => {
    qty = Math.max(1, Math.min(Math.min(20, product.stock || 20), parseInt(qtyInput.value, 10) || 1));
    qtyInput.value = toFa(qty);
  });

  /* ---------- خرید ---------- */
  const doAdd = () => {
    if (sizes.length && !variant.size) { toast("لطفاً سایز را انتخاب کنید", "error"); return; }
    if (colors.length && !variant.color) { toast("لطفاً رنگ را انتخاب کنید", "error"); return; }
    cart.add(product.id, qty, { ...variant });
    toast(`${toFa(qty)} عدد «${product.title}» به سبد اضافه شد`, "success");
  };
  document.getElementById("add-cart")?.addEventListener("click", doAdd);
  document.getElementById("sticky-add")?.addEventListener("click", doAdd);

  /* علاقه‌مندی/مقایسه */
  const wishBtn = document.getElementById("wish-btn");
  const toggleWish = () => {
    const { on } = wishlist.toggle(product.id);
    wishBtn.classList.toggle("wished", on);
    document.getElementById("sticky-wish")?.classList.toggle("wished", on);
    toast(on ? "به علاقه‌مندی‌ها اضافه شد" : "از علاقه‌مندی‌ها حذف شد", on ? "success" : "info");
  };
  wishBtn.addEventListener("click", toggleWish);
  document.getElementById("sticky-wish")?.addEventListener("click", toggleWish);

  const cmpBtn = document.getElementById("compare-btn");
  cmpBtn.addEventListener("click", () => {
    const { on, limit } = compare.toggle(product.id);
    if (limit) toast("حداکثر ۴ کالا را می‌توانید مقایسه کنید", "error");
    else {
      cmpBtn.classList.toggle("wished", on);
      toast(on ? "به مقایسه اضافه شد" : "از مقایسه حذف شد", on ? "success" : "info");
    }
  });

  /* کد تخفیف و لینک */
  document.getElementById("copy-coupon")?.addEventListener("click", async () => {
    const ok = await copyText(product.coupon.code);
    toast(ok ? `کد «${product.coupon.code}» کپی شد` : "کپی ممکن نشد", ok ? "success" : "error");
  });
  document.getElementById("share-link").addEventListener("click", async () => {
    const ok = await copyText(location.href);
    toast(ok ? "لینک کالا کپی شد" : "کپی لینک ممکن نشد", ok ? "success" : "error");
  });

  /* نوار چسبان */
  const sticky = document.getElementById("sticky-buy");
  const addBtn = document.getElementById("add-cart");
  const io = new IntersectionObserver(([entry]) => {
    sticky.classList.toggle("show", !entry.isIntersecting && product.inStock);
  }, { threshold: 0 });
  io.observe(addBtn);

  /* ---------- نظرات ---------- */
  bindReviewForm(document.getElementById("review-form-slot"), product.id, async () => {
    const [stats2, list] = await Promise.all([Repo.reviewStats(product.id), Repo.reviews(product.id)]);
    document.getElementById("review-summary").innerHTML = reviewSummaryHtml(stats2);
    document.getElementById("review-list").innerHTML = reviewListHtml(list);
  });
}

function specRow(k, v) {
  return `<div class="sp-row"><div class="sp-key">${k}</div><div class="sp-val">${escapeHtml(String(v ?? "—"))}</div></div>`;
}

function notFound(main) {
  document.title = "محصول پیدا نشد | آرورا";
  main.innerHTML = `
    <div class="notfound">
      <div class="nf-code">۴۰۴</div>
      <h1>این محصول پیدا نشد</h1>
      <p>ممکن است حذف شده باشد یا نشانی اشتباه باشد.</p>
      <a class="btn btn-primary" href="shop.html" style="margin-top:18px">مشاهده‌ی فروشگاه</a>
    </div>`;
}

function setMeta(p) {
  let el = document.querySelector('meta[name="description"]');
  if (!el) { el = document.createElement("meta"); el.name = "description"; document.head.appendChild(el); }
  el.content = p.desc || p.title;
  const og = (prop, content) => {
    let m = document.querySelector(`meta[property="${prop}"]`);
    if (!m) { m = document.createElement("meta"); m.setAttribute("property", prop); document.head.appendChild(m); }
    m.content = content;
  };
  og("og:title", p.title);
  og("og:description", p.desc || "");
  og("og:image", new URL(`assets/img/products/${p.images[0]}`, location.href).href);
  og("og:type", "product");
}

function injectJsonLd(p, stats) {
  const script = document.createElement("script");
  script.type = "application/ld+json";
  script.textContent = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.title,
    image: `assets/img/products/${p.images[0]}`,
    description: p.desc,
    brand: { "@type": "Brand", name: p.brandName },
    sku: sku(p),
    offers: {
      "@type": "Offer",
      price: p.price,
      priceCurrency: "IRR",
      availability: p.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    },
    ...(stats.count ? { aggregateRating: { "@type": "AggregateRating", ratingValue: stats.avg, reviewCount: stats.count } } : {}),
  });
  document.head.appendChild(script);
}

boot();