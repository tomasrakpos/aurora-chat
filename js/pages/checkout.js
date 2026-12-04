/* ============================================================
   آرورا — فرآیند خرید مرحله‌ای
   ۱) گیرنده  ۲) آدرس و ارسال  ۳) بررسی سفارش  ۴) پرداخت  ۵) نتیجه
   ============================================================ */
import { mountLayout } from "../components/layout.js";
import { Repo } from "../data/repository.js";
import { session, cart, couponState, notifications, refreshBadges } from "../core/shop-state.js";
import { PROVINCES } from "../data/seed.js";
import { SHIPPING_METHODS, cartTotals, shippingCost } from "../core/cart-math.js";
import { toast } from "../core/toast.js";
import { icon } from "../core/icons.js";
import { fmtPrice, fmtPriceNum, toFa, escapeHtml, isValidMobile, isValidEmail, makeTraceCode } from "../core/utils.js";
import { breadcrumbHtml } from "../components/ui.js";

const STEPS = ["اطلاعات گیرنده", "آدرس و روش ارسال", "بررسی سفارش", "پرداخت", "نتیجه"];
let step = 0;
let form = {};
let shipMethod = "express";
let payMethod = "card";
let placedOrder = null;

/* ---------- اجزای مشترک ---------- */
function stepsHtml() {
  return `<div class="steps">${STEPS.map((label, i) => `
    <span class="step ${i === step ? "active" : ""} ${i < step ? "done" : ""}">
      <span class="st-num">${i < step ? "✓" : toFa(i + 1)}</span>
      <span class="st-label">${label}</span>
    </span>
    ${i < STEPS.length - 1 ? `<span class="step-line ${i < step ? "done" : ""}"></span>` : ""}`).join("")}
  </div>`;
}

async function summaryCard() {
  const lines = cart.items();
  const products = await Promise.all(lines.map((l) => Repo.productById(l.productId)));
  const rows = lines.map((l, i) => ({ line: l, p: products[i] })).filter((r) => r.p);
  const items = rows.map((r) => ({ productId: r.p.id, price: r.p.price, qty: r.line.qty, category: r.p.cat }));
  const totals = cartTotals(items, { coupon: couponState.get(), shipping: shipMethod });
  return { rows, items, totals };
}

/* ---------- مراحل ---------- */
function stepReceiver() {
  const user = session.get();
  const addrs = user?.addresses || [];
  return `
  <div class="co-panel">
    <div class="cp-title">${icon("user")} اطلاعات گیرنده</div>
    ${user ? "" : `<p class="fs-sm text-muted" style="margin-bottom:14px">برای ساخت حساب کاربری و پیگیری بهتر، می‌توانید بعداً وارد شوید؛ فعلاً به‌عنوان مهمان خرید کنید.</p>`}
    <div class="form-grid">
      <div class="field"><label>نام و نام خانوادگی <span class="req">*</span></label>
        <input class="input" name="name" value="${escapeHtml(form.name || user?.name || "")}" placeholder="نام گیرنده" /></div>
      <div class="field"><label>شماره موبایل <span class="req">*</span></label>
        <input class="input" name="phone" inputmode="tel" value="${escapeHtml(form.phone || user?.phone || "")}" placeholder="۰۹۱۲۳۴۵۶۷۸۹" dir="ltr" style="text-align:right" /></div>
      <div class="field full"><label>ایمیل (اختیاری)</label>
        <input class="input" name="email" type="email" value="${escapeHtml(form.email || user?.email || "")}" placeholder="you@example.com" dir="ltr" style="text-align:right" /></div>
    </div>
    ${addrs.length ? `
      <div class="field" style="margin-top:14px"><label>استفاده از آدرس ذخیره‌شده</label>
        <div class="vg-options">
          ${addrs.map((a, i) => `<button type="button" class="vg-opt" data-addr="${i}">${escapeHtml(a.alias || "آدرس")} — ${escapeHtml(a.city)}</button>`).join("")}
        </div>
      </div>` : ""}
    <div class="flex g12" style="margin-top:20px">
      <button class="btn btn-primary" data-next>ادامه ${icon("arrow-left", "", 15)}</button>
    </div>
  </div>`;
}

function stepShipping() {
  const user = session.get();
  const addrs = user?.addresses || [];
  return `
  <div class="co-panel">
    <div class="cp-title">${icon("map-pin")} آدرس ارسال</div>
    <div class="form-grid">
      <div class="field"><label>استان <span class="req">*</span></label>
        <select class="select" name="state">
          <option value="">انتخاب استان…</option>
          ${PROVINCES.map((p) => `<option ${form.state === p ? "selected" : ""}>${p}</option>`).join("")}
        </select></div>
      <div class="field"><label>شهر <span class="req">*</span></label>
        <input class="input" name="city" value="${escapeHtml(form.city || "")}" placeholder="شهر" /></div>
      <div class="field"><label>کد پستی</label>
        <input class="input" name="postal" inputmode="numeric" value="${escapeHtml(form.postal || "")}" placeholder="۱۰ رقم" dir="ltr" style="text-align:right" /></div>
      <div class="field"><label>Alias آدرس (اختیاری)</label>
        <input class="input" name="alias" value="${escapeHtml(form.alias || "")}" placeholder="خانه / محل کار" /></div>
      <div class="field full"><label>آدرس کامل <span class="req">*</span></label>
        <textarea class="textarea" name="address" placeholder="خیابان، کوچه، پلاک، واحد…">${escapeHtml(form.address || "")}</textarea></div>
    </div>
  </div>

  <div class="co-panel" style="margin-top:16px">
    <div class="cp-title">${icon("truck")} روش ارسال</div>
    ${SHIPPING_METHODS.map((m) => {
      const price = shippingCost(m.id, (form._subtotal || 0));
      return `
      <div class="ship-option ${shipMethod === m.id ? "selected" : ""}" data-ship="${m.id}">
        <span class="so-radio"></span>
        <span><span class="so-name">${m.name}</span><br><span class="so-desc">${m.desc}</span></span>
        <span class="so-price ${price === 0 ? "free" : ""}">${price === 0 ? "رایگان" : fmtPrice(price)}</span>
      </div>`;
    }).join("")}
    <div class="flex g12" style="margin-top:18px">
      <button class="btn btn-ghost" data-back>${icon("arrow-right", "", 15)} مرحله قبل</button>
      <button class="btn btn-primary" data-next>بررسی سفارش ${icon("arrow-left", "", 15)}</button>
    </div>
  </div>`;
}

async function stepReview() {
  const { rows, totals } = await summaryCard();
  return `
  <div class="co-panel">
    <div class="cp-title">${icon("package")} بررسی سفارش</div>
    ${rows.map(({ line, p }) => `
      <div class="order-review-line">
        <span class="flex g8 aic">
          <img src="assets/img/products/${p.img}" alt="" style="width:44px;height:54px;object-fit:cover;border-radius:6px;background:var(--bg-soft)" />
          <span>${escapeHtml(p.title)}${line.variant?.size ? ` — سایز ${escapeHtml(line.variant.size)}` : ""}${line.variant?.color ? ` — ${escapeHtml(line.variant.color)}` : ""}</span>
        </span>
        <span>${toFa(line.qty)} × ${fmtPriceNum(p.price)} <b class="text-brand" style="margin-inline-start:8px">${fmtPriceNum(p.price * line.qty)} تومان</b></span>
      </div>`).join("")}
    <div class="order-review-line"><span>گیرنده</span><span>${escapeHtml(form.name || "")} — ${escapeHtml(form.phone || "")}</span></div>
    <div class="order-review-line"><span>آدرس</span><span style="max-width:50ch;text-align:left">${escapeHtml(`${form.address || ""}، ${form.city || ""}، ${form.state || ""}`)}</span></div>
    <div class="order-review-line"><span>روش ارسال</span><span>${SHIPPING_METHODS.find((m) => m.id === shipMethod)?.name || ""}</span></div>
    ${couponState.get() ? `<div class="order-review-line"><span>کد تخفیف</span><span class="text-success">${escapeHtml(couponState.get().code)}</span></div>` : ""}
    <div class="flex g12" style="margin-top:18px">
      <button class="btn btn-ghost" data-back>${icon("arrow-right", "", 15)} مرحله قبل</button>
      <button class="btn btn-primary" data-next>رفتن به پرداخت ${icon("arrow-left", "", 15)}</button>
    </div>
  </div>`;
}

function stepPay() {
  return `
  <div class="co-panel">
    <div class="cp-title">${icon("card")} روش پرداخت</div>
    <div class="pay-methods">
      <div class="pay-method ${payMethod === "card" ? "selected" : ""}" data-pay="card">${icon("card")} پرداخت آنلاین با درگاه بانکی</div>
      <div class="pay-method ${payMethod === "wallet" ? "selected" : ""}" data-pay="wallet">${icon("wallet")} کیف پول آرورا</div>
      <div class="pay-method ${payMethod === "cod" ? "selected" : ""}" data-pay="cod">${icon("truck")} پرداخت در محل</div>
    </div>
    <div data-pay-body>
      ${payMethod === "card" ? `
      <div class="form-grid">
        <div class="field full"><label>شماره کارت <span class="req">*</span></label>
          <input class="input" name="cardNo" inputmode="numeric" maxlength="19" placeholder="۶۲۱۰ ۱۲۳۴ ۵۶۷۸ ۹۰۱۲" dir="ltr" style="text-align:right;letter-spacing:2px" /></div>
        <div class="field"><label>رمز دوم (CVV2) <span class="req">*</span></label>
          <input class="input" name="cvv2" inputmode="numeric" maxlength="4" placeholder="********" dir="ltr" style="text-align:right" /></div>
        <div class="field"><label>تاریخ انقضا</label>
          <input class="input" name="exp" placeholder="۰۹/۰۷" dir="ltr" style="text-align:right" /></div>
        <div class="field full"><label>نام دارنده کارت</label>
          <input class="input" name="cardName" placeholder="همان روی کارت" /></div>
      </div>` : ""}
      ${payMethod === "wallet" ? `
      <div class="wallet-card" style="max-width:420px">
        <div class="w-label">موجودی کیف پول آرورا</div>
        <div class="w-amount">${fmtPriceNum(session.get()?.wallet || 0)} <small>تومان</small></div>
      </div>
      <p class="fs-sm text-muted" style="margin-top:10px">مبلغ سفارش بلافاصله از کیف پول کسر می‌شود.</p>` : ""}
      ${payMethod === "cod" ? `
      <p class="fs-sm text-2">هزینه سفارش هنگام تحویل، به‌صورت نقدی یا با کارت POS دریافت می‌شود. برای سفارش‌های بالای ۱۰ میلیون تومان، پرداخت در محل فعال نیست.</p>` : ""}
    </div>
    <div class="flex g12" style="margin-top:20px">
      <button class="btn btn-ghost" data-back>${icon("arrow-right", "", 15)} مرحله قبل</button>
      <button class="btn btn-primary btn-lg" data-final-pay>${icon("lock")} پرداخت و ثبت سفارش</button>
    </div>
  </div>`;
}

async function stepResult() {
  const o = placedOrder;
  if (!o) return "";
  const ok = o.payStatus !== "failed";
  return `
  <div class="co-panel pay-result ${ok ? "ok" : "fail"}">
    <div class="pr-icon">${icon(ok ? "check-circle" : "x", "", 44)}</div>
    <h2>${ok ? "پرداخت موفق — سفارش شما ثبت شد" : "پرداخت ناموفق"}</h2>
    <p>${ok ? "کد پیگیری سفارش را نگه دارید؛ وضعیت سفارش از این طریق قابل پیگیری است." : "تراکنش انجام نشد. می‌توانید مجدداً تلاش کنید یا روش پرداخت را تغییر دهید."}</p>
    ${ok ? `<div class="trace">${escapeHtml(o.trace)}</div>` : ""}
    <div class="flex g12 jcc" style="margin-top:24px">
      ${ok ? `<a class="btn btn-primary" href="track.html?trace=${encodeURIComponent(o.trace)}">پیگیری سفارش</a>
      <a class="btn btn-outline" href="account.html?tab=orders">سفارش‌های من</a>` : ""}
      <a class="btn btn-ghost" href="shop.html">بازگشت به فروشگاه</a>
    </div>
  </div>`;
}

/* ---------- رندر ---------- */
async function render() {
  const wrap = document.getElementById("checkout-wrap");
  const lines = cart.items();

  if (!lines.length && step < 4) {
    wrap.innerHTML = `
    ${breadcrumbHtml([{ label: "خانه", href: "index.html" }, { label: "سبد خرید", href: "cart.html" }, { label: "تسویه" }])}
    <div class="empty-state"><div class="es-icon">${icon("bag")}</div>
      <div class="es-title">سبد خرید خالی است</div><div class="es-sub">ابتدا کالایی به سبد اضافه کنید.</div>
      <a class="btn btn-primary" href="shop.html">مشاهده‌ی فروشگاه</a></div>`;
    return;
  }

  const { rows, items, totals } = await summaryCard();
  form._subtotal = totals.subtotal;

  wrap.innerHTML = `
  ${breadcrumbHtml([{ label: "خانه", href: "index.html" }, { label: "سبد خرید", href: "cart.html" }, { label: "فرآیند خرید" }])}
  ${stepsHtml()}
  <div class="co-grid">
    <div id="step-body">
      ${step === 0 ? stepReceiver()
        : step === 1 ? stepShipping()
        : step === 2 ? await stepReview()
        : step === 3 ? stepPay()
        : await stepResult()}
    </div>
    <aside class="summary-card">
      <div class="sc-title">سفارش شما</div>
      ${rows.slice(0, 4).map(({ line, p }) => `
        <div class="sum-row"><span style="max-width:24ch;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(p.title)}</span><span>${toFa(line.qty)} × ${fmtPriceNum(p.price)}</span></div>`).join("")}
      ${rows.length > 4 ? `<div class="sum-row text-muted"><span>و ${toFa(rows.length - 4)} کالای دیگر…</span><span></span></div>` : ""}
      <div class="sum-row" style="border-top:1px dashed var(--line-2);margin-top:8px;padding-top:10px"><span>جمع کالاها</span><span>${fmtPrice(totals.subtotal)}</span></div>
      ${totals.discount ? `<div class="sum-row"><span>تخفیف</span><span class="discount-val">− ${fmtPrice(totals.discount)}</span></div>` : ""}
      <div class="sum-row"><span>ارسال (${SHIPPING_METHODS.find((m) => m.id === shipMethod)?.name.split(" (")[0] || ""})</span><span>${totals.shipping ? fmtPrice(totals.shipping) : "رایگان"}</span></div>
      <div class="sum-row total"><span>قابل پرداخت</span><span>${fmtPrice(totals.total)}</span></div>
      <div class="fs-xs text-muted" style="margin-top:12px">${icon("lock", "", 12)} اتصال امن؛ اطلاعات کارت شما ذخیره نمی‌شود.</div>
    </aside>
  </div>`;

  bindStep(wrap, items, totals);
}

function bindStep(wrap, items, totals) {
  /* ذخیره‌ی فیلدهای فعلی قبل از رفتن به مرحله‌ی بعد */
  const collect = () => {
    wrap.querySelectorAll("[name]").forEach((el) => { form[el.name] = el.value; });
  };

  wrap.querySelectorAll("[data-addr]").forEach((b) => b.addEventListener("click", () => {
    const user = session.get();
    const a = user.addresses[Number(b.dataset.addr)];
    form = { ...form, city: a.city, state: a.state, postal: a.postal, address: a.text, alias: a.alias, phone: a.phone, name: a.receiver };
    wrap.querySelectorAll("[data-addr]").forEach((x) => x.classList.remove("selected"));
    b.classList.add("selected");
    toast("آدرس ذخیره‌شده استفاده شد", "info");
  }));

  wrap.querySelectorAll("[data-ship]").forEach((el) => el.addEventListener("click", () => {
    collect();
    shipMethod = el.dataset.ship;
    render();
  }));

  wrap.querySelectorAll("[data-pay]").forEach((el) => el.addEventListener("click", () => {
    payMethod = el.dataset.pay;
    render();
  }));

  wrap.querySelector("[data-back]")?.addEventListener("click", () => {
    collect();
    step = Math.max(0, step - 1);
    render();
  });

  wrap.querySelector("[data-next]")?.addEventListener("click", () => {
    collect();
    if (step === 0) {
      if (!form.name?.trim()) return toast("نام گیرنده را وارد کنید", "error");
      if (!isValidMobile(form.phone)) return toast("شماره موبایل معتبر نیست (مثال: ۰۹۱۲۳۴۵۶۷۸۹)", "error");
      if (form.email && !isValidEmail(form.email)) return toast("ایمیل معتبر نیست", "error");
    }
    if (step === 1) {
      if (!form.state) return toast("استان را انتخاب کنید", "error");
      if (!form.city?.trim()) return toast("شهر را وارد کنید", "error");
      if (!form.address || form.address.trim().length < 10) return toast("آدرس کامل را وارد کنید", "error");
      if (form.postal && !/^\d{10}$/.test(form.postal.replace(/[^\d]/g, ""))) return toast("کد پستی باید ۱۰ رقم باشد", "error");
    }
    step += 1;
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  wrap.querySelector("[data-final-pay]")?.addEventListener("click", async () => {
    collect();
    const user = session.get();

    /* اعتبارسنجی پرداخت */
    if (payMethod === "card") {
      const no = (form.cardNo || "").replace(/[^\d]/g, "");
      if (no.length !== 16) return toast("شماره کارت باید ۱۶ رقم باشد", "error");
      const cvv = (form.cvv2 || "").replace(/[^\d]/g, "");
      if (cvv.length !== 4) return toast("رمز ثانویه (CVV2) باید ۴ رقم باشد", "error");
    }
    if (payMethod === "wallet" && (user?.wallet || 0) < totals.total) {
      return toast("موجودی کیف پول کافی نیست", "error");
    }
    if (payMethod === "cod" && totals.total > 10_000_000) {
      return toast("پرداخت در محل برای این مبلغ فعال نیست", "error");
    }

    /* شبیه‌سازی درگاه — با کارت ۱۲ رقمی آخر شکست می‌خورد تا جریان خطا هم دیده شود */
    const cardNo = (form.cardNo || "").replace(/[^\d]/g, "");
    const failed = payMethod === "card" && cardNo.startsWith("0000");

    const order = {
      trace: makeTraceCode(),
      userId: user?.id || "guest",
      status: failed ? "pending" : (payMethod === "cod" ? "pending" : "paid"),
      payMethod,
      payStatus: failed ? "failed" : (payMethod === "cod" ? "pending" : "paid"),
      items: items.map((it) => ({ ...it })),
      receiver: { name: form.name, phone: form.phone },
      address: `${form.address || ""}، ${form.city || ""}، ${form.state || ""}`,
      shipping: shipMethod,
      couponCode: couponState.get()?.code || null,
      subtotal: totals.subtotal,
      discount: totals.discount,
      shippingCost: totals.shipping,
      total: totals.total,
      timeline: [{ status: "placed", at: new Date().toISOString(), desc: "سفارش ثبت شد" }],
    };

    const btn = wrap.querySelector("[data-final-pay]");
    btn.disabled = true;
    btn.innerHTML = `${icon("spinner", "spin")} در حال انتقال به درگاه…`;

    const saved = await Repo.createOrder(order);

    if (payMethod === "wallet" && !failed) {
      await Repo.updateUser(user.email, { wallet: (user.wallet || 0) - totals.total, clubPoints: (user.clubPoints || 0) + Math.floor(totals.total / 100000) });
      session.set({ ...user, wallet: user.wallet - totals.total });
    }

    if (!failed) {
      cart.clear();
      couponState.clear();
      notifications.push({ title: "سفارش ثبت شد", body: `سفارش به کد پیگیری ${saved.trace} ثبت شد.`, icon: "package" });
    }

    placedOrder = failed ? null : saved;
    if (failed) {
      step = 4; /* صفحه نتیجه‌ی ناموفق */
      placedOrder = { ...saved, payStatus: "failed" };
    }
    render();
    window.scrollTo({ top: 0 });
  });
}

async function boot() {
  await mountLayout();
  const user = session.get();
  if (!user) {
    /* مهمان هم می‌تواند بخرد، اما برای پیگیری بهتر ورود توصیه می‌شود */
    toast("برای پیگیری بهتر سفارش، می‌توانید وارد حساب شوید", "info", 4000);
  }
  await render();
  document.title = "تسویه حساب | آرورا";
}

boot();