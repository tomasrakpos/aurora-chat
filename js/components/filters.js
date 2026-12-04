/* ============================================================
   آرورا — پنل فیلترهای صفحه لیست (اکاردیون + فکت‌ها)
   ============================================================ */
import { icon } from "../core/icons.js";
import { toFa, parseNum, fmtNumber, escapeHtml } from "../core/utils.js";

/**
 * @param {object} facets خروجی Repo.facets
 * @param {object} f وضعیت فعلی فیلترها
 */
export function filtersHtml(facets, f) {
  const acc = (id, title, inner, open = false) => `
    <div class="f-acc ${open ? "open" : ""}" data-acc="${id}">
      <button class="f-acc-head" type="button" aria-expanded="${open}">${title} ${icon("chevron-down")}</button>
      <div class="f-acc-body"><div class="f-acc-inner">${inner}</div></div>
    </div>`;

  const checks = (name, values, selected, withHex = false) => values.map((v) => {
    const val = withHex ? v.name : v.value ?? v.label ?? v;
    const label = v.label ?? val;
    const cnt = withHex ? v.n : v.count;
    const checked = (selected || []).includes(val) ? "checked" : "";
    return `
      <label class="f-check">
        <input type="checkbox" data-filter="${name}" value="${escapeHtml(val)}" ${checked} />
        ${withHex ? `<span class="f-swatch-dot" style="width:15px;height:15px;border-radius:50%;background:${v.hex};box-shadow:0 0 0 1px var(--line-2)"></span>` : ""}
        <span>${escapeHtml(label)}</span>
        ${cnt !== undefined ? `<span class="cnt">${toFa(cnt)}</span>` : ""}
      </label>`;
  }).join("");

  const [pmin, pmax] = facets.priceRange;

  return `
  ${acc("type", "نوع", facets.subs.length
    ? checks("sub", Object.entries(facets.subSlugs || {}).map(([slug, count]) => ({ value: slug, label: facets.subNames?.[slug] || slug, count })), f.sub ?? f.subs)
    : `<div class="fs-xs text-muted">—</div>`, true)}

  ${acc("price", "قیمت", `
    <div class="f-range">
      <input type="text" inputmode="numeric" data-price="min" placeholder="از" value="${f.min ? fmtNumber(f.min) : ""}" />
      <span class="sep">تا</span>
      <input type="text" inputmode="numeric" data-price="max" placeholder="تا" value="${f.max ? fmtNumber(f.max) : ""}" />
    </div>
    <button class="btn btn-soft btn-sm" style="margin-top:10px" data-price-apply>اعمال قیمت</button>
    <div class="fs-xs text-muted" style="margin-top:8px">بازه‌ی این دسته: ${fmtNumber(pmin)} تا ${fmtNumber(pmax)} تومان</div>
  `, true)}

  ${facets.sizes.length ? acc("size", "سایز", `
    <div class="f-swatches" style="flex-wrap:wrap">
      ${facets.sizes.map(([s, n]) => `
        <label class="chip" style="cursor:pointer">
          <input type="checkbox" data-filter="size" value="${escapeHtml(s)}" ${(f.sizes || []).includes(s) ? "checked" : ""} style="display:none" />
          ${escapeHtml(s)} ${toFa(n)}
        </label>`).join("")}
    </div>`, false) : ""}

  ${facets.materials.length ? acc("material", "جنس", checks("material", facets.materials.map(([label, count]) => ({ label, count })), f.materials), false) : ""}
  ${facets.patterns.length ? acc("pattern", "طرح", checks("pattern", facets.patterns.map(([label, count]) => ({ label, count })), f.patterns), false) : ""}
  ${facets.seasons.length ? acc("season", "مناسب فصل", checks("season", facets.seasons.map(([label, count]) => ({ label, count })), f.seasons), false) : ""}

  ${facets.colors.length ? acc("color", "طیف رنگ", `
    <div class="f-swatches">
      ${facets.colors.map((c) => `
        <button type="button" class="f-swatch" data-filter-swatch="color" data-value="${escapeHtml(c.name)}"
          style="background:${c.hex}" title="${escapeHtml(c.name)} (${toFa(c.n)})"
          aria-label="${escapeHtml(c.name)}" ${(f.colors || []).includes(c.name) ? "data-selected" : ""}></button>`).join("")}
    </div>`, false) : ""}

  ${acc("brand", "برند", checks("brand", facets.brands.map(([id, name, count]) => ({ value: id, label: name, count })), f.brand ?? f.brands), false)}

  <div class="f-acc" style="border-bottom:0">
    <label class="f-check" style="padding:14px 16px;font-weight:600">
      <input type="checkbox" data-filter-toggle="inStock" ${f.inStock ? "checked" : ""} />
      فقط کالاهای موجود
    </label>
  </div>`;
}

/** اتصال رویدادهای فیلتر — تغییرات را از طریق onApply(f) بیرون می‌دهد */
export function bindFilters(container, initial, onApply) {
  const init = initial || {};
  const f = {
    sub: init.sub ?? init.subs ?? [],
    brand: init.brand ?? init.brands ?? [],
    sizes: init.sizes ?? [], colors: init.colors ?? [],
    materials: init.materials ?? [], patterns: init.patterns ?? [], seasons: init.seasons ?? [],
    min: init.min ?? "", max: init.max ?? "", inStock: Boolean(init.inStock),
  };

  container.querySelectorAll("[data-acc] .f-acc-head").forEach((head) => {
    head.addEventListener("click", () => {
      const acc = head.closest(".f-acc");
      acc.classList.toggle("open");
      head.setAttribute("aria-expanded", acc.classList.contains("open"));
    });
  });

  container.querySelectorAll("[data-filter]").forEach((input) => {
    input.addEventListener("change", () => {
      const key = input.dataset.filter;
      const map = { sub: "sub", size: "sizes", material: "materials", pattern: "patterns", season: "seasons", brand: "brand" };
      const field = map[key];
      if (!field) return;
      if (input.checked) { if (!f[field].includes(input.value)) f[field].push(input.value); }
      else f[field] = f[field].filter((v) => v !== input.value);
      onApply(f);
    });
  });

  container.querySelectorAll("[data-filter-swatch]").forEach((sw) => {
    if (sw.hasAttribute("data-selected")) sw.classList.add("selected");
    sw.addEventListener("click", () => {
      const val = sw.dataset.value;
      const on = f.colors.includes(val);
      f.colors = on ? f.colors.filter((c) => c !== val) : [...f.colors, val];
      sw.classList.toggle("selected", !on);
      onApply(f);
    });
  });

  const applyPrice = () => {
    const min = container.querySelector("[data-price='min']");
    const max = container.querySelector("[data-price='max']");
    f.min = min.value ? parseNum(min.value) : "";
    f.max = max.value ? parseNum(max.value) : "";
    onApply(f);
  };
  container.querySelector("[data-price-apply]")?.addEventListener("click", applyPrice);
  container.querySelectorAll("[data-price]").forEach((inp) =>
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") applyPrice(); }));

  container.querySelector("[data-filter-toggle='inStock']")?.addEventListener("change", (e) => {
    f.inStock = e.target.checked;
    onApply(f);
  });
}

/** چیپ‌های فیلترهای فعال (با قابلیت حذف) */
export function activeFiltersHtml(f, labels = {}) {
  const chips = [];
  const chip = (field, value, label) =>
    `<span class="af-chip">${escapeHtml(label || value)} <button type="button" data-remove-filter="${field}" data-value="${escapeHtml(value)}" aria-label="حذف">${icon("x")}</button></span>`;

  (f.sub ?? f.subs ?? []).forEach((v) => chips.push(chip("subs", v, labels.subs?.[v] || v)));
  (f.sizes || []).forEach((v) => chips.push(chip("sizes", v, `سایز ${v}`)));
  (f.colors || []).forEach((v) => chips.push(chip("colors", v, v)));
  (f.materials || []).forEach((v) => chips.push(chip("materials", v, v)));
  (f.patterns || []).forEach((v) => chips.push(chip("patterns", v, v)));
  (f.seasons || []).forEach((v) => chips.push(chip("seasons", v, v)));
  (f.brand ?? f.brands ?? []).forEach((v) => chips.push(chip("brands", v, labels.brands?.[v] || v)));
  if (f.min || f.max) chips.push(chip("price", "", `${f.min ? fmtNumber(f.min) : "۰"} تا ${f.max ? fmtNumber(f.max) : "—"} تومان`));
  if (f.inStock) chips.push(chip("inStock", "", "فقط موجود"));
  return chips.join("");
}

export function bindActiveFilterChips(container, onRemove) {
  container.querySelectorAll("[data-remove-filter]").forEach((btn) => {
    btn.addEventListener("click", () => onRemove(btn.dataset.removeFilter, btn.dataset.value));
  });
}