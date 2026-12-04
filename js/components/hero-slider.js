/* ============================================================
   آرورا — اسلایدر قهرمان صفحه اصلی
   ============================================================ */
import { icon } from "../core/icons.js";

export function heroSliderHtml(slides) {
  if (!slides.length) return "";
  return `
  <div class="hero" data-hero>
    <div class="slides">
      ${slides.map((s) => `
        <a class="slide ${s.theme === "dark" ? "on-dark" : ""}" href="${s.href || "#"}">
          <img src="${s.image}" alt="${s.title}" ${s.id === slides[0].id ? "" : 'loading="lazy"'} />
          <span class="slide-content">
            <span class="slide-kicker">${s.kicker || ""}</span>
            <span class="slide-title">${s.title}</span>
            <span class="slide-sub">${s.sub || ""}</span>
            ${s.cta ? `<span class="btn btn-primary slide-cta">${s.cta.label} ${icon("arrow-left", "", 15)}</span>` : ""}
          </span>
        </a>`).join("")}
    </div>
    <button class="hero-arrow prev" data-hero-prev aria-label="اسلاید قبلی">${icon("chevron-right")}</button>
    <button class="hero-arrow next" data-hero-next aria-label="اسلاید بعدی">${icon("chevron-left")}</button>
    <div class="hero-dots">
      ${slides.map((_, i) => `<button data-hero-dot="${i}" class="${i === 0 ? "active" : ""}" aria-label="اسلاید ${i + 1}"></button>`).join("")}
    </div>
  </div>`;
}

export function bindHeroSlider(root = document) {
  const hero = root.querySelector("[data-hero]");
  if (!hero) return;
  const slidesEl = hero.querySelector(".slides");
  const total = slidesEl.children.length;
  let index = 0;
  let timer = null;
  let paused = false;

  const go = (i) => {
    index = (i + total) % total;
    /* RTL: جهت جابه‌جایی معکوس است */
    slidesEl.style.transform = `translateX(${index * 100}%)`;
    hero.querySelectorAll("[data-hero-dot]").forEach((d, di) => d.classList.toggle("active", di === index));
    hero.querySelectorAll(".slide").forEach((s, si) => (s.style.pointerEvents = si === index ? "" : "none"));
  };

  const start = () => {
    stop();
    timer = setInterval(() => { if (!paused) go(index + 1); }, 5200);
  };
  const stop = () => { if (timer) clearInterval(timer); timer = null; };

  hero.querySelector("[data-hero-next]")?.addEventListener("click", (e) => { e.preventDefault(); go(index + 1); start(); });
  hero.querySelector("[data-hero-prev]")?.addEventListener("click", (e) => { e.preventDefault(); go(index - 1); start(); });
  hero.querySelectorAll("[data-hero-dot]").forEach((d) =>
    d.addEventListener("click", (e) => { e.preventDefault(); go(Number(d.dataset.heroDot)); start(); }));

  hero.addEventListener("mouseenter", () => { paused = true; });
  hero.addEventListener("mouseleave", () => { paused = false; });

  /* سوایپ لمسی */
  let startX = null;
  hero.addEventListener("touchstart", (e) => { startX = e.touches[0].clientX; }, { passive: true });
  hero.addEventListener("touchend", (e) => {
    if (startX === null) return;
    const dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 48) go(index + (dx < 0 ? 1 : -1));
    startX = null;
  }, { passive: true });

  go(0);
  start();
}