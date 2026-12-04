/* ============================================================
   آرورا — صفحه اصلی
   اسلایدر، کاشی دسته‌بندی، پیشنهاد شگفت‌انگیز با شمارش معکوس،
   کاروسل‌های محصول، بنرها، برندها و مجله
   ============================================================ */
import { mountLayout } from "../components/layout.js";
import { Repo } from "../data/repository.js";
import { heroSliderHtml, bindHeroSlider } from "../components/hero-slider.js";
import { carouselHtml, bindCarousels } from "../components/carousel.js";
import { productCardHtml } from "../components/product-card.js";
import { bindProductCards } from "../components/product-card.js";
import { icon } from "../core/icons.js";
import { toFa, escapeHtml } from "../core/utils.js";
import { skeletonCards } from "../components/ui.js";

async function boot() {
  await mountLayout();

  const app = document.getElementById("home");
  app.innerHTML = `<div class="section" style="margin-top:18px">${skeletonCards(4)}</div>`;

  const [slides, cats, banners, deals, newest, best, featuredBrands, articles, beautyProds] = await Promise.all([
    Repo.slides(),
    Repo.categories(),
    Repo.banners(),
    Repo.featured("deal", 10),
    Repo.featured("new", 10),
    Repo.featured("best", 10),
    Repo.brands(),
    Repo.articles(),
    Repo.list({ cat: "beauty", perPage: 8 }),
  ]);

  const banner = (id) => banners.find((b) => b.id === id);
  const bnBeauty = banner("bn1");
  const bnKitchen = banner("bn2");
  const bnHome = banner("bn3");

  const sectionHead = (title, href, linkLabel = "مشاهده همه") => `
    <div class="section-head">
      <h2 class="section-title"><span class="bar"></span>${title}</h2>
      <a class="section-link" href="${href}">${linkLabel} ${icon("arrow-left")}</a>
    </div>`;

  const bannerHtml = (b, cls = "") => b ? `
    <a class="promo-banner ${b.theme === "dark" ? "on-dark" : ""} ${cls}" href="${b.href}">
      <img class="bg" src="${b.image}" alt="" loading="lazy" />
      <span class="pb-content">
        <span class="pb-kicker">${escapeHtml(b.kicker)}</span>
        <h3 class="pb-title">${escapeHtml(b.title)}</h3>
        <p class="pb-sub">${escapeHtml(b.sub || "")}</p>
        <span class="btn btn-primary pb-btn">${escapeHtml(b.cta.label)} ${icon("arrow-left", "", 15)}</span>
      </span>
    </a>` : "";

  app.innerHTML = `
    <!-- اسلایدر -->
    <section class="section" style="margin-top:18px" aria-label="پیشنهادهای ویژه">
      ${heroSliderHtml(slides)}
    </section>

    <!-- دسته‌بندی‌های تصویری -->
    <section class="section" aria-label="دسته‌بندی‌ها">
      <div class="cat-tiles">
        ${cats.map((c) => `
          <a class="cat-tile" href="shop.html?cat=${c.slug}">
            <span class="ct-img"><img src="assets/img/categories/${c.image}" alt="${escapeHtml(c.name)}" loading="lazy" width="600" height="600" /></span>
            <span class="ct-name">${escapeHtml(c.name)}</span>
          </a>`).join("")}
      </div>
    </section>

    <!-- پیشنهاد شگفت‌انگیز -->
    <section class="section" aria-label="پیشنهاد شگفت‌انگیز">
      <div class="section-head">
        <h2 class="section-title"><span class="bar"></span>پیشنهاد شگفت‌انگیز
          <span class="countdown" data-countdown aria-label="زمان باقی‌مانده"></span>
        </h2>
        <a class="section-link" href="shop.html?sort=discount">همه‌ی تخفیف‌ها ${icon("arrow-left")}</a>
      </div>
      ${carouselHtml("car-deals", deals.map((p) => productCardHtml(p)).join(""))}
    </section>

    ${bannerHtml(bnBeauty, "section")}

    <!-- جدیدترین‌ها -->
    <section class="section" aria-label="جدیدترین محصولات">
      ${sectionHead("جدیدترین محصولات", "shop.html?sort=newest")}
      ${carouselHtml("car-new", newest.map((p) => productCardHtml(p)).join(""))}
    </section>

    <!-- بنر خانه -->
    ${bannerHtml(bnHome, "section")}

    <!-- پرفروش‌ترین‌ها -->
    <section class="section" aria-label="پرفروش‌ترین محصولات">
      ${sectionHead("پرفروش‌ترین‌های آرورا", "shop.html?sort=bestseller")}
      ${carouselHtml("car-best", best.map((p) => productCardHtml(p)).join(""))}
    </section>

    ${bannerHtml(bnKitchen, "section")}

    <!-- محصولات آرایشی -->
    <section class="section" aria-label="آرایشی و بهداشتی">
      ${sectionHead("آرایشی و بهداشتی", "shop.html?cat=beauty")}
      ${carouselHtml("car-beauty", beautyProds.items.map((p) => productCardHtml(p)).join(""))}
    </section>

    <!-- برندهای منتخب -->
    <section class="section" aria-label="برندهای منتخب">
      ${sectionHead("برندهای منتخب", "brands.html", "همه‌ی برندها")}
      <div class="brands-grid">
        ${featuredBrands.slice(0, 12).map((b) => `
          <a class="brand-tile" href="brand.html?id=${b.id}">
            <span class="b-name">${escapeHtml(b.name)}</span>
            <span class="b-count">${toFa(b.count)} کالا</span>
          </a>`).join("")}
      </div>
    </section>

    <!-- مجله -->
    <section class="section" aria-label="مجله آرورا">
      <div class="section-head">
        <h2 class="section-title"><span class="bar"></span>مجله آرورا
          <span class="chip chip-brand">AURORA JOURNAL</span>
        </h2>
        <a class="section-link" href="blog.html">همه‌ی مقاله‌ها ${icon("arrow-left")}</a>
      </div>
      <div class="journal-grid">
        ${articles.slice(0, 3).map((a) => `
          <a class="article-card" href="article.html?slug=${a.slug}">
            <span class="ac-img"><img src="${a.image}" alt="${escapeHtml(a.title)}" loading="lazy" /></span>
            <span class="ac-body">
              <span class="ac-cat">${escapeHtml(a.category)}</span>
              <h3 class="ac-title">${escapeHtml(a.title)}</h3>
              <p class="ac-excerpt">${escapeHtml(a.excerpt)}</p>
              <span class="ac-meta"><span>${escapeHtml(a.author)}</span><span>${toFa(a.readMin)} دقیقه مطالعه</span></span>
            </span>
          </a>`).join("")}
      </div>
    </section>`;

  bindHeroSlider(app);
  bindCarousels(app);
  bindProductCards(app);

  /* شمارش معکوس پایان روز */
  const cd = app.querySelector("[data-countdown]");
  const tick = () => {
    const now = new Date();
    const end = new Date(now); end.setHours(23, 59, 59, 999);
    let diff = Math.max(0, end - now);
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    const pad = (n) => String(n).padStart(2, "0");
    cd.innerHTML = `
      <span class="cd-box">${toFa(pad(h))}</span><span class="cd-sep">:</span>
      <span class="cd-box">${toFa(pad(m))}</span><span class="cd-sep">:</span>
      <span class="cd-box">${toFa(pad(s))}</span>`;
  };
  tick();
  setInterval(tick, 1000);

  document.title = "آرورا | فروشگاه اینترنتی مد، زیبایی و خانه — خریدی خوش‌سلیقه";
}

boot();