/* ============================================================
   آرورا — صفحه لیست محصولات (فیلتر، مرتب‌سازی، صفحه‌بندی)
   وضعیت کامل در URL نگه داشته می‌شود (اشتراک‌گذاری و بک/جلو)
   ============================================================ */
import { mountLayout } from "../components/layout.js";
import { Repo } from "../data/repository.js";
import { bindProductCards, productCardHtml } from "../components/product-card.js";
import { filtersHtml, bindFilters, activeFiltersHtml, bindActiveFilterChips } from "../components/filters.js";
import { breadcrumbHtml, paginationHtml, emptyStateHtml, skeletonCards } from "../components/ui.js";
import { icon } from "../core/icons.js";
import { getParams, buildUrl, toFa, escapeHtml } from "../core/utils.js";

const SORTS = [
  ["recommended", "پیشنهاد ما"],
  ["newest", "جدیدترین"],
  ["bestseller", "پرفروش‌ترین"],
  ["cheapest", "ارزان‌ترین"],
  ["expensive", "گران‌ترین"],
  ["discount", "بیشترین تخفیف"],
];

let current = readParams();
let facets = null;

function readParams() {
  const p = getParams();
  return {
    q: p.q || "",
    cat: p.cat || "",
    sub: p.sub ? [p.sub] : [],
    brand: p.brand ? String(p.brand).split(",") : [],
    sizes: p.size ? String(p.size).split(",") : [],
    colors: p.color ? String(p.color).split(",") : [],
    materials: p.material ? String(p.material).split(",") : [],
    patterns: p.pattern ? String(p.pattern).split(",") : [],
    seasons: p.season ? String(p.season).split(",") : [],
    min: p.min || "",
    max: p.max || "",
    inStock: p.stock === "1",
    sort: p.sort || "recommended",
    page: Number(p.page) || 1,
    view: p.view || "grid",
  };
}

function toQuery(c, page = c.page) {
  const out = {};
  if (c.q) out.q = c.q;
  if (c.cat) out.cat = c.cat;
  if (c.sub.length) out.sub = c.sub;
  if (c.brand.length) out.brand = c.brand;
  if (c.sizes.length) out.size = c.sizes;
  if (c.colors.length) out.color = c.colors;
  if (c.materials.length) out.material = c.materials;
  if (c.patterns.length) out.pattern = c.patterns;
  if (c.seasons.length) out.season = c.seasons;
  if (c.min) out.min = c.min;
  if (c.max) out.max = c.max;
  if (c.inStock) out.stock = "1";
  if (c.sort !== "recommended") out.sort = c.sort;
  if (page > 1) out.page = page;
  if (c.view !== "grid") out.view = c.view;
  return out;
}

async function load() {
  const grid = document.getElementById("grid");
  const aside = document.getElementById("filter-aside");
  const sheet = document.getElementById("filter-sheet-body");
  const crumbs = document.getElementById("crumbs");
  const toolbar = document.getElementById("toolbar");

  grid.innerHTML = skeletonCards(8);

  const [catInfo, result] = await Promise.all([
    current.cat ? Repo.categoryBySlug(current.cat) : Promise.resolve(null),
    Repo.list({ ...current, perPage: 24 }),
  ]);

  facets = await Repo.facets(current.cat);

  /* سربرگ */
  crumbs.innerHTML = breadcrumbHtml([
    { label: "خانه", href: "index.html" },
    { label: "فروشگاه", href: "shop.html" },
    ...(catInfo ? [{ label: catInfo.name, href: current.sub?.length ? `shop.html?cat=${catInfo.slug}` : null }] : []),
    ...(catInfo && current.sub?.length
      ? [{ label: catInfo.subs.find((s) => s.slug === current.sub[0])?.name || "" }]
      : []),
    ...(current.q ? [{ label: `نتایج «${current.q}»` }] : []),
  ]);

  const catProds = current.cat ? (await Repo.list({ cat: current.cat, perPage: 1 })).total : null;

  const title = document.getElementById("page-title");
  const desc = document.getElementById("page-desc");
  if (title) title.textContent = current.q ? `«${current.q}»` : catInfo?.name || "همه‌ی محصولات";
  if (desc) desc.textContent = current.q
    ? "از میان محصولات آرورا گردآوری شد."
    : catInfo?.desc || "فروشگاه آرورا؛ محصول اصلی، قیمت شفاف، ارسال سریع.";

  toolbar.innerHTML = `
    <span class="listing-count"><b>${toFa(result.total)}</b> کالا یافت شد${result.pages > 1 ? ` — صفحه ${toFa(result.page)} از ${toFa(result.pages)}` : ""}</span>
    <div class="flex g12 aic">
      <div class="view-toggle" role="group" aria-label="نمایش">
        <button data-view="grid" class="${current.view === "grid" ? "active" : ""}" aria-label="نمایش چهارستونه">${icon("grid")}</button>
        <button data-view="list" class="${current.view === "list" ? "active" : ""}" aria-label="نمایش لیستی">${icon("list")}</button>
      </div>
      <div class="sort-select">
        <label for="sort">مرتب‌سازی:</label>
        <select id="sort" class="select">
          ${SORTS.map(([v, l]) => `<option value="${v}" ${current.sort === v ? "selected" : ""}>${l}</option>`).join("")}
        </select>
      </div>
    </div>`;

  /* چیپ‌های فیلتر فعال */
  const chipsBox = document.getElementById("active-chips");
  chipsBox.innerHTML = activeFiltersHtml(current, {
    subs: facets.subNames,
    brands: Object.fromEntries(facets.brands.map(([id, name]) => [id, name])),
  });
  chipsBox.classList.toggle("hide", !chipsBox.innerHTML.trim());

  /* فیلترها */
  const fHtml = facets
    ? filtersHtml(facets, current)
    : "";
  aside.innerHTML = `
    <div class="filter-panel">
      <div class="filter-head">
        <span class="t">${icon("sliders")} فیلترها</span>
        ${hasAnyFilter(current) ? `<button class="filter-clear" id="clear-all">پاک کردن همه</button>` : ""}
      </div>
      ${fHtml}
    </div>`;
  if (sheet) sheet.innerHTML = fHtml;

  /* شبکه محصولات */
  if (!result.items.length) {
    grid.className = "";
    grid.innerHTML = emptyStateHtml({
      iconName: "search",
      title: "محصولی با این مشخصات پیدا نشد",
      sub: "فیلترها را تغییر دهید یا عبارت دیگری جستجو کنید.",
      action: { label: "مشاهده‌ی همه محصولات", href: "shop.html" },
    });
  } else {
    grid.className = `products-grid ${current.view === "list" ? "list-view" : ""}`;
    grid.innerHTML = result.items.map((p) => productCardHtml(p)).join("");
    bindProductCards(grid);
  }

  /* صفحه‌بندی */
  document.getElementById("pager").innerHTML = paginationHtml(result.page, result.pages, (p) =>
    buildUrl("shop.html", toQuery(current, p)));

  /* ---------- رویدادها ---------- */
  const applyState = (patch, resetPage = true) => {
    current = { ...current, ...patch };
    if (resetPage) current.page = 1;
    history.replaceState(null, "", buildUrl("shop.html", toQuery(current)));
    load();
  };

  bindFilters(aside, current, applyState);
  if (sheet) bindFilters(sheet, current, applyState);

  aside.querySelector("#clear-all")?.addEventListener("click", () => {
    current = { ...current, sub: [], brand: [], sizes: [], colors: [], materials: [], patterns: [], seasons: [], min: "", max: "", inStock: false, page: 1 };
    history.replaceState(null, "", buildUrl("shop.html", toQuery(current)));
    load();
  });

  bindActiveFilterChips(chipsBox, (field, value) => {
    const map = { subs: "sub", sizes: "sizes", colors: "colors", materials: "materials", patterns: "patterns", seasons: "seasons", brands: "brand" };
    if (field === "price") { current.min = ""; current.max = ""; }
    else if (field === "inStock") current.inStock = false;
    else current[map[field]] = current[map[field]].filter((v) => v !== value);
    applyState({}, false);
  });

  toolbar.querySelector("#sort")?.addEventListener("change", (e) => applyState({ sort: e.target.value }));
  toolbar.querySelectorAll("[data-view]").forEach((b) =>
    b.addEventListener("click", () => applyState({ view: b.dataset.view }, false)));

  /* درایور موبایل */
  const fabOpen = document.getElementById("filter-fab");
  const backdrop = document.getElementById("sheet-backdrop");
  const closeSheet = () => {
    document.getElementById("filter-sheet").classList.remove("open");
    backdrop.classList.remove("open");
    document.body.style.overflow = "";
  };
  fabOpen?.addEventListener("click", () => {
    document.getElementById("filter-sheet").classList.add("open");
    backdrop.classList.add("open");
    document.body.style.overflow = "hidden";
  });
  backdrop?.addEventListener("click", closeSheet);
  document.getElementById("sheet-close")?.addEventListener("click", closeSheet);
  document.getElementById("sheet-apply")?.addEventListener("click", closeSheet);
  document.getElementById("sheet-clear")?.addEventListener("click", () => {
    current = { ...current, sub: [], brand: [], sizes: [], colors: [], materials: [], patterns: [], seasons: [], min: "", max: "", inStock: false, page: 1 };
    closeSheet();
    history.replaceState(null, "", buildUrl("shop.html", toQuery(current)));
    load();
  });

  /* نمایش دکمه‌ی فیلتر در موبایل */
  const mq = window.matchMedia("(max-width: 1023px)");
  const syncFab = () => { if (fabOpen) fabOpen.style.display = mq.matches ? "inline-flex" : "none"; };
  mq.addEventListener?.("change", syncFab);
  syncFab();
}

function hasAnyFilter(c) {
  return Boolean(c.sub.length || c.brand.length || c.sizes.length || c.colors.length ||
    c.materials.length || c.patterns.length || c.seasons.length || c.min || c.max || c.inStock);
}

async function boot() {
  await mountLayout();
  await load();

  document.title = current.q
    ? `جستجو: ${current.q} | آرورا`
    : `${document.getElementById("page-title")?.textContent || "فروشگاه"} | آرورا`;
}

boot();