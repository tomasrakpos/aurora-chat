# فروشگاه آرورا — Aurora Store

فروشگاه اینترنتی فارسی (RTL) با طراحی مینیمال و مدرن — بدون هیچ وابستگی بیلد؛ فقط استاتیک + ES Module.

## اجرا

```bash
# سرور توسعه
npm run dev          # یا: python3 -m http.server 8080 --bind 0.0.0.0
# سپس: http://localhost:8080
```

هیچ گام بیلدی لازم نیست. همه‌ی assetها (فونت وزیرمتن، تصاویر، CSS/JS) self-hosted هستند.

## تست‌ها

```bash
npm i                # فقط jsdom (dev)
npm test             # جریان‌های داده + تعاملات UI + smoke همه‌ی صفحات
npm run smoke        # فقط smoke تست صفحات
node tools/build-pages.mjs   # بازتولید فایل‌های HTML از قالب واحد
```

## ساختار

```
assets/            فونت وزیرمتن + تصاویر بهینه‌شده (products/categories/hero/banners/blog)
css/
  tokens.css      طراحی سیستم: رنگ، فاصله، شعاع، سایه، breakpoint
  base.css         ریست، تایپوگرافی، ابزارهای کمکی
  layout.css       هدر، مگامنو، کشوی موبایل، فوتر
  components.css   دکمه/کارت/مودال/توست/فیلتر/استاره/…
  pages.css        استایل اختصاصی صفحات
js/
  core/            utils، icons، toast، cart-math، shop-state (localStorage + pubsub)
  data/
    seed.js        کاتالوگ نمونه (دسته/برند/محصول/کاربر/سفارش/مقالات/کد تخفیف)
    repository.js  لایه‌ی انتزاعی داده (Repo) — تنها نقطه‌ی تماس UI با داده
    supabase-adapter.js  اسکلت اتصال به Supabase (خاموش؛ آماده‌ی فعال‌سازی)
  components/      layout (هدر/فوتر)، product-card، carousel، hero-slider، filters، reviews، ui
  pages/           ماژول هر صفحه: home، shop، product، cart، checkout، auth، account، admin، misc
tools/
  build-pages.mjs  سازنده‌ی HTML صفحات از قالب مشترک
  process-images.sh  پایپ‌لاین بهینه‌سازی تصاویر (ImageMagick)
tests/             تست جریان‌ها و تعاملات (jsdom)
chat/              اپ چت قدیمی (فقط بایگانی — بی‌ربط به فروشگاه)
```

## حساب‌های نمونه

| نقش | ایمیل | رمز |
|---|---|---|
| مدیر | `admin@aurora.shop` | `admin123` |
| کاربر | `demo@aurora.shop` | `123456` |

در checkout، کارت شروع‌شده با `0000` جریان خطای درگاه را شبیه‌سازی می‌کند.

## اتصال backend واقعی

UI فقط از طریق `js/data/repository.js` با داده حرف می‌زند. برای backend:

1. `SUPABASE_MODE` را در `js/data/supabase-adapter.js` فعال کنید و کلیدها را بگذارید.
2. پیاده‌سازی هر متد `Repo` را به فراخوانی adapter وصل کنید (امضاهَا ثابت‌اند).
3. هیچ تغییری در صفحات/کامپوننت‌ها لازم نیست.

> تصاویر خام source در `image-search/` نگه‌داشتة نمی‌شوند (در .gitignore)؛ خروجی بهینه‌شده در `assets/img/` است.