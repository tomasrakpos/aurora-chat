/* ============================================================
   آرورا — اجزای کوچک رابط کاربری
   ستاره، breadcrumb، صفحه‌بندی، مودال، لایت‌باکس، حالت خالی
   ============================================================ */
import { icon } from "../core/icons.js";
import { toFa, escapeHtml, buildUrl } from "../core/utils.js";

/* ---------- ستاره‌ها ---------- */
export function starsHtml(rating, size = "") {
  const full = Math.round(rating);
  let out = `<span class="stars ${size}" aria-label="امتیاز ${toFa(rating)} از ۵">`;
  for (let i = 1; i <= 5; i++) {
    out += `<span class="${i <= full ? "" : "off"}">${icon(i <= full ? "star_filled" : "star")}</span>`;
  }
  return out + "</span>";
}

/* ---------- breadcrumb ---------- */
export function breadcrumbHtml(items) {
  const parts = items.map((it, i) => {
    const last = i === items.length - 1;
    const el = it.href && !last
      ? `<a href="${it.href}">${escapeHtml(it.label)}</a>`
      : `<span class="current">${escapeHtml(it.label)}</span>`;
    return el + (last ? "" : icon("chevron-left"));
  });
  return `<nav class="breadcrumb" aria-label="مسیر صفحه">${parts.join("")}</nav>`;
}

/* ---------- صفحه‌بندی ---------- */
export function paginationHtml(page, pages, buildHref) {
  if (pages <= 1) return "";
  const btn = (p, label = toFa(p), cls = "", disabled = false) =>
    `<button ${cls} ${disabled ? "disabled" : ""} data-page="${p}" onclick="location.href='${buildHref(p)}'">${label}</button>`;

  const out = [];
  out.push(btn(page - 1, icon("chevron-right"), "", page <= 1));
  const range = new Set([1, pages, page, page - 1, page + 1]);
  let prev = 0;
  for (let p = 1; p <= pages; p++) {
    if (!range.has(p)) continue;
    if (p - prev > 1) out.push(`<span class="dots">…</span>`);
    out.push(btn(p, toFa(p), p === page ? "active" : ""));
    prev = p;
  }
  out.push(btn(page + 1, icon("chevron-left"), "", page >= pages));
  return `<nav class="pagination" aria-label="صفحه‌بندی">${out.join("")}</nav>`;
}

/* ---------- حالت خالی ---------- */
export function emptyStateHtml({ iconName = "package", title = "چیزی پیدا نشد", sub = "", action = null }) {
  return `
    <div class="empty-state">
      <div class="es-icon">${icon(iconName)}</div>
      <div class="es-title">${escapeHtml(title)}</div>
      ${sub ? `<div class="es-sub">${escapeHtml(sub)}</div>` : ""}
      ${action ? `<a class="btn btn-primary" href="${action.href}">${escapeHtml(action.label)}</a>` : ""}
    </div>`;
}

/* ---------- skeleton ---------- */
export function skeletonCards(n = 8) {
  let out = "";
  for (let i = 0; i < n; i++) {
    out += `<div class="skel-card"><div class="skeleton img"></div><div class="skeleton line"></div><div class="skeleton line short"></div></div>`;
  }
  return out;
}

/* ---------- مودال ---------- */
let modalEl = null;

export function openModal(html, { wide = false, onClose = null } = {}) {
  closeModal();
  const wrap = document.createElement("div");
  wrap.className = "modal-backdrop";
  wrap.innerHTML = `<div class="modal ${wide ? "wide" : ""}" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(wrap);
  document.body.style.overflow = "hidden";
  requestAnimationFrame(() => wrap.classList.add("open"));
  modalEl = { wrap, onClose };

  wrap.addEventListener("click", (e) => {
    if (e.target === wrap) closeModal();
  });
  wrap.querySelectorAll("[data-modal-close]").forEach((b) => b.addEventListener("click", closeModal));
  const onKey = (e) => { if (e.key === "Escape") closeModal(); };
  document.addEventListener("keydown", onKey);
  modalEl.onKey = onKey;
  return wrap.querySelector(".modal");
}

export function closeModal() {
  if (!modalEl) return;
  const { wrap, onClose, onKey } = modalEl;
  document.removeEventListener("keydown", onKey);
  wrap.classList.remove("open");
  document.body.style.overflow = "";
  setTimeout(() => wrap.remove(), 220);
  modalEl = null;
  onClose?.();
}

export function modalHeadHtml(title) {
  return `<div class="modal-head"><div class="t">${escapeHtml(title)}</div>
    <button class="modal-close" data-modal-close aria-label="بستن">${icon("x")}</button></div>`;
}

/* ---------- لایت‌باکس گالری ---------- */
let lbEl = null;

export function openLightbox(images, startIndex = 0) {
  closeLightbox();
  const wrap = document.createElement("div");
  wrap.className = "lightbox";
  wrap.innerHTML = `
    <button class="lb-close" aria-label="بستن">${icon("x", "", 20)}</button>
    <button class="lb-nav prev" aria-label="قبلی">${icon("chevron-right", "", 20)}</button>
    <img src="${images[startIndex]}" alt="" />
    <button class="lb-nav next" aria-label="بعدی">${icon("chevron-left", "", 20)}</button>
    <div class="lb-count"></div>`;
  document.body.appendChild(wrap);
  document.body.style.overflow = "hidden";
  lbEl = { wrap, images, i: startIndex };
  requestAnimationFrame(() => wrap.classList.add("open"));

  const img = wrap.querySelector("img");
  const count = wrap.querySelector(".lb-count");
  const render = () => {
    img.src = lbEl.images[lbEl.i];
    count.textContent = `${toFa(lbEl.i + 1)} از ${toFa(lbEl.images.length)}`;
  };
  render();

  const nav = (dir) => {
    lbEl.i = (lbEl.i + dir + lbEl.images.length) % lbEl.images.length;
    render();
  };
  wrap.querySelector(".lb-close").addEventListener("click", closeLightbox);
  wrap.querySelector(".lb-nav.prev").addEventListener("click", () => nav(-1));
  wrap.querySelector(".lb-nav.next").addEventListener("click", () => nav(1));
  wrap.addEventListener("click", (e) => { if (e.target === wrap) closeLightbox(); });
  const onKey = (e) => {
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowRight") nav(1);
    if (e.key === "ArrowLeft") nav(-1);
  };
  document.addEventListener("keydown", onKey);
  lbEl.onKey = onKey;
}

export function closeLightbox() {
  if (!lbEl) return;
  document.removeEventListener("keydown", lbEl.onKey);
  lbEl.wrap.classList.remove("open");
  document.body.style.overflow = "";
  setTimeout(() => lbEl?.wrap.remove(), 240);
  lbEl = null;
}

/* ---------- کپی در کلیپ‌بورد ---------- */
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); return true; } catch { return false; }
    finally { ta.remove(); }
  }
}

export { buildUrl };