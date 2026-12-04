/* ============================================================
   آرورا — ورود / ثبت‌نام
   ============================================================ */
import { mountLayout } from "../components/layout.js";
import { Repo } from "../data/repository.js";
import { session } from "../core/shop-state.js";
import { toast } from "../core/toast.js";
import { icon } from "../core/icons.js";
import { escapeHtml, isValidEmail, isValidMobile } from "../core/utils.js";

const params = new URLSearchParams(location.search);
let mode = params.get("mode") === "register" ? "register" : "login";
const next = params.get("next") || "index.html";

function tabsHtml() {
  return `
  <div class="tabs" style="justify-content:center;margin-bottom:22px">
    <button class="tab ${mode === "login" ? "active" : ""}" data-mode="login">${icon("user")} ورود</button>
    <button class="tab ${mode === "register" ? "active" : ""}" data-mode="register">${icon("sparkle")} ثبت‌نام</button>
  </div>`;
}

function loginHtml() {
  return `
  <form class="auth-card" data-form="login" novalidate>
    <h1 class="auth-title">خوش برگشتید!</h1>
    <p class="auth-sub">برای ورود، ایمیل و رمز عبور خود را وارد کنید.</p>
    <div class="field"><label>ایمیل <span class="req">*</span></label>
      <input class="input" name="email" type="email" dir="ltr" style="text-align:right" placeholder="you@example.com" /></div>
    <div class="field"><label>رمز عبور <span class="req">*</span></label>
      <input class="input" name="password" type="password" placeholder="••••••••" /></div>
    <div class="field has-error" data-error><span class="error-msg"></span></div>
    <button class="btn btn-primary btn-lg btn-block" type="submit">ورود به حساب</button>
    <div class="demo-box">
      <b>حساب‌های نمایشی:</b><br />
      کاربر عادی — demo@aurora.shop / 123456<br />
      مدیر فروشگاه — admin@aurora.shop / admin123
    </div>
  </form>`;
}

function registerHtml() {
  return `
  <form class="auth-card" data-form="register" novalidate>
    <h1 class="auth-title">ثبت‌نام در آرورا</h1>
    <p class="auth-sub">با ساخت حساب، پیگیری سفارش و باشگاه مشتریان فعال می‌شود.</p>
    <div class="field"><label>نام و نام خانوادگی <span class="req">*</span></label>
      <input class="input" name="name" placeholder="نام شما" /></div>
    <div class="field"><label>ایمیل <span class="req">*</span></label>
      <input class="input" name="email" type="email" dir="ltr" style="text-align:right" placeholder="you@example.com" /></div>
    <div class="field"><label>شماره موبایل <span class="req">*</span></label>
      <input class="input" name="phone" inputmode="tel" dir="ltr" style="text-align:right" placeholder="۰۹۱۲۳۴۵۶۷۸۹" /></div>
    <div class="field"><label>رمز عبور <span class="req">*</span></label>
      <input class="input" name="password" type="password" placeholder="حداقل ۶ حرف" /></div>
    <label class="check" style="margin:6px 0 14px">
      <input type="checkbox" name="terms" /> <span><a href="terms.html" class="text-brand">قوانین و مقررات</a> را خوانده‌ام و می‌پذیرم</span>
    </label>
    <div class="field has-error" data-error><span class="error-msg"></span></div>
    <button class="btn btn-primary btn-lg btn-block" type="submit">ساخت حساب کاربری</button>
  </form>`;
}

async function bind() {
  const wrap = document.getElementById("auth-wrap");

  wrap.querySelectorAll("[data-mode]").forEach((t) => t.addEventListener("click", () => {
    mode = t.dataset.mode;
    paint();
    history.replaceState(null, "", `auth.html?mode=${mode}`);
  }));

  const showError = (form, msg) => {
    const box = form.querySelector("[data-error]");
    box.classList.add("has-error");
    box.querySelector(".error-msg").textContent = msg;
  };

  wrap.querySelector("[data-form='login']")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const email = String(fd.get("email") || "").trim();
    const password = String(fd.get("password") || "");
    if (!isValidEmail(email)) return showError(e.target, "ایمیل معتبر نیست.");
    if (!password) return showError(e.target, "رمز عبور را وارد کنید.");

    const res = await Repo.findUser(email, password);
    if (!res.ok) return showError(e.target, res.reason);
    session.set(res.user);
    toast(`خوش آمدید، ${res.user.name} عزیز`, "success");
    location.href = res.user.role === "admin" ? "admin.html" : next;
  });

  wrap.querySelector("[data-form='register']")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const name = String(fd.get("name") || "").trim();
    const email = String(fd.get("email") || "").trim();
    const phone = String(fd.get("phone") || "").trim();
    const password = String(fd.get("password") || "");
    if (name.length < 3) return showError(e.target, "نام کامل خود را وارد کنید.");
    if (!isValidEmail(email)) return showError(e.target, "ایمیل معتبر نیست.");
    if (!isValidMobile(phone)) return showError(e.target, "شماره موبایل معتبر نیست.");
    if (password.length < 6) return showError(e.target, "رمز عبور باید حداقل ۶ حرف باشد.");
    if (!fd.get("terms")) return showError(e.target, "باید قوانین و مقررات را بپذیرید.");

    const res = await Repo.registerUser({ name, email, phone, password });
    if (!res.ok) return showError(e.target, res.reason);
    session.set(res.user);
    toast("ثبت‌نام شما با موفقیت انجام شد 🌸", "success");
    location.href = next;
  });
}

function paint() {
  const wrap = document.getElementById("auth-wrap");
  wrap.innerHTML = `${tabsHtml()}${mode === "login" ? loginHtml() : registerHtml()}`;
  bind();
}

async function boot() {
  await mountLayout();
  paint();
  document.title = mode === "login" ? "ورود | آرورا" : "ثبت‌نام | آرورا";
}

boot();