/* ============================================================
   آرورا — سیستم نظرات و امتیازدهی
   خلاصه‌ی امتیازها + فهرست نظرات + فرم ثبت دیدگاه
   ============================================================ */
import { icon } from "../core/icons.js";
import { toFa, fmtDate, escapeHtml } from "../core/utils.js";
import { Repo } from "../data/repository.js";
import { session } from "../core/shop-state.js";
import { toast } from "../core/toast.js";

/** خلاصه: میانگین + توزیع */
export function reviewSummaryHtml(stats) {
  const total = stats.count || 1;
  const rows = [5, 4, 3, 2, 1].map((star) => {
    const n = stats.dist[star - 1] || 0;
    const pct = Math.round((n / total) * 100);
    return `<div class="rs-bar-row"><span>${toFa(star)} ستاره</span><span class="rs-bar"><i style="width:${pct}%"></i></span><span>${toFa(n)}</span></div>`;
  }).join("");
  return `
  <div class="review-summary">
    <div class="rs-avg">
      <div class="num">${toFa(stats.avg || 0)}</div>
      <div class="fs-xs text-muted">از ۵</div>
    </div>
    <div class="rs-bars">${rows}</div>
  </div>`;
}

export function reviewListHtml(reviews) {
  if (!reviews.length) {
    return `<div class="empty-state" style="padding:34px 16px">
      <div class="es-icon">${icon("file-text")}</div>
      <div class="es-title">هنوز دیدگاهی ثبت نشده</div>
      <div class="es-sub">نخستین تجربه‌ی خود را با ما به اشتراک بگذارید.</div>
    </div>`;
  }
  return reviews.map((r) => `
  <article class="review-item">
    <div class="ri-head">
      <span class="ri-avatar">${escapeHtml(r.name?.[0] || "؟")}</span>
      <span>
        <span class="ri-name">${escapeHtml(r.name || "کاربر آرورا")}</span>
        ${r.verified ? `<span class="chip chip-success" style="margin-inline-start:6px">خرید تأییدشده</span>` : ""}
      </span>
      <span class="ri-date">${fmtDate(r.date)}</span>
    </div>
    <div style="margin-top:8px">${ratingStars(r.rating)}</div>
    ${r.title ? `<div class="ri-title">${escapeHtml(r.title)}</div>` : ""}
    <p class="ri-text">${escapeHtml(r.text)}</p>
    ${r.suggest ? `<div class="ri-meta"><span class="ri-suggest">${icon("check-circle")} این دیدگاه را به دیگران پیشنهاد می‌کنم</span></div>` : ""}
  </article>`).join("");
}

export function ratingStars(n) {
  let out = `<span class="stars">`;
  for (let i = 1; i <= 5; i++) out += `<span class="${i <= n ? "" : "off"}">${icon(i <= n ? "star_filled" : "star")}</span>`;
  return out + "</span>";
}

/** فرم ثبت دیدگاه با سه محور امتیازدهی */
export function reviewFormHtml(productId) {
  const user = session.get();
  const starRow = (name, label) => `
    <div class="rf-rating-row">
      <span>${label}</span>
      <span class="star-input" data-star-input="${name}">
        ${[1, 2, 3, 4, 5].map((i) => `<button type="button" data-v="${i}" aria-label="${label}: ${toFa(i)} ستاره">${icon(i <= 3 ? "star_filled" : "star")}</button>`).join("")}
      </span>
    </div>`;

  return `
  <form class="review-form-card" data-review-form data-product="${productId}" novalidate>
    <div class="rf-title">دیدگاه خود را بنویسید</div>
    ${starRow("quality", "کیفیت کالا")}
    ${starRow("price", "قیمت نسبت به کیفیت")}
    ${starRow("delivery", "نحوه‌ی ارسال")}
    <div class="form-grid" style="margin-top:14px">
      <div class="field ${user ? "" : ""}">
        <label>نام شما <span class="req">*</span></label>
        <input class="input" name="name" required value="${escapeHtml(user?.name || "")}" placeholder="نام خود را وارد کنید" />
      </div>
      <div class="field">
        <label>عنوان دیدگاه</label>
        <input class="input" name="title" maxlength="70" placeholder="مثلاً: کیفیت عالی" />
      </div>
    </div>
    <div class="field" style="margin-top:12px">
      <label>متن دیدگاه <span class="req">*</span></label>
      <textarea class="textarea" name="text" required minlength="15" placeholder="تجربه‌ی خود از خرید این کالا را بنویسید (حداقل ۱۵ حرف)"></textarea>
    </div>
    <label class="check" style="margin-top:12px">
      <input type="checkbox" name="suggest" checked /> این کالا را به دیگران پیشنهاد می‌کنم
    </label>
    <div class="field has-error" data-form-error style="margin-top:10px"><span class="error-msg"></span></div>
    <button class="btn btn-primary" type="submit" style="margin-top:12px">${icon("edit")} ثبت دیدگاه</button>
  </form>`;
}

/** اتصال فرم + ستاره‌های تعاملی */
export function bindReviewForm(container, productId, onSubmitted) {
  const form = container.querySelector("[data-review-form]");
  if (!form) return;

  const ratings = { quality: 0, price: 0, delivery: 0 };

  container.querySelectorAll("[data-star-input]").forEach((group) => {
    const name = group.dataset.starInput;
    const btns = [...group.querySelectorAll("button")];
    const paint = (n) => btns.forEach((b, i) => {
      b.classList.toggle("on", i < n);
      b.innerHTML = icon(i < n ? "star_filled" : "star");
    });
    btns.forEach((b, i) => {
      b.addEventListener("click", () => { ratings[name] = i + 1; paint(i + 1); });
      b.addEventListener("mouseenter", () => paint(i + 1));
      group.addEventListener("mouseleave", () => paint(ratings[name]));
    });
    paint(0);
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errBox = form.querySelector("[data-form-error]");
    const err = (msg) => {
      errBox.classList.add("has-error");
      errBox.querySelector(".error-msg").textContent = msg;
    };
    errBox.classList.remove("has-error");

    const fd = new FormData(form);
    const name = String(fd.get("name") || "").trim();
    const title = String(fd.get("title") || "").trim();
    const text = String(fd.get("text") || "").trim();
    const suggest = Boolean(fd.get("suggest"));

    if (!name) return err("نام خود را وارد کنید.");
    if (text.length < 15) return err("متن دیدگاه باید حداقل ۱۵ حرف باشد.");
    const overall = Math.round((ratings.quality + ratings.price + ratings.delivery) / 3) || 0;
    if (!overall) return err("لطفاً ستاره‌ی حداقل یکی از محورهای امتیازدهی را انتخاب کنید.");

    await Repo.addReview({ productId, userId: session.get()?.id || null, name, rating: overall, title, text, suggest, verified: Boolean(session.get()) });
    form.reset();
    Object.keys(ratings).forEach((k) => (ratings[k] = 0));
    container.querySelectorAll("[data-star-input] button").forEach(() => {});
    toast("دیدگاه شما ثبت شد. سپاس از بازخوردتان!", "success");
    onSubmitted?.();
  });
}