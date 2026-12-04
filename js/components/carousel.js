/* ============================================================
   آرورا — کاروسل افقی (اسنپ‌اسکرول + فلش‌ها)
   ============================================================ */
import { icon } from "../core/icons.js";

/**
 * مقداردهی به کاروسل‌های داخل container
 * ساختار: .carousel > .carousel-track + دو .car-btn
 */
export function bindCarousels(scope = document) {
  scope.querySelectorAll(".carousel[data-car]").forEach((car) => {
    if (car.dataset.carBound) return;
    car.dataset.carBound = "1";
    const track = car.querySelector(".carousel-track");
    const prev = car.querySelector(".car-btn.prev");
    const next = car.querySelector(".car-btn.next");
    if (!track) return;

    const step = () => {
      const item = track.firstElementChild;
      const gap = parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap || 14);
      return (item?.offsetWidth || 240) + gap;
    };

    const update = () => {
      const max = track.scrollWidth - track.clientWidth - 4;
      prev?.classList.toggle("disabled", track.scrollLeft <= 4);
      next?.classList.toggle("disabled", track.scrollLeft >= max);
    };

    /* RTL: scrollLeft منفی است — از مقدار مطلق استفاده می‌کنیم */
    const absLeft = () => Math.abs(track.scrollLeft);
    const upd = () => {
      const max = track.scrollWidth - track.clientWidth - 4;
      prev?.classList.toggle("disabled", absLeft() <= 4);
      next?.classList.toggle("disabled", absLeft() >= max);
    };

    next?.addEventListener("click", () => track.scrollBy({ left: -step(), behavior: "smooth" }));
    prev?.addEventListener("click", () => track.scrollBy({ left: step(), behavior: "smooth" }));
    track.addEventListener("scroll", upd, { passive: true });
    window.addEventListener("resize", upd);
    upd();
  });
}

/** ساخت HTML یک کاروسل آماده */
export function carouselHtml(id, inner, { btns = true } = {}) {
  return `
  <div class="carousel" data-car id="${id}">
    ${btns ? `<button class="car-btn prev" aria-label="قبلی">${icon("chevron-right")}</button>` : ""}
    <div class="carousel-track">${inner}</div>
    ${btns ? `<button class="car-btn next" aria-label="بعدی">${icon("chevron-left")}</button>` : ""}
  </div>`;
}