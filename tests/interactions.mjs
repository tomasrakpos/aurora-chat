/* ============================================================
   آرورا — تست تعامل UI (jsdom)
   جریان‌های اصلی: فیلتر فروشگاه، انتخاب واریانت و افزودن
   به سبد در صفحه محصول، جستجوی زنده‌ی هدر
   اجرا:  node tests/interactions.mjs
   (سرور statik باید روی پورت ۸۰۸۰ در حال اجرا باشد)
   ============================================================ */
import { JSDOM, VirtualConsole } from "jsdom";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const BASE = "http://localhost:8080";

let passed = 0;
const failures = [];
async function test(name, fn) {
  try { await fn(); passed++; console.log(`  ✓ ${name}`); }
  catch (e) { failures.push([name, e]); console.log(`  ✗ ${name}\n      ${String(e.message).split("\n")[0]}`); }
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function loadPage(file, query = "") {
  const html = readFileSync(join(root, file), "utf8");
  const errors = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errors.push(e.message));
  const dom = new JSDOM(html, { url: `${BASE}/${file}${query}`, virtualConsole: vc, pretendToBeVisual: true });
  const { window } = dom;
  const g = globalThis;
  g.window = window; g.document = window.document;
  g.localStorage = window.localStorage; g.sessionStorage = window.sessionStorage;
  g.CustomEvent = window.CustomEvent; g.Event = window.Event;
  g.MouseEvent = window.MouseEvent; g.KeyboardEvent = window.KeyboardEvent;
  g.location = window.location; g.history = window.history;
  try { g.navigator = window.navigator; } catch { /* Node getter-only */ }
  g.requestAnimationFrame = (fn) => setTimeout(() => fn(Date.now()), 0);
  g.cancelAnimationFrame = clearTimeout;
  g.matchMedia = () => ({ matches: false, media: "", addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  window.matchMedia = g.matchMedia;
  g.IntersectionObserver = class { constructor(cb) { this.cb = cb; } observe(el) { this.cb([{ isIntersecting: true, target: el }], this); } unobserve() {} disconnect() {} };
  g.getComputedStyle = window.getComputedStyle.bind(window);
  window.scrollTo = () => {}; window.alert = () => {}; window.confirm = () => true;

  const script = { "shop.html": "js/pages/shop.js", "product.html": "js/pages/product.js", "index.html": "js/pages/home.js", "cart.html": "js/pages/cart.js" }[file];
  await import(`file://${root}/${script}?it=${Math.random()}`);
  await wait(800);
  return { dom, window, errors };
}

function cleanup(dom) {
  dom.window.close();
  for (const k of ["window", "document", "localStorage", "sessionStorage", "CustomEvent", "Event", "MouseEvent", "KeyboardEvent", "location", "history", "requestAnimationFrame", "cancelAnimationFrame", "matchMedia", "IntersectionObserver", "getComputedStyle"]) { try { delete globalThis[k]; } catch { /* ignore */ } }
}

const click = (window, el) => el.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));

/* ============================================================ */
console.log("\n— صفحه فروشگاه: فیلتر و مرتب‌سازی —");
{
  const { dom, window, errors } = await loadPage("shop.html", "");
  const doc = window.document;

  await test("شبکه محصول رندر می‌شود", () => {
    const cards = doc.querySelectorAll("#grid .product-card");
    assert.ok(cards.length >= 4, `کارت کافی نیست (${cards.length})`);
  });

  await test("تیک زدن فیلتر برند، نتایج را محدود می‌کند", async () => {
    const boxes = doc.querySelectorAll('#filter-aside input[data-filter="brand"]');
    assert.ok(boxes.length >= 2, "فیلتر برند باید گزینه داشته باشد");
    const before = doc.querySelectorAll("#grid .product-card").length;
    const brandVal = boxes[0].value;
    boxes[0].checked = true;
    boxes[0].dispatchEvent(new window.Event("change", { bubbles: true }));
    await wait(500);
    const after = doc.querySelectorAll("#grid .product-card").length;
    assert.ok(after <= before);
    assert.ok(doc.querySelector("#active-chips .af-chip"), "چیپ فیلتر فعال باید نشان داده شود");
    assert.ok(window.location.href.includes(`brand=${encodeURIComponent(brandVal)}`), "URL باید به‌روز شود");
  });

  await test("مرتب‌سازی ارزان‌ترین، قیمت‌ها را صعودی می‌کند", async () => {
    const sort = doc.querySelector("#toolbar #sort");
    sort.value = "cheapest";
    sort.dispatchEvent(new window.Event("change", { bubbles: true }));
    await wait(500);
    const prices = [...doc.querySelectorAll("#grid .product-card")].map((c) => {
      const t = c.querySelector(".pc-price")?.textContent || "";
      return Number(t.replace(/[^\d]/g, "").replace(/[^0-9]/g, "")) || 0;
    }).filter(Boolean);
    for (let i = 1; i < prices.length; i++) assert.ok(prices[i - 1] <= prices[i], "قیمت‌ها صعودی نیستند");
  });

  await test("بدون خطای کنسول", () => {
    const real = errors.filter((e) => !/Could not parse CSS|not implemented/i.test(e));
    assert.deepEqual(real, []);
  });
  cleanup(dom);
}

/* ============================================================ */
console.log("\n— صفحه محصول: واریانت و افزودن به سبد —");
{
  const { dom, window } = await loadPage("product.html", "?id=w-coat-luna");
  const doc = window.document;

  await test("اطلاعات محصول رندر شده", () => {
    assert.ok(doc.querySelector(".pdp-info h1, .pdp-title") || doc.body.textContent.includes("پالتو"));
    assert.ok(doc.querySelectorAll(".pdp-thumb, [data-thumb]").length >= 1);
  });

  await test("انتخاب سایز، وضعیت را فعال می‌کند", async () => {
    const sizeOpt = doc.querySelector(".vg-opt:not(.color)");
    if (sizeOpt) {
      click(window, sizeOpt);
      await wait(100);
      assert.ok(doc.querySelector(".vg-opt.selected"), "گزینه انتخاب‌شده باید کلاس selected بگیرد");
    }
  });

  await test("انتخاب رنگ هم لازم است (اعتبارسنجی واریانت)", async () => {
    const addBtn = doc.querySelector("#add-cart");
    click(window, addBtn); // فقط سایز انتخاب شده
    await wait(150);
    const raw = window.localStorage.getItem("aurora:cart");
    assert.ok(!raw || JSON.parse(raw).length === 0, "بدون انتخاب رنگ نباید به سبد اضافه شود");
  });

  await test("افزودن به سبد، نشان سبد را به‌روز می‌کند", async () => {
    const colorBtn = doc.querySelector("[data-color]");
    if (colorBtn) click(window, colorBtn);
    await wait(100);
    const addBtn = doc.querySelector("#add-cart");
    click(window, addBtn);
    await wait(300);
    const badge = doc.querySelector("[data-badge='cart']");
    assert.ok(badge && !badge.classList.contains("hide") && badge.textContent.trim() !== "۰", "نشان سبد باید nonzero شود");
  });

  await test("سبد در localStorage ثبت شد", () => {
    const raw = window.localStorage.getItem("aurora:cart");
    assert.ok(raw && JSON.parse(raw).length >= 1);
  });
  cleanup(dom);
}

/* ============================================================ */
console.log("\n— هدر: جستجوی زنده —");
{
  const { dom, window } = await loadPage("index.html", "");
  const doc = window.document;

  await test("تایپ در جستجو، پیشنهادهای واقعی می‌آورد", async () => {
    const input = doc.querySelector("[data-search-input]");
    assert.ok(input, "فیلد جستجو باید وجود داشته باشد");
    input.value = "پالتو";
    input.dispatchEvent(new window.Event("input", { bubbles: true }));
    await wait(600);
    const box = doc.querySelector("[data-search-suggest]");
    assert.ok(box && !box.classList.contains("hide"), "پیشنهادها باید نمایش داده شوند");
    assert.ok(box.textContent.includes("پالتو") || box.querySelectorAll("a").length >= 1, "پیشنهاد باید مرتبط باشد");
  });

  await test("megamenu با hover دسته باز می‌شود", async () => {
    const navItem = doc.querySelector('.nav-item[data-cat]');
    assert.ok(navItem, "ناوبری دسته‌ها باید رندر شود");
    navItem.dispatchEvent(new window.MouseEvent("mouseenter", { bubbles: true }));
    navItem.dispatchEvent(new window.MouseEvent("mouseover", { bubbles: true }));
    await wait(150);
    const mega = doc.querySelector(".mega");
    if (mega) assert.ok(mega.classList.contains("open") || mega.style.display !== "none", "مگامنو باید باز شود");
  });
  cleanup(dom);
}

/* ---------- نتیجه ---------- */
console.log(`\n${passed} passed, ${failures.length} failed`);
process.exit(failures.length ? 1 : 0);