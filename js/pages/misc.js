/* ============================================================
   آرورا — صفحات کمکی
   دسته‌بندی‌ها، برندها، صفحه‌ی برند، جستجو، علاقه‌مندی، مقایسه،
   مجله، مقاله، تماس، درباره ما، سؤالات متداول، قوانین، پیگیری
   ============================================================ */
import { mountLayout } from "../components/layout.js";
import { Repo } from "../data/repository.js";
import { cart, wishlist, compare, notifications } from "../core/shop-state.js";
import { toast } from "../core/toast.js";
import { icon } from "../core/icons.js";
import { fmtPrice, fmtPriceNum, toFa, toEn, escapeHtml, fmtDate, getParams, normalizeCode } from "../core/utils.js";
import { breadcrumbHtml, emptyStateHtml, starsHtml, skeletonCards } from "../components/ui.js";
import { productCardHtml, bindProductCards, addToCartSimple } from "../components/product-card.js";
import { POPULAR_SEARCHES } from "../data/seed.js";

const page = document.body.dataset.page || "";

/* ============================================================
   همه‌ی دسته‌بندی‌ها
   ============================================================ */
async function categoriesPage(main) {
  const cats = await Repo.categories();
  main.innerHTML = `
    <div class="page-hero">
      <h1>همه‌ی دسته‌بندی‌ها</h1>
      <p>هر آنچه لازم دارید، دسته‌به‌دسته و خوش‌چینشده</p>
    </div>
    <div class="cats-directory" style="margin-top:26px">
      ${cats.map((c) => `
        <div class="cat-dir-card">
          <a class="cd-head" href="shop.html?cat=${c.slug}">
            <img src="assets/img/categories/${c.image}" alt="${escapeHtml(c.name)}" loading="lazy" />
            <span>
              <span class="cd-title">${escapeHtml(c.name)}</span><br>
              <span class="cd-count">${toFa(c.count)} کالا</span>
            </span>
          </a>
          <div class="cd-subs">
            ${c.subs.map((s) => `<a href="shop.html?cat=${c.slug}&sub=${s.slug}">${escapeHtml(s.name)}</a>`).join("")}
          </div>
        </div>`).join("")}
    </div>`;
}

/* ============================================================
   برندها
   ============================================================ */
async function brandsPage(main) {
  const brands = await Repo.brands();
  main.innerHTML = `
    <div class="page-hero">
      <h1>برندهای آرورا</h1>
      <p>برندهایی که به آن‌ها اعتماد داریم؛ از مد و چرم تا جواهر و گجت</p>
    </div>
    <div class="brands-grid" style="margin-top:26px">
      ${brands.map((b) => `
        <a class="brand-tile" id="${b.id}" href="brand.html?id=${b.id}" style="height:96px">
          <span class="b-name">${escapeHtml(b.name)}</span>
          <span class="b-count">${toFa(b.count)} کالا — از سال ${toFa(b.since)}</span>
        </a>`).join("")}
    </div>`;
}

async function brandPage(main) {
  const id = getParams().id;
  const brand = id ? await Repo.brandById(id) : null;
  if (!brand) return notFoundPage(main, "برند پیدا نشد");

  const res = await Repo.list({ brand: [brand.id], perPage: 24, sort: "recommended" });
  main.innerHTML = `
    ${breadcrumbHtml([{ label: "خانه", href: "index.html" }, { label: "برندها", href: "brands.html" }, { label: brand.name }])}
    <div class="brand-hero" style="margin-top:10px">
      <div class="bh-name">${escapeHtml(brand.name)}</div>
      <div class="bh-desc">${escapeHtml(brand.desc)}</div>
      <div class="bh-meta">
        <span><b>${toFa(brand.count)}</b> کالا</span>
        <span>فعال از سال <b>${toFa(brand.since)}</b></span>
      </div>
    </div>
    <div class="section">
      <div class="products-grid">
        ${res.items.map((p) => productCardHtml(p)).join("")}
      </div>
      ${emptyStateIf(!res.items.length)}
    </div>`;
  bindProductCards(main);
}

/* ============================================================
   جستجو
   ============================================================ */
async function searchPage(main) {
  main.innerHTML = `
    <div class="search-hero">
      <h1 style="font-size:26px;font-weight:800">چه چیزی می‌خواهید بخرید؟</h1>
      <form class="big-search" id="search-form">
        <input class="input" name="q" placeholder="نام کالا، برند یا دسته‌بندی…" aria-label="جستجو" />
        <button class="btn btn-primary btn-lg" type="submit">${icon("search")} جستجو</button>
      </form>
      <div class="search-tags">
        ${POPULAR_SEARCHES.map((t) => `<a href="shop.html?q=${encodeURIComponent(t)}">${t}</a>`).join("")}
      </div>
      <div id="recent-searches"></div>
    </div>
    <div class="section">
      <div class="section-head"><h2 class="section-title"><span class="bar"></span>پرفروش‌ترین‌های آرورا</h2></div>
      <div class="products-grid" id="best-grid">${skeletonCards(4)}</div>
    </div>`;

  const best = await Repo.featured("best", 4);
  const grid = document.getElementById("best-grid");
  grid.className = "products-grid";
  grid.innerHTML = best.map((p) => productCardHtml(p)).join("");
  bindProductCards(grid);

  /* جستجوهای اخیر */
  const recent = JSON.parse(localStorage.getItem("aurora:recent-searches") || "[]");
  if (recent.length) {
    document.getElementById("recent-searches").innerHTML = `
      <div class="search-tags" style="margin-top:22px">
        <span class="fs-xs text-muted" style="align-self:center">اخیراً جستجو کردید:</span>
        ${recent.map((t) => `<a href="shop.html?q=${encodeURIComponent(t)}">${escapeHtml(t)}</a>`).join("")}
      </div>`;
  }

  document.getElementById("search-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const q = new FormData(e.target).get("q")?.toString().trim();
    if (!q) return;
    saveRecentSearch(q);
    location.href = `shop.html?q=${encodeURIComponent(q)}`;
  });
}

export function saveRecentSearch(q) {
  try {
    const list = JSON.parse(localStorage.getItem("aurora:recent-searches") || "[]");
    const next = [q, ...list.filter((x) => x !== q)].slice(0, 6);
    localStorage.setItem("aurora:recent-searches", JSON.stringify(next));
  } catch { /* ignore */ }
}

/* ============================================================
   علاقه‌مندی‌ها
   ============================================================ */
async function wishlistPage(main) {
  const ids = wishlist.ids();
  const products = (await Promise.all(ids.map((id) => Repo.productById(id)))).filter(Boolean);

  main.innerHTML = `
    ${breadcrumbHtml([{ label: "خانه", href: "index.html" }, { label: "علاقه‌مندی‌ها" }])}
    <div class="section-head" style="margin-top:8px">
      <h1 class="section-title"><span class="bar"></span>علاقه‌مندی‌ها <span class="chip chip-brand">${toFa(products.length)} کالا</span></h1>
      ${products.length ? `<button class="btn btn-outline btn-sm" id="wish-add-all">${icon("bag", "", 15)} افزودن همه به سبد</button>` : ""}
    </div>
    ${products.length
      ? `<div class="products-grid">${products.map((p) => productCardHtml(p, { quickAdd: false })).join("")}</div>`
      : emptyStateHtml({ iconName: "heart", title: "لیست علاقه‌مندی شما خالی است", sub: "روی آیکون قلب در کارت کالاها بزنید تا اینجا ذخیره شود.", action: { label: "شروع خرید", href: "shop.html" } })}`;

  bindProductCards(main);
  document.getElementById("wish-add-all")?.addEventListener("click", () => {
    let added = 0;
    products.forEach((p) => { if (p.inStock) { cart.add(p.id, 1, {}); added++; } });
    toast(added ? `${toFa(added)} کالا به سبد اضافه شد` : "هیچ کالای موجودی برای افزودن نیست", added ? "success" : "error");
  });
}

/* ============================================================
   مقایسه
   ============================================================ */
async function comparePage(main) {
  const ids = compare.ids();
  const products = (await Promise.all(ids.map((id) => Repo.productById(id)))).filter(Boolean);

  main.innerHTML = `
    ${breadcrumbHtml([{ label: "خانه", href: "index.html" }, { label: "مقایسه کالاها" }])}
    <div class="section-head" style="margin-top:8px">
      <h1 class="section-title"><span class="bar"></span>مقایسه کالاها <span class="chip chip-brand">${toFa(products.length)} از ۴</span></h1>
      ${products.length ? `<button class="btn btn-ghost btn-sm" id="cmp-clear">پاک کردن مقایسه</button>` : ""}
    </div>
    ${products.length < 2
      ? emptyStateHtml({ iconName: "compare", title: "برای مقایسه حداقل دو کالا انتخاب کنید", sub: "با آیکون مقایسه در کارت کالاها، محصولات را اینجا کنار هم بگذارید.", action: { label: "رفتن به فروشگاه", href: "shop.html" } })
      : compareTable(products)}`;

  bindProductCards(main);
  document.getElementById("cmp-clear")?.addEventListener("click", () => {
    compare.clear();
    comparePage(main);
  });
}

function compareTable(products) {
  const row = (label, fn) => `
    <tr>
      <td>${label}</td>
      ${products.map((p) => `<td>${fn(p)}</td>`).join("")}
    </tr>`;
  return `
  <div class="compare-table-wrap">
    <table class="compare-table">
      <thead>
        <tr>
          <td style="background:var(--bg-soft)"></td>
          ${products.map((p) => `
            <td>
              <a href="product.html?id=${encodeURIComponent(p.id)}"><img src="assets/img/products/${p.img}" alt="" /></a>
              <div class="fs-sm fw-7" style="margin-top:8px"><a href="product.html?id=${encodeURIComponent(p.id)}">${escapeHtml(p.title)}</a></div>
              <button class="btn btn-danger-soft btn-sm" style="margin-top:8px" data-cmp-remove="${p.id}">حذف</button>
            </td>`).join("")}
        </tr>
      </thead>
      <tbody>
        ${row("قیمت", (p) => `<b class="text-brand">${fmtPrice(p.price)}</b>${p.oldPrice ? `<br><span class="fs-xs text-muted" style="text-decoration:line-through">${fmtPriceNum(p.oldPrice)}</span>` : ""}`)}
        ${row("برند", (p) => escapeHtml(p.brandName))}
        ${row("تخفیف", (p) => (p.off ? `<span class="chip chip-sale">${toFa(p.off)}٪−</span>` : "—"))}
        ${row("موجودی", (p) => (p.inStock ? `<span class="chip chip-success">موجود</span>` : `<span class="chip chip-sale">ناموجود</span>`))}
        ${row("جنس", (p) => escapeHtml(p.attrs?.material || "—"))}
        ${row("سایز", (p) => escapeHtml((p.attrs?.size || []).join("، ") || "—"))}
        ${row("رنگ", (p) => escapeHtml((p.attrs?.color || []).map((c) => c.name).join("، ") || "—"))}
        ${row("فصل", (p) => escapeHtml(p.attrs?.season || "—"))}
        ${row("خرید", (p) => `<button class="btn btn-primary btn-sm" data-cmp-add="${p.id}" ${p.inStock ? "" : "disabled"}>${icon("bag", "", 14)} خرید</button>`)}
      </tbody>
    </table>
  </div>`;
}

/* ============================================================
   مجله و مقاله
   ============================================================ */
async function blogPage(main) {
  const articles = await Repo.articles();
  main.innerHTML = `
    <div class="page-hero">
      <h1>مجله آرورا</h1>
      <p>راهنمای خرید، سبک زندگی و ترندها — AURORA JOURNAL</p>
    </div>
    <div class="journal-grid" style="margin-top:26px">
      ${articles.map((a) => `
        <a class="article-card" href="article.html?slug=${a.slug}">
          <span class="ac-img"><img src="${a.image}" alt="${escapeHtml(a.title)}" loading="lazy" /></span>
          <span class="ac-body">
            <span class="ac-cat">${escapeHtml(a.category)}</span>
            <h2 class="ac-title">${escapeHtml(a.title)}</h2>
            <p class="ac-excerpt">${escapeHtml(a.excerpt)}</p>
            <span class="ac-meta"><span>${escapeHtml(a.author)}</span><span>${toFa(a.readMin)} دقیقه مطالعه</span><span>${fmtDate(a.date)}</span></span>
          </span>
        </a>`).join("")}
    </div>`;
}

async function articlePage(main) {
  const slug = getParams().slug;
  const a = slug ? await Repo.articleBySlug(slug) : null;
  if (!a) return notFoundPage(main, "مقاله پیدا نشد");

  const others = (await Repo.articles()).filter((x) => x.slug !== a.slug).slice(0, 3);
  main.innerHTML = `
    ${breadcrumbHtml([{ label: "خانه", href: "index.html" }, { label: "مجله", href: "blog.html" }, { label: a.title }])}
    <article style="max-width:860px;margin:10px auto 0">
      <span class="chip chip-brand">${escapeHtml(a.category)}</span>
      <h1 style="font-size:28px;font-weight:800;line-height:1.8;margin-top:10px">${escapeHtml(a.title)}</h1>
      <div class="fs-sm text-muted flex g16" style="margin:10px 0 18px">
        <span>${escapeHtml(a.author)}</span>
        <span>${fmtDate(a.date)}</span>
        <span>${toFa(a.readMin)} دقیقه مطالعه</span>
      </div>
      <img src="${a.image}" alt="${escapeHtml(a.title)}" style="width:100%;border-radius:16px;aspect-ratio:16/9;object-fit:cover" />
      <div class="prose" style="max-width:none;margin-top:22px">${a.content}</div>
    </article>
    <section class="section" style="max-width:1100px;margin-inline:auto">
      <div class="section-head"><h2 class="section-title"><span class="bar"></span>ادامه‌ی مطلب</h2></div>
      <div class="journal-grid">
        ${others.map((o) => `
          <a class="article-card" href="article.html?slug=${o.slug}">
            <span class="ac-img"><img src="${o.image}" alt="" loading="lazy" /></span>
            <span class="ac-body"><span class="ac-cat">${escapeHtml(o.category)}</span><h3 class="ac-title">${escapeHtml(o.title)}</h3></span>
          </a>`).join("")}
      </div>
    </section>`;
}

/* ============================================================
   تماس با ما
   ============================================================ */
function contactPage(main) {
  const site = Repo.site();
  main.innerHTML = `
    <div class="page-hero">
      <h1>تماس با ما</h1>
      <p>پاسخ‌گوی شما هستیم؛ از سؤال محصول تا پیگیری سفارش</p>
    </div>
    <div class="contact-grid" style="margin-top:26px">
      <div>
        <div class="contact-card"><span class="ic">${icon("phone")}</span><span><span class="t">تلفن پشتیبانی</span><div class="v" dir="ltr">${escapeHtml(site.phone)}</div></span></div>
        <div class="contact-card"><span class="ic">${icon("mail")}</span><span><span class="t">ایمیل</span><div class="v" dir="ltr">${escapeHtml(site.email)}</div></span></div>
        <div class="contact-card"><span class="ic">${icon("map-pin")}</span><span><span class="t">آدرس دفتر</span><div class="v">${escapeHtml(site.address)}</div></span></div>
        <div class="contact-card"><span class="ic">${icon("clock")}</span><span><span class="t">ساعات پاسخ‌گویی</span><div class="v">${escapeHtml(site.hours)}</div></span></div>
      </div>
      <form class="co-panel" id="contact-form">
        <div class="cp-title">${icon("mail")} فرم تماس</div>
        <div class="form-grid">
          <div class="field"><label>نام و نام خانوادگی <span class="req">*</span></label><input class="input" name="name" required /></div>
          <div class="field"><label>ایمیل <span class="req">*</span></label><input class="input" name="email" type="email" dir="ltr" style="text-align:right" required /></div>
          <div class="field full"><label>موضوع</label>
            <select class="select" name="subject">
              <option>پیگیری سفارش</option><option>مشکل در پرداخت</option>
              <option>پیشنهاد همکاری</option><option>سایر موضوعات</option>
            </select></div>
          <div class="field full"><label>پیام شما <span class="req">*</span></label><textarea class="textarea" name="message" required minlength="10"></textarea></div>
        </div>
        <button class="btn btn-primary" type="submit" style="margin-top:14px">${icon("share")} ارسال پیام</button>
      </form>
    </div>`;

  main.querySelector("#contact-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    if (!fd.get("name") || !fd.get("email") || String(fd.get("message")).length < 10) {
      return toast("لطفاً فرم را کامل و درست پر کنید", "error");
    }
    notifications.push({ title: "پیام شما ثبت شد", body: `پیام «${fd.get("subject")}» دریافت شد؛ طی ۲۴ ساعت پاسخ می‌دهیم.`, icon: "mail" });
    e.target.reset();
    toast("پیام شما ثبت شد. به‌زودی پاسخ می‌دهیم 🌷", "success");
  });
}

/* ============================================================
   درباره ما
   ============================================================ */
function aboutPage(main) {
  main.innerHTML = `
    <div class="page-hero">
      <h1>داستان آرورا</h1>
      <p>فروشگاهی که باور دارد خرید خوب، باید ساده، شفاف و قابل اعتماد باشد</p>
    </div>
    <img src="assets/img/about-store.jpg" alt="فضای فروشگاه آرورا" style="width:100%;max-width:1100px;margin:22px auto 0;display:block;border-radius:18px;aspect-ratio:14/9;object-fit:cover" />
    <div class="prose" style="margin-top:26px">
      <p>آرورا با یک سؤال ساده متولد شد: چرا خرید آنلاین در ایران نباید به اندازه‌ی خرید از معتبرترین فروشگاه‌های جهان روان، شفاف و زیبا باشد؟ از ۱۳۹۸ با چند برند منتخب شروع کردیم و امروز، سبدی از محصولات مد، زیبایی، خانه و گجت را با همین استاندارد ارائه می‌دهیم.</p>
      <h2>چرا آرورا؟</h2>
      <ul>
        <li><b>اصالت تضمین‌شده:</b> هر کالا با شناسه و فاکتور رسمی؛ مغایرت = بازگشت کامل وجه.</li>
        <li><b>قیمت شفاف:</b> بدون هزینه‌ی پنهان؛ تخفیف‌ها واقعی و تاریخچه‌ی قیمت مشخص است.</li>
        <li><b>ارسال قابل اعتماد:</b> بسته‌بندی استاندارد و ارسال رایگان بالای ۲ میلیون تومان.</li>
        <li><b>پشتیبانی واقعی:</b> پاسخ‌گویی آنلاین در تمام روزهای هفته.</li>
      </ul>
      <h2>تعهد ما</h2>
      <p>ما به تجربه‌ی خرید به‌اندازه‌ی خود کالا اهمیت می‌دهیم. تیم آرورا هر هفته روی رابط کاربری، سرعت و دسترس‌پذیری فروشگاه کار می‌کند تا خرید برایتان کم‌دغدغه‌تر باشد.</p>
    </div>
    <div class="about-stats" style="max-width:900px;margin-inline:auto">
      <div class="about-stat"><div class="n">${toFa(77)}+</div><div class="l">کالای منتخب</div></div>
      <div class="about-stat"><div class="n">${toFa(15)}</div><div class="l">برند معتبر</div></div>
      <div class="about-stat"><div class="n">${toFa(48)}</div><div class="l">ثانیه — میانگین پاسخ پشتیبانی</div></div>
      <div class="about-stat"><div class="n">${toFa("۹۲٪")}</div><div class="l">مشتریان راضی</div></div>
    </div>`;
}

/* ============================================================
   سؤالات متداول
   ============================================================ */
function faqPage(main) {
  const faqs = Repo.faqs();
  main.innerHTML = `
    <div class="page-hero">
      <h1>سؤالات متداول</h1>
      <p>پاسخ پرپرسیده‌ترین سؤال‌های شما</p>
    </div>
    <div style="max-width:820px;margin:24px auto 0">
      ${faqs.map((f, i) => `
        <div class="faq-item" id="${i === 2 ? "return" : i === 1 ? "shipping" : ""}">
          <button class="faq-q" type="button">${escapeHtml(f.q)} ${icon("chevron-down")}</button>
          <div class="faq-a"><div class="faq-a-inner">${escapeHtml(f.a)}</div></div>
        </div>`).join("")}
    </div>`;

  main.querySelectorAll(".faq-q").forEach((q) => q.addEventListener("click", () => {
    q.closest(".faq-item").classList.toggle("open");
  }));
  if (location.hash) document.querySelector(location.hash)?.classList.add("open");
}

/* ============================================================
   قوانین و مقررات
   ============================================================ */
function termsPage(main) {
  main.innerHTML = `
    <div class="page-hero"><h1>قوانین و مقررات</h1><p>شرایط استفاده از فروشگاه آرورا</p></div>
    <div class="prose" style="margin-top:20px">
      <h2>۱. ثبت سفارش</h2>
      <p>ثبت سفارش از طریق سایت به معنای پذیرش کامل شرایط زیر است. قیمت‌ها به تومان و شامل مالیات بر ارزش افزوده اعلام می‌شود؛ در صورت تغییر نرخ مالیات، قیمت نهایی در سبد خرید اعمال می‌گردد.</p>
      <h2>۲. پرداخت</h2>
      <p>پرداخت از طریق درگاه‌های معتبر بانکی، کیف پول آرورا یا (برای مبالغ کمتر از ۱۰ میلیون تومان) پرداخت در محل امکان‌پذیر است. ثبت سفارش منوط به تأیید پرداخت است.</p>
      <h2 id="shipping">۳. ارسال</h2>
      <p>ارسال کالاها با پست پیشتاز یا شرکت ارسال سریع انجام می‌شود. هزینه ارسال بر اساس روش انتخابی و مبلغ سفارش محاسبه می‌شود و برای خریدهای بالای ۲ میلیون تومان رایگان است. زمان تحویل معمولاً ۲ تا ۴ روز کاری است.</p>
      <h2 id="return">۴. حق انصراف و بازگشت کالا</h2>
      <p>طبق قانون حمایت مصرف‌کننده، تا ۷ روز پس از تحویل امکان انصراف وجود دارد؛ کالا باید بدون استفاده، در بسته‌بندی سالم و همراه با فاکتور بازگردانده شود. کالاهای بهداشتی و محصولات باز‌شده شامل این حق نیستند.</p>
      <h2>۵. اصالت کالا</h2>
      <p>کلیه کالاها اورجینال بوده و در صورت اثبات مغایرت، اصل مبلغ پرداختی به‌همراه هزینه بازگشت کالا به‌طور کامل به کاربر بازگردانده خواهد شد.</p>
      <h2>۶. حریم خصوصی</h2>
      <p>اطلاعات کاربران صرفاً برای پردازش سفارش و بهبود خدمات استفاده می‌شود و هرگز بدون رضایت کاربر در اختیار شخص ثالث قرار نمی‌گیرد.</p>
      <h2>۷. کدهای تخفیف</h2>
      <p>کدهای تخفیف دارای تاریخ انقضا، سقف استفاده و شرایط خاص هستند؛ آرورا حق رد کدهای تخفیف با سوءاستفاده را برای خود محفوظ می‌دارد.</p>
      <p>آخرین به‌روزرسانی: آذر ۱۴۰۵ — برای پرسش درباره‌ی این قوانین، از طریق بخش «تماس با ما» با ما در ارتباط باشید.</p>
    </div>`;
}

/* ============================================================
   پیگیری سفارش
   ============================================================ */
async function trackPage(main) {
  const trace = getParams().trace || "";
  main.innerHTML = `
    <div class="page-hero"><h1>پیگیری سفارش</h1><p>کد پیگیری (AR-XXXX-XXXX) و شماره موبایل گیرنده را وارد کنید</p></div>
    <div class="track-box">
      <form class="form-grid" id="track-form">
        <div class="field"><label>کد پیگیری <span class="req">*</span></label>
          <input class="input" name="trace" dir="ltr" style="text-align:right" placeholder="AR-7K2M-P9QX" value="${escapeHtml(trace)}" required /></div>
        <div class="field"><label>شماره موبایل (اختیاری)</label>
          <input class="input" name="phone" inputmode="tel" dir="ltr" style="text-align:right" placeholder="۰۹۱۲…" /></div>
        <div class="full"><button class="btn btn-primary btn-block" type="submit">${icon("search")} جستجوی سفارش</button></div>
      </form>
      <div id="track-result"></div>
    </div>`;

  const doTrack = async (code, phone) => {
    const box = document.getElementById("track-result");
    box.innerHTML = `<div style="margin-top:20px;text-align:center;color:var(--ink-3)">${icon("spinner", "spin", 26)}</div>`;
    const o = await Repo.orderByTrace(normalizeCode(code), phone ? toEn(phone).replace(/[^\d]/g, "") : "");
    if (!o) {
      box.innerHTML = emptyStateHtml({ iconName: "package", title: "سفارشی با این کد پیدا نشد", sub: "کد پیگیری را بررسی کنید یا با پشتیبانی تماس بگیرید." });
      return;
    }
    const label = { pending: "در انتظار پرداخت", paid: "پرداخت شده", packed: "بسته‌بندی شده", shipped: "ارسال شده", delivered: "تحویل داده شده", canceled: "لغو شده" };
    box.innerHTML = `
      <div style="margin-top:24px">
        <div class="flex g8 fwrap aic" style="margin-bottom:6px">
          <b>سفارش ${escapeHtml(o.trace)}</b>
          <span class="order-status ${o.status === "delivered" || o.status === "paid" ? "os-paid" : o.status === "canceled" ? "os-canceled" : "os-shipped"}">${label[o.status] || o.status}</span>
        </div>
        <div class="fs-sm text-muted">ثبت: ${fmtDate(o.createdAt, true)} — ${toFa(o.items?.length || 0)} قلم — ${fmtPrice(o.total || 0)}</div>
        <div class="timeline">
          ${(o.timeline || []).map((t, i) => `
            <div class="tl-item ${i < (o.timeline.length || 1) - 1 ? "done" : "current"}">
              <div class="tl-title">${escapeHtml(t.desc)}</div>
              <div class="tl-date">${fmtDate(t.at, true)}</div>
            </div>`).join("")}
        </div>
      </div>`;
  };

  document.getElementById("track-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    doTrack(fd.get("trace"), fd.get("phone"));
  });

  if (trace) doTrack(trace, "");
}

/* ============================================================
   ۴۰۴ و ابزارها
   ============================================================ */
function notFoundPage(main, title = "صفحه پیدا نشد") {
  main.innerHTML = `
    <div class="notfound">
      <div class="nf-code">۴۰۴</div>
      <h1>${escapeHtml(title)}</h1>
      <p>نشانی را بررسی کنید یا به فروشگاه برگردید.</p>
      <div class="flex g12 jcc" style="margin-top:20px">
        <a class="btn btn-primary" href="index.html">خانه</a>
        <a class="btn btn-outline" href="shop.html">فروشگاه</a>
      </div>
    </div>`;
}

function emptyStateIf(cond) {
  return cond ? emptyStateHtml({ iconName: "search", title: "کالایی یافت نشد", action: { label: "همه محصولات", href: "shop.html" } }) : "";
}

/* ---------- dispatch ---------- */
async function boot() {
  await mountLayout();
  const main = document.getElementById("main");

  if (page === "categories") await categoriesPage(main);
  else if (page === "brands") await brandsPage(main);
  else if (page === "brand") await brandPage(main);
  else if (page === "search") await searchPage(main);
  else if (page === "wishlist") await wishlistPage(main);
  else if (page === "compare") { await comparePage(main); bindCompareActions(main); }
  else if (page === "blog") await blogPage(main);
  else if (page === "article") await articlePage(main);
  else if (page === "contact") contactPage(main);
  else if (page === "about") aboutPage(main);
  else if (page === "faq") faqPage(main);
  else if (page === "terms") termsPage(main);
  else if (page === "track") await trackPage(main);
  else notFoundPage(main);

  /* ثبت جستجوی زنده در shop?q= */
  if (page === "shop") {
    const q = getParams().q;
    if (q) saveRecentSearch(q);
  }

  const titles = {
    categories: "همه‌ی دسته‌بندی‌ها", brands: "برندها", brand: "برند", search: "جستجو",
    wishlist: "علاقه‌مندی‌ها", compare: "مقایسه کالاها", blog: "مجله آرورا", article: "مقاله",
    contact: "تماس با ما", about: "درباره ما", faq: "سؤالات متداول", terms: "قوانین و مقررات", track: "پیگیری سفارش",
  };
  document.title = `${titles[page] || "آرورا"} | آرورا`;
}

/* اکشن‌های صفحه‌ی مقایسه (خرید/حذف) */
function bindCompareActions(main) {
  main.addEventListener("click", async (e) => {
    const rm = e.target.closest("[data-cmp-remove]");
    if (rm) {
      compare.toggle(rm.dataset.cmpRemove);
      comparePage(main);
      return;
    }
    const add = e.target.closest("[data-cmp-add]");
    if (add) {
      addToCartSimple(add.dataset.cmpAdd);
    }
  });
}

boot();