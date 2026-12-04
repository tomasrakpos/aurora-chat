/* ============================================================
   آرورا — سازنده‌ی صفحات HTML
   همه‌ی صفحات از یک قالب مشترک ساخته می‌شوند (هدر/فوتر توسط
   layout.js تزریق می‌شود و هر صفحه فقط اسکلت خود را دارد).
   اجرا:  node tools/build-pages.mjs
   ============================================================ */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const FAV = "assets/img/logo.svg";

function head({ title, desc, ogImage = "assets/img/hero/hero-1.jpg" }) {
  return `<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>${title}</title>
  <meta name="description" content="${desc}" />
  <meta name="theme-color" content="#96274a" />
  <link rel="icon" type="image/svg+xml" href="${FAV}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="فروشگاه آرورا" />
  <meta property="og:title" content="${title}" />
  <meta property="og:description" content="${desc}" />
  <meta property="og:image" content="${ogImage}" />
  <link rel="preload" href="assets/fonts/vazirmatn-regular.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="stylesheet" href="assets/fonts/vazir.css" />
  <link rel="stylesheet" href="css/tokens.css" />
  <link rel="stylesheet" href="css/base.css" />
  <link rel="stylesheet" href="css/layout.css" />
  <link rel="stylesheet" href="css/components.css" />
  <link rel="stylesheet" href="css/pages.css" />
</head>`;
}

function body({ page = "", main, script }) {
  return `<body data-page="${page}">
  <a class="skip-link" href="#main">پرش به محتوای اصلی</a>
  <div id="site-header"></div>
  <main id="main" class="container">
${main}
  </main>
  <div id="site-footer"></div>
  <noscript><div style="padding:40px;text-align:center">برای استفاده از فروشگاه آرورا جاوااسکریپت را فعال کنید.</div></noscript>
  <script type="module" src="${script}"></script>
</body>
</html>
`;
}

const PAGES = [
  {
    file: "index.html", page: "home", script: "js/pages/home.js",
    title: "آرورا | فروشگاه اینترنتی مد، زیبایی و خانه",
    desc: "خرید آنلاین محصولات مد و پوشاک، لوازم آرایشی و بهداشتی، خانه و آشپزخانه، کیف و کفش و جواهر با قیمت شفاف، اصالت تضمین‌شده و ارسال سریع.",
    main: `    <div id="home"></div>`,
  },
  {
    file: "shop.html", page: "shop", script: "js/pages/shop.js",
    title: "فروشگاه محصولات | آرورا",
    desc: "فهرست محصولات آرورا با فیلتر حرفه‌ای قیمت، اندازه، رنگ، جنس و برند؛ مرتب‌سازی و نمایش شبکه‌ای یا لیستی.",
    main: `    <div id="crumbs" class="crumbs-slot" aria-label="مسیر صفحه"></div>

    <header class="cat-hero" style="margin-top:8px">
      <h1 id="page-title">همه‌ی محصولات</h1>
      <p class="cat-desc" id="page-desc">فروشگاه آرورا؛ محصول اصلی، قیمت شفاف، ارسال سریع.</p>
    </header>

    <div class="listing-layout">
      <aside class="listing-aside" id="filter-aside" aria-label="فیلتر محصولات"></aside>
      <section aria-label="نتایج">
        <div class="listing-toolbar" id="toolbar"></div>
        <div class="active-filters" id="active-chips"></div>
        <div id="grid" class="products-grid" aria-live="polite"></div>
        <nav id="pager" class="pager-slot" aria-label="صفحه‌بندی"></nav>
      </section>
    </div>

    <button class="filter-fab" id="filter-fab" aria-label="باز کردن فیلترها">فیلتر و مرتب‌سازی</button>
    <div class="sheet-backdrop" id="sheet-backdrop"></div>
    <div class="filter-sheet" id="filter-sheet" role="dialog" aria-modal="true" aria-label="فیلترها">
      <div class="fs-head">
        <span class="t">فیلتر محصولات</span>
        <button class="icon-btn" id="sheet-close" aria-label="بستن">✕</button>
      </div>
      <div class="fs-body" id="filter-sheet-body"></div>
      <div class="fs-foot">
        <button class="btn btn-primary grow" id="sheet-apply" type="button">نمایش نتایج</button>
        <button class="btn btn-ghost" id="sheet-clear" type="button">پاک کردن</button>
      </div>
    </div>`,
  },
  {
    file: "product.html", page: "product", script: "js/pages/product.js",
    title: "جزئیات محصول | آرورا",
    desc: "مشخصات کامل، تصاویر، قیمت، نظرات کاربران و امکان خرید سریع.",
    main: `    <div id="product-root"></div>`,
  },
  {
    file: "cart.html", page: "cart", script: "js/pages/cart.js",
    title: "سبد خرید | آرورا",
    desc: "مدیریت اقلام سبد خرید، کد تخفیف و مشاهده جمع سفارش.",
    main: `    <div id="cart-wrap"></div>`,
  },
  {
    file: "checkout.html", page: "checkout", script: "js/pages/checkout.js",
    title: "تسویه و پرداخت | آرورا",
    desc: "تکمیل اطلاعات گیرنده، انتخاب شیوه ارسال و پرداخت امن.",
    main: `    <div id="checkout-wrap"></div>`,
  },
  {
    file: "auth.html", page: "auth", script: "js/pages/auth.js",
    title: "ورود | آرورا",
    desc: "ورود یا ثبت‌نام در حساب کاربری آرورا.",
    main: `    <div id="auth-wrap"></div>`,
  },
  {
    file: "account.html", page: "account", script: "js/pages/account.js",
    title: "حساب کاربری | آرورا",
    desc: "داشبورد کاربری: سفارش‌ها، آدرس‌ها، علاقه‌مندی‌ها، کیف پول و تنظیمات.",
    main: `    <div id="account-wrap"></div>`,
  },
  {
    file: "admin.html", page: "admin", script: "js/pages/admin.js",
    title: "پنل مدیریت | آرورا",
    desc: "مدیریت محصولات، سفارش‌ها، کاربران، بنرها و کدهای تخفیف.",
    main: `    <div id="admin-wrap" class="admin-layout"></div>`,
  },
  {
    file: "categories.html", page: "categories", script: "js/pages/misc.js",
    title: "همه‌ی دسته‌بندی‌ها | آرورا",
    desc: "مرور دسته‌بندی‌های فروشگاه آرورا از مد و پوشاک تا خانه و آشپزخانه.",
    main: `    <div id="page-root"></div>`,
  },
  {
    file: "brands.html", page: "brands", script: "js/pages/misc.js",
    title: "برندها | آرورا",
    desc: "برندهای معتبر همکار با آرورا.",
    main: `    <div id="page-root"></div>`,
  },
  {
    file: "brand.html", page: "brand", script: "js/pages/misc.js",
    title: "برند | آرورا",
    desc: "صفحه‌ی برند و فهرست محصولات آن.",
    main: `    <div id="page-root"></div>`,
  },
  {
    file: "search.html", page: "search", script: "js/pages/misc.js",
    title: "جستجو | آرورا",
    desc: "جستجو در میان محصولات آرورا.",
    main: `    <div id="page-root"></div>`,
  },
  {
    file: "wishlist.html", page: "wishlist", script: "js/pages/misc.js",
    title: "علاقه‌مندی‌ها | آرورا",
    desc: "کالاهای نشان‌شده برای خرید بعدی.",
    main: `    <div id="page-root"></div>`,
  },
  {
    file: "compare.html", page: "compare", script: "js/pages/misc.js",
    title: "مقایسه کالاها | آرورا",
    desc: "مقایسه‌ی مشخصات چند کالا در یک نگاه.",
    main: `    <div id="page-root"></div>`,
  },
  {
    file: "blog.html", page: "blog", script: "js/pages/misc.js",
    title: "مجله آرورا | آرورا",
    desc: "مقالات خرید، سبک زندگی و ترندها.",
    main: `    <div id="page-root"></div>`,
  },
  {
    file: "article.html", page: "article", script: "js/pages/misc.js",
    title: "مقاله | آرورا",
    desc: "مقاله‌ی مجله آرورا.",
    main: `    <div id="page-root"></div>`,
  },
  {
    file: "contact.html", page: "contact", script: "js/pages/misc.js",
    title: "تماس با ما | آرورا",
    desc: "راه‌های ارتباط با پشتیبانی آرورا.",
    main: `    <div id="page-root"></div>`,
  },
  {
    file: "about.html", page: "about", script: "js/pages/misc.js",
    title: "درباره ما | آرورا",
    desc: "داستان آرورا و تعهد ما به تجربه‌ی خرید.",
    main: `    <div id="page-root"></div>`,
  },
  {
    file: "faq.html", page: "faq", script: "js/pages/misc.js",
    title: "سؤالات متداول | آرورا",
    desc: "پاسخ پرسش‌های پرتکرار درباره ارسال، بازگشت و پرداخت.",
    main: `    <div id="page-root"></div>`,
  },
  {
    file: "terms.html", page: "terms", script: "js/pages/misc.js",
    title: "قوانین و مقررات | آرورا",
    desc: "شرایط استفاده از فروشگاه آرورا.",
    main: `    <div id="page-root"></div>`,
  },
  {
    file: "track.html", page: "track", script: "js/pages/misc.js",
    title: "پیگیری سفارش | آرورا",
    desc: "پیگیری وضعیت سفارش با کد رهگیری.",
    main: `    <div id="page-root"></div>`,
  },
  {
    file: "404.html", page: "404", script: "js/pages/misc.js",
    title: "صفحه پیدا نشد | آرورا",
    desc: "نشانی درخواستی در آرورا وجود ندارد.",
    main: `    <div id="page-root"></div>`,
  },
];

for (const p of PAGES) {
  const html = head({ title: p.title, desc: p.desc }) + body({ page: p.page, main: p.main, script: p.script }) + "\n";
  writeFileSync(join(root, p.file), html);
  console.log("✓", p.file);
}
console.log(`\n${PAGES.length} pages generated.`);