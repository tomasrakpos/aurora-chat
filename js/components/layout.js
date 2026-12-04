/* ============================================================
   آرورا — هدر، فوتر و کشوهای سراسری
   همه‌ی صفحات این ماژول را import می‌کنند؛ هدر/فوتر یکپارچه
   از یک جای واحد رندر می‌شود (بدون تکرار در HTML صفحات).
   ============================================================ */
import { icon } from "../core/icons.js";
import { toFa, debounce, escapeHtml, fmtPriceNum } from "../core/utils.js";
import { cart, wishlist, compare, session, topbarSettings, refreshBadges, on } from "../core/shop-state.js";
import { Repo } from "../data/repository.js";
import { toast } from "../core/toast.js";

const state = {
  categories: [],
  openMega: null,
  topbarTimer: null,
  topbarIndex: 0,
};

/* ============================================================
   هدر
   ============================================================ */
function topbarHtml() {
  const s = topbarSettings.get();
  if (!s.enabled || !s.messages?.length) return "";
  return `
  <div class="topbar" data-topbar>
    <span class="topbar-msg">${escapeHtml(s.messages[0])}</span>
    <button class="topbar-close" aria-label="بستن نوار اعلان">${icon("x", "", 14)}</button>
  </div>`;
}

function headerHtml() {
  const user = session.get();
  const catCount = state.categories.length;

  const authArea = user
    ? `<a class="user-chip" href="account.html" title="حساب کاربری">
        <span class="avatar">${escapeHtml(user.name?.[0] || "؟")}</span>
        <span class="u-name">${escapeHtml(user.name || "")}</span>
      </a>`
    : `<nav class="auth-links" aria-label="ورود و ثبت‌نام">
        <a href="auth.html?mode=login">ورود</a>
        <span class="sep">|</span>
        <a href="auth.html?mode=register">ثبت‌نام</a>
      </nav>`;

  return `
  ${topbarHtml()}
  <div class="header-main container">
    <a class="logo" href="index.html" aria-label="آرورا — صفحه اصلی">
      <img src="assets/img/logo.svg" alt="آرورا" width="220" height="64" />
    </a>

    <div class="header-search" data-search>
      <div class="search-box">
        ${icon("search", "", 18)}
        <input type="search" placeholder="جستجو برای محصول، برند یا دسته‌بندی…" aria-label="جستجو" data-search-input autocomplete="off" />
        <button class="search-clear" aria-label="پاک کردن جستجو" data-search-clear>${icon("x", "", 14)}</button>
      </div>
      <div class="search-suggest hide" data-search-suggest></div>
    </div>

    <div class="header-actions">
      <a class="club-chip" href="account.html?tab=wallet" title="باشگاه مشتریان آرورا">
        ${icon("sparkle")} <span>باشگاه آرورا</span>
      </a>
      ${authArea}
      <a class="hact" href="wishlist.html" aria-label="علاقه‌مندی‌ها">
        ${icon("heart")}<span class="label">علاقه‌مندی</span>
        <span class="badge hide" data-badge="wishlist">0</span>
      </a>
      <a class="hact wish" href="compare.html" aria-label="مقایسه کالاها">
        ${icon("compare")}<span class="label">مقایسه</span>
        <span class="badge hide" data-badge="compare">0</span>
      </a>
      <a class="hact" href="cart.html" aria-label="سبد خرید">
        ${icon("bag")}<span class="label">سبد خرید</span>
        <span class="badge hide" data-badge="cart">0</span>
      </a>
      <button class="hact" data-open-drawer aria-label="منوی کاربر">
        ${icon("menu")}<span class="label">منو</span>
      </button>
    </div>
  </div>

  <nav class="cat-nav" aria-label="دسته‌بندی‌ها">
    <div class="cat-nav-inner container">
      <a class="nav-all" href="categories.html">${icon("grid", "", 17)} همه‌ی دسته‌بندی‌ها</a>
      ${state.categories.map((c) => `
        <span class="nav-item" data-cat="${c.slug}">
          <a class="nav-link" href="shop.html?cat=${c.slug}">${escapeHtml(c.name)} ${icon("chevron-down")}</a>
        </span>`).join("")}
      <a class="nav-promo" href="shop.html?sort=discount">${icon("percent", "", 15)} تخفیف‌های امروز</a>
    </div>
    <div class="mega" data-mega></div>
  </nav>`;
}

/* ---------- مگامنو ---------- */
function megaHtml(catSlug) {
  const cat = state.categories.find((c) => c.slug === catSlug);
  if (!cat) return "";
  const others = state.categories.filter((c) => c.slug !== catSlug).slice(0, 8);
  return `
  <div class="mega-inner container">
    <div class="mega-cats">
      ${others.map((c) => `<a href="shop.html?cat=${c.slug}">${escapeHtml(c.name)} ${icon("chevron-left", "", 13)}</a>`).join("")}
    </div>
    <div class="mega-subs">
      <span class="sub-head">${escapeHtml(cat.name)}</span>
      ${cat.subs.map((s) => `<a href="shop.html?cat=${cat.slug}&sub=${s.slug}">${escapeHtml(s.name)}</a>`).join("")}
      <span class="sub-head">لینک‌های سریع</span>
      <a href="shop.html?cat=${cat.slug}&sort=newest">جدیدترین‌ها</a>
      <a href="shop.html?cat=${cat.slug}&sort=bestseller">پرفروش‌ترین‌ها</a>
      <a href="shop.html?cat=${cat.slug}&sort=discount">بیشترین تخفیف</a>
      <a href="shop.html?cat=${cat.slug}">مشاهده‌ی همه‌ی کالاها</a>
    </div>
    <a class="mega-card" href="shop.html?cat=${cat.slug}">
      <img class="bg" src="assets/img/categories/${cat.image}" alt="" loading="lazy" />
      <span class="mc-title">${escapeHtml(cat.name)}</span>
      <span class="mc-sub">${escapeHtml(cat.desc || "")}</span>
      <span class="mc-btn">خرید کنید ${icon("arrow-left", "", 13)}</span>
    </a>
  </div>`;
}

function bindMega() {
  const mega = document.querySelector("[data-mega]");
  if (!mega) return;
  const items = document.querySelectorAll(".cat-nav .nav-item");

  const open = (slug) => {
    state.openMega = slug;
    mega.innerHTML = megaHtml(slug);
    mega.classList.add("open");
    items.forEach((i) => i.classList.toggle("open", i.dataset.cat === slug));
  };
  const close = () => {
    state.openMega = null;
    mega.classList.remove("open");
    items.forEach((i) => i.classList.remove("open"));
  };

  items.forEach((item) => {
    item.addEventListener("mouseenter", () => open(item.dataset.cat));
    item.addEventListener("focusin", () => open(item.dataset.cat));
  });
  const nav = document.querySelector(".cat-nav");
  nav.addEventListener("mouseleave", close);

  /* بستن با اسکرول */
  window.addEventListener("scroll", () => {
    if (state.openMega) close();
  }, { passive: true });
}

/* ---------- جستجوی زنده ---------- */
function bindSearch() {
  const wrap = document.querySelector("[data-search]");
  if (!wrap) return;
  const input = wrap.querySelector("[data-search-input]");
  const box = wrap.querySelector(".search-box");
  const panel = wrap.querySelector("[data-search-suggest]");
  const clear = wrap.querySelector("[data-search-clear]");

  const hide = () => panel.classList.add("hide");
  const show = () => panel.classList.remove("hide");

  const doSearch = debounce(async (q) => {
    if (q.trim().length < 2) { hide(); return; }
    const res = await Repo.searchSuggest(q);
    const hasAny = res.products.length || res.categories.length || res.brands.length;
    if (!hasAny) {
      panel.innerHTML = `<div class="sg-empty">نتیجه‌ای برای «${escapeHtml(q)}» پیدا نشد. <a href="search.html?q=${encodeURIComponent(q)}" style="color:var(--brand-600)">جستجوی کامل</a></div>`;
      show();
      return;
    }
    panel.innerHTML = `
      ${res.categories.length || res.brands.length ? `
        <div class="sg-head">دسته‌بندی و برند</div>
        ${res.categories.map((c) => `<a class="sg-item" href="shop.html?cat=${c.slug}">${icon("grid", "", 16)}<span><span class="sg-name">${escapeHtml(c.name)}</span><br><span class="sg-meta">دسته‌بندی</span></span></a>`).join("")}
        ${res.brands.map((b) => `<a class="sg-item" href="brands.html#${b.id}">${icon("award", "", 16)}<span><span class="sg-name">${escapeHtml(b.name)}</span><br><span class="sg-meta">برند</span></span></a>`).join("")}
      ` : ""}
      ${res.products.length ? `
        <div class="sg-head">محصولات</div>
        ${res.products.map((p) => `
          <a class="sg-item" href="product.html?id=${encodeURIComponent(p.id)}">
            <img src="assets/img/products/${p.img}" alt="" loading="lazy" />
            <span><span class="sg-name">${escapeHtml(p.title)}</span><br><span class="sg-meta">${escapeHtml(p.brandName || "")}</span></span>
            <span class="sg-price">${fmtPriceNum(p.price)} تومان</span>
          </a>`).join("")}
        <a class="sg-item" href="shop.html?q=${encodeURIComponent(q)}" style="justify-content:center;color:var(--brand-600);font-weight:700">مشاهده‌ی همه‌ی نتایج ${icon("arrow-left", "", 14)}</a>
      ` : ""}`;
    show();
  }, 220);

  input.addEventListener("input", () => {
    box.classList.toggle("has-value", Boolean(input.value));
    doSearch(input.value);
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      hide();
      location.href = `shop.html?q=${encodeURIComponent(input.value.trim())}`;
    }
    if (e.key === "Escape") hide();
  });
  clear.addEventListener("click", () => {
    input.value = "";
    box.classList.remove("has-value");
    hide();
    input.focus();
  });
  document.addEventListener("click", (e) => {
    if (!wrap.contains(e.target)) hide();
  });
}

/* ---------- کشوی موبایل ---------- */
function drawerHtml() {
  const user = session.get();
  return `
  <div class="drawer-backdrop" data-drawer-backdrop></div>
  <aside class="mobile-drawer" data-drawer aria-label="منوی موبایل">
    <div class="md-head">
      <span class="t">منو</span>
      <button data-close-drawer aria-label="بستن منو">${icon("x", "", 20)}</button>
    </div>
    <div class="md-body">
      ${user ? `
        <a class="md-user" href="account.html">
          <span class="avatar">${escapeHtml(user.name?.[0] || "؟")}</span>
          <span><b>${escapeHtml(user.name)}</b><br><span class="fs-xs text-muted">مشاهده‌ی حساب کاربری</span></span>
        </a>` : `
        <div class="md-user">
          <a class="btn btn-primary btn-sm grow" href="auth.html?mode=login" style="text-align:center">ورود</a>
          <a class="btn btn-outline btn-sm grow" href="auth.html?mode=register" style="text-align:center">ثبت‌نام</a>
        </div>`}
      <div class="md-links">
        <a href="index.html">${icon("home")} خانه</a>
        <a href="categories.html">${icon("grid")} همه‌ی دسته‌بندی‌ها</a>
        <a href="brands.html">${icon("award")} برندها</a>
        <a href="shop.html?sort=discount">${icon("percent")} تخفیف‌های ویژه</a>
        <a href="blog.html">${icon("file-text")} مجله آرورا</a>
        <a href="track.html">${icon("package")} پیگیری سفارش</a>
        <a href="cart.html">${icon("bag")} سبد خرید</a>
        <a href="wishlist.html">${icon("heart")} علاقه‌مندی‌ها</a>
        ${user ? `<button class="md-link" data-logout>${icon("logout")} خروج از حساب</button>` : ""}
      </div>
      <div class="md-sec-title">دسته‌بندی‌ها</div>
      <div class="md-cats">
        ${state.categories.map((c) => `<a href="shop.html?cat=${c.slug}">${escapeHtml(c.name)} ${icon("chevron-left")}</a>`).join("")}
      </div>
    </div>
  </aside>`;
}

function bindDrawer() {
  const drawer = document.querySelector("[data-drawer]");
  const backdrop = document.querySelector("[data-drawer-backdrop]");
  if (!drawer) return;
  const open = () => {
    drawer.classList.add("open");
    backdrop.classList.add("open");
    document.body.style.overflow = "hidden";
  };
  const close = () => {
    drawer.classList.remove("open");
    backdrop.classList.remove("open");
    document.body.style.overflow = "";
  };
  document.querySelector("[data-open-drawer]")?.addEventListener("click", open);
  drawer.querySelector("[data-close-drawer]")?.addEventListener("click", close);
  backdrop.addEventListener("click", close);
  drawer.querySelector("[data-logout]")?.addEventListener("click", () => {
    session.logout();
    toast("از حساب کاربری خارج شدید", "info");
    location.href = "index.html";
  });
}

/* ---------- نوار اعلان ---------- */
function bindTopbar() {
  const bar = document.querySelector("[data-topbar]");
  if (!bar) return;
  bar.querySelector(".topbar-close")?.addEventListener("click", () => {
    bar.remove();
  });
  const s = topbarSettings.get();
  if (s.messages.length > 1) {
    state.topbarTimer = setInterval(() => {
      const msg = bar.querySelector(".topbar-msg");
      if (!msg) return clearInterval(state.topbarTimer);
      state.topbarIndex = (state.topbarIndex + 1) % s.messages.length;
      msg.style.opacity = "0";
      setTimeout(() => {
        msg.textContent = s.messages[state.topbarIndex];
        msg.style.opacity = "1";
      }, 250);
    }, 5000);
    bar.querySelector(".topbar-msg").style.transition = "opacity .25s";
  }
}

/* ============================================================
   فوتر
   ============================================================ */
function footerHtml() {
  const site = Repo.site();
  return `
  <footer class="site-footer">
    <div class="container">
      <div class="footer-feats">
        <div class="footer-feat"><span class="ic">${icon("shield")}</span><span><span class="t">ضمانت اصالت کالا</span><br><span class="s">یا بازگشت وجه</span></span></div>
        <div class="footer-feat"><span class="ic">${icon("truck")}</span><span><span class="t">ارسال سریع و رایگان</span><br><span class="s">بالای ۲ میلیون تومان</span></span></div>
        <div class="footer-feat"><span class="ic">${icon("refresh")}</span><span><span class="t">۷ روز ضمانت بازگشت</span><br><span class="s">بدون سؤال</span></span></div>
        <div class="footer-feat"><span class="ic">${icon("headset")}</span><span><span class="t">پشتیبانی ۷/۲۴</span><br><span class="s">پاسخ‌گویی آنلاین</span></span></div>
      </div>

      <div class="footer-main">
        <div class="footer-col footer-about">
          <div class="f-title">${escapeHtml(site.name)} | ${escapeHtml(site.tagline)}</div>
          <img src="assets/img/logo.svg" alt="${escapeHtml(site.name)}" width="180" height="52" style="height:46px" />
          <p>${escapeHtml(site.description)}</p>
          <div class="socials">
            <a href="#" aria-label="اینستاگرام">${icon("instagram")}</a>
            <a href="#" aria-label="تلگرام">${icon("telegram")}</a>
            <a href="#" aria-label="واتس‌اپ">${icon("whatsapp")}</a>
            <a href="#" aria-label="وب‌سایت">${icon("globe")}</a>
          </div>
        </div>
        <div class="footer-col">
          <div class="f-title">درباره ${escapeHtml(site.name)}</div>
          <ul>
            <li><a href="about.html">داستان برند آرورا</a></li>
            <li><a href="contact.html">تماس با ما</a></li>
            <li><a href="blog.html">مجله آرورا</a></li>
            <li><a href="terms.html">قوانین و مقررات</a></li>
            <li><a href="faq.html">سؤالات متداول</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <div class="f-title">خدمات مشتریان</div>
          <ul>
            <li><a href="track.html">پیگیری سفارش</a></li>
            <li><a href="faq.html#return">رویه‌ی بازگشت کالا</a></li>
            <li><a href="faq.html#shipping">رویه‌ی ارسال</a></li>
            <li><a href="account.html?tab=orders">سفارش‌های من</a></li>
            <li><a href="wishlist.html">فهرست علاقه‌مندی‌ها</a></li>
            <li><a href="compare.html">مقایسه کالاها</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <div class="f-title">تماس با ما</div>
          <ul class="f-contact">
            <li>${icon("phone")} <span>تلفن: ${escapeHtml(site.phone)}</span></li>
            <li>${icon("mail")} <span>ایمیل: ${escapeHtml(site.email)}</span></li>
            <li>${icon("map-pin")} <span>${escapeHtml(site.address)}</span></li>
            <li>${icon("clock")} <span>${escapeHtml(site.hours)}</span></li>
          </ul>
        </div>
      </div>

      <div class="footer-trust">
        <span class="t-title">نماد‌های اعتماد:</span>
        <span class="trust-badge">${icon("shield")}<span>نماد اعتماد<br>الکترونیکی</span></span>
        <span class="trust-badge">${icon("award")}<span>سامانه‌ی ثبت<br>اختراعات</span></span>
        <span class="trust-badge">${icon("check-circle")}<span>ضمانت<br>اصالت کالا</span></span>
        <span class="trust-badge">${icon("card")}<span>درگاه امن<br>پرداخت</span></span>
      </div>

      <div class="footer-desc">
        <p><b>درباره‌ی فروشگاه اینترنتی ${escapeHtml(site.name)}:</b>
        ${escapeHtml(site.name)} با هدف ساده‌کردن خرید آنلاین راه‌اندازی شده است؛ ما تلاش می‌کنیم محصول اصلی، قیمت شفاف و ارسال قابل‌اعتماد را در کنار تجربه‌ی خریدی آرام به شما ارائه دهیم.
        تمامی کالاهای عرضه‌شده دارای ضمانت اصالت هستند و در صورت مغایرت، مبلغ به‌صورت کامل بازگردانده می‌شود. پشتیبانی ${escapeHtml(site.name)} در تمام روزهای هفته پاسخ‌گوی شماست.
        </p>
      </div>

      <div class="footer-bottom">
        <span>© ۱۴۰۵ — تمامی حقوق برای فروشگاه ${escapeHtml(site.name)} محفوظ است.</span>
        <span>طراحی‌شده با ❤ برای خریدی خوش‌سلیقه</span>
      </div>
    </div>
  </footer>
  <button class="to-top" data-to-top aria-label="بازگشت به بالا">${icon("arrow-up")}</button>`;
}

function bindFooter() {
  document.querySelector("[data-to-top]")?.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
  const btn = document.querySelector("[data-to-top]");
  if (btn) {
    window.addEventListener("scroll", () => {
      btn.classList.toggle("show", window.scrollY > 600);
    }, { passive: true });
  }
}

/* ============================================================
   Bootstrap
   ============================================================ */
export async function mountLayout({ activeCat = "" } = {}) {
  const headerSlot = document.getElementById("site-header");
  const footerSlot = document.getElementById("site-footer");

  state.categories = await Repo.categories();

  if (headerSlot) {
    headerSlot.innerHTML = headerHtml();
    bindMega();
    bindSearch();
    bindDrawer();
    bindTopbar();

    /* sticky shadow */
    const onScroll = () => headerSlot.classList.toggle("scrolled", window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    /* هایلایت دسته‌ی فعال */
    if (activeCat) {
      headerSlot.querySelector(`.nav-item[data-cat="${activeCat}"] .nav-link`)?.classList.add("active-cat");
    }
  }

  if (footerSlot) {
    footerSlot.innerHTML = footerHtml();
    bindFooter();
  }

  refreshBadges(document);
  on("cart", () => refreshBadges(document));
  on("wishlist", () => refreshBadges(document));
  on("compare", () => refreshBadges(document));
  on("session", () => {
    /* بعد از ورود/خروج، هدر را بازسازی کن */
    if (headerSlot) {
      const user = session.get();
      const authArea = headerSlot.querySelector(".auth-links, .user-chip");
      if (!authArea) return;
      const tmp = document.createElement("div");
      tmp.innerHTML = user
        ? `<a class="user-chip" href="account.html"><span class="avatar">${escapeHtml(user.name?.[0] || "؟")}</span><span class="u-name">${escapeHtml(user.name || "")}</span></a>`
        : `<nav class="auth-links"><a href="auth.html?mode=login">ورود</a><span class="sep">|</span><a href="auth.html?mode=register">ثبت‌نام</a></nav>`;
      authArea.replaceWith(tmp.firstElementChild);
    }
  });
}