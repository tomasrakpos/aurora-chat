/* ============================================================
   smoke-test.mjs — تست دودِ صفحات آرورا بدون مرورگر
   هر صفحه را در jsdom بارگذاری می‌کند، ماژول واقعی‌اش را
   import می‌کند و خطاهای کنسول/rag را می‌سنجد.
   اجرا:  node tools/smoke-test.mjs
   (نیاز به jsdom:  npm i -D jsdom)
   ============================================================ */
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { JSDOM, VirtualConsole } from "jsdom";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const PAGES = [
  ["index.html", "js/pages/home.js", ["#site-header .logo", "#site-footer", "#home .section", ".cat-tiles"]],
  ["shop.html", "js/pages/shop.js", ["#site-header .logo", "#toolbar .listing-count", "#grid .product-card", "#filter-aside .filter-panel"]],
  ["product.html", "js/pages/product.js", ["#site-header .logo", ".pdp-layout", ".pdp-info"]],
  ["cart.html", "js/pages/cart.js", ["#site-header .logo", "#cart-wrap"]],
  ["checkout.html", "js/pages/checkout.js", ["#site-header .logo", "#checkout-wrap"]],
  ["auth.html", "js/pages/auth.js", ["#site-header .logo", "#auth-wrap .auth-card"]],
  ["account.html", "js/pages/account.js", ["#site-header .logo", "#account-wrap"]],
  ["admin.html", "js/pages/admin.js", ["#site-header .logo", "#admin-wrap"]],
  ["categories.html", "js/pages/misc.js", ["#site-header .logo", ".cats-directory .cat-dir-card"]],
  ["brands.html", "js/pages/misc.js", ["#site-header .logo", ".brands-grid .brand-tile"]],
  ["search.html", "js/pages/misc.js", ["#site-header .logo", ".search-hero"]],
  ["wishlist.html", "js/pages/misc.js", ["#site-header .logo", "#main"]],
  ["compare.html", "js/pages/misc.js", ["#site-header .logo", "#main"]],
  ["blog.html", "js/pages/misc.js", ["#site-header .logo", ".journal-grid .article-card"]],
  ["contact.html", "js/pages/misc.js", ["#site-header .logo", ".contact-grid"]],
  ["about.html", "js/pages/misc.js", ["#site-header .logo", ".about-stats"]],
  ["faq.html", "js/pages/misc.js", ["#site-header .logo", ".faq-item"]],
  ["terms.html", "js/pages/misc.js", ["#site-header .logo", ".prose"]],
  ["track.html", "js/pages/misc.js", ["#site-header .logo", ".track-box"]],
  ["404.html", "js/pages/misc.js", ["#site-header .logo", ".notfound"]],
  ["brand.html", "js/pages/misc.js", ["#site-header .logo", "#main"]],
  ["article.html", "js/pages/misc.js", ["#site-header .logo", "#main"]],
];

let failures = 0;

async function testPage(file, script, selectors) {
  const htmlPath = join(root, file);
  const html = readFileSync(htmlPath, "utf8");
  /* آدرس http تا localStorage در jsdom فعال باشد (سرور preview) */
  const url = `http://localhost:8080/${file}${
    file === "shop.html" ? "?cat=women-wear"
    : file === "product.html" ? "?id=w-coat-luna"
    : file === "brand.html" ? "?id=nila"
    : file === "article.html" ? "?slug=skin-morning-routine"
    : ""}`;

  const errors = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errors.push("jsdomError: " + e.message));
  vc.on("error", (...a) => errors.push("console.error: " + a.join(" ")));

  const dom = new JSDOM(html, { url, virtualConsole: vc, pretendToBeVisual: true, resources: undefined });
  const { window } = dom;

  /* --- گلوبال‌های لازم ماژول‌ها --- */
  const g = globalThis;
  g.window = window;
  g.document = window.document;
  try { g.navigator = window.navigator; } catch { /* Node 21+: navigator getter-only */ }
  g.location = window.location;
  g.history = window.history;
  g.localStorage = window.localStorage;
  g.sessionStorage = window.sessionStorage;
  g.CustomEvent = window.CustomEvent;
  g.Event = window.Event;
  g.MouseEvent = window.MouseEvent;
  g.KeyboardEvent = window.KeyboardEvent;
  g.getComputedStyle = window.getComputedStyle.bind(window);
  g.requestAnimationFrame = (fn) => setTimeout(() => fn(Date.now()), 0);
  g.cancelAnimationFrame = (id) => clearTimeout(id);
  g.matchMedia = window.matchMedia || ((q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  if (!window.matchMedia) window.matchMedia = g.matchMedia;
  g.IntersectionObserver = class { constructor(cb) { this.cb = cb; } observe() {} unobserve() {} disconnect() {} };
  g.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  g.scrollTo = () => {};
  window.scrollTo = () => {};
  window.alert = () => {};
  window.confirm = () => true;
  window.prompt = () => null;
  if (!window.HTMLCanvasElement.prototype.getContext) {
    window.HTMLCanvasElement.prototype.getContext = () => null;
  }

  try {
    const modUrl = pathToFileURL(join(root, script)).href + "?smoke=" + Math.random();
    await import(modUrl);

    /* فرصت برای promiseهای رندر */
    await new Promise((r) => setTimeout(r, 900));

    const missing = selectors.filter((sel) => !window.document.querySelector(sel));
    const real = errors.filter((e) => !/Could not parse CSS|not implemented/i.test(e));

    if (missing.length || real.length) {
      failures++;
      console.log(`✗ ${file}`);
      missing.forEach((m) => console.log(`    selector not found: ${m}`));
      real.slice(0, 5).forEach((e) => console.log(`    ${e.slice(0, 300)}`));
    } else {
      console.log(`✓ ${file}`);
    }
  } catch (e) {
    failures++;
    console.log(`✗ ${file} — THREW: ${e.message?.slice(0, 300)}`);
  } finally {
    dom.window.close();
    for (const k of ["window", "document", "location", "history", "localStorage", "sessionStorage", "CustomEvent", "Event", "MouseEvent", "KeyboardEvent", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame", "matchMedia", "IntersectionObserver", "ResizeObserver", "scrollTo"]) { try { delete g[k]; } catch { /* ignore */ } }
  }
}

console.log("— smoke test —");
for (const [file, script, sels] of PAGES) await testPage(file, script, sels);
console.log(failures ? `\n${failures} page(s) failed` : "\nALL PAGES PASS");
process.exit(failures ? 1 : 0);