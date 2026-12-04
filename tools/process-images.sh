#!/usr/bin/env bash
# =============================================================
#  آرورا — پردازش تصاویر محصولات و بنرها
#  ورودی: image-search/ (منابع) + assets/img/hero|banners (تولیدی)
#  خروجی: assets/img/products | categories | blog | hero | banners
#  COVER  = برش پرکننده (عکاسی لایف‌استایل/مدل)
#  FIT    =contain روی پس‌زمینه سفید (محصول با پس‌زمینه سفید)
# =============================================================
set -euo pipefail
cd "$(dirname "$0")/.."

SRC=image-search
OUT=assets/img
mkdir -p "$OUT/products" "$OUT/categories" "$OUT/blog" "$OUT/hero" "$OUT/banners"

Q="-quality 82 -strip"

cover() { # cover <src> <dst> <WxH>
  convert "$1" -resize "$3^" -gravity center -extent "$3" $Q "$2"
}
fit() { # fit <src> <dst> <WxH>
  convert "$1" -background white -alpha remove -resize "$3" -gravity center -extent "$3" $Q "$2"
}

P="$OUT/products"

# ---- پوشاک زنانه (مدل) ----
for i in 1 2 3 4 5; do cover "$SRC/c$i.jpg" "$P/c$i.jpg" 800x1000; done
for i in 1 2 3 4 5; do cover "$SRC/d$i.jpg" "$P/d$i.jpg" 800x1000; done
# ---- پوشاک مردانه ----
for i in 1 2 3 4 5; do cover "$SRC/m$i.jpg" "$P/m$i.jpg" 800x1000; done
# ---- کیف ----
for i in 1 2 3 4 5; do cover "$SRC/b$i.jpg" "$P/b$i.jpg" 800x1000; done
# ---- کفش (s2 واترمارک دارد، حذف) ----
for i in 1 3 4 5; do cover "$SRC/s$i."* "$P/s$i.jpg" 800x1000; done
# ---- آرایشی ----
for i in 1 3 4; do fit "$SRC/k$i.jpg" "$P/k$i.jpg" 800x1000; done
cover "$SRC/k2.jpg" "$P/k2.jpg" 800x1000
# ---- ظروف آشپزخانه ----
for i in 1 2 3 4 5; do fit "$SRC/t$i.jpg" "$P/t$i.jpg" 800x1000; done
# ---- دکور خانه ----
for i in 1 2 3 4 5; do cover "$SRC/h$i.jpg" "$P/h$i.jpg" 800x1000; done
# ---- البکه/لوازم الکترونیک ----
for i in 1 2 3 4 5; do fit "$SRC/e$i.jpg" "$P/e$i.jpg" 800x1000; done
# ---- جواهر (مدل + پرودکت‌شات) ----
for i in 1 2 4 5; do cover "$SRC/j$i.jpg" "$P/j$i.jpg" 800x1000; done
fit "$SRC/j3.jpg" "$P/j3.jpg" 800x1000
# ---- ساعت ----
for i in 1 2 3 4 5; do cover "$SRC/w$i.jpg" "$P/w$i.jpg" 800x1000; done
# ---- ورزشی ----
for i in 1 2 3 4 5; do fit "$SRC/f$i.jpg" "$P/f$i.jpg" 800x1000; done
# ---- سفر/کوله ----
for i in 1 2 3 4 5; do fit "$SRC/v$i.jpg" "$P/v$i.jpg" 800x1000; done
# ---- کتاب/لوازم‌التحریر ----
for i in 1 2 3 4 5; do cover "$SRC/n$i.jpg" "$P/n$i.jpg" 800x1000; done
# ---- خواروبار ----
for i in 2 3; do fit "$SRC/g$i."* "$P/g$i.jpg" 800x1000; done
cover "$SRC/x4.jpg" "$P/x4.jpg" 800x1000
fit assets/img/products/x5.jpg "$P/x5.jpg" 800x1000
# ---- روتختی/نسجی ----
for i in 1 2 3 4 5; do cover "$SRC/p$i."* "$P/p$i.jpg" 800x1000; done

# ---- کاشی دسته‌بندی‌ها (مربع ۶۰۰) ----
C="$OUT/categories"
cover "$P/c1.jpg" "$C/women-wear.jpg"      600x600
cover "$P/m1.jpg" "$C/men-wear.jpg"        600x600
cover "$P/b1.jpg" "$C/bags-shoes.jpg"      600x600
cover "$P/k3.jpg" "$C/beauty.jpg"          600x600
cover "$P/t2.jpg" "$C/home-kitchen.jpg"    600x600
cover "$P/e1.jpg" "$C/electronics.jpg"     600x600
cover "$P/j3.jpg" "$C/jewelry.jpg"         600x600
cover "$P/w3.jpg" "$C/watches.jpg"         600x600
cover "$P/v2.jpg" "$C/sports-travel.jpg"   600x600
cover "$P/n2.jpg" "$C/books-stationery.jpg" 600x600
cover "$P/g2.jpg" "$C/grocery.jpg"         600x600

# ---- وبلاگ (900x600) ----
B="$OUT/blog"
cover "$SRC/l1.jpg" "$B/blog-1.jpg" 900x600
cover "$SRC/l2.jpg" "$B/blog-2.jpg" 900x600
cover "$SRC/l3.jpg" "$B/blog-3.jpg" 900x600
cover "$SRC/l5.jpg" "$B/blog-4.jpg" 900x600
cover "$P/h2.jpg"   "$B/blog-5.jpg" 900x600
cover "$P/d3.jpg"   "$B/blog-6.jpg" 900x600

# ---- اسلایدر قهرمان (1920x820) ----
H="$OUT/hero"
cover "$H/hero-fashion.png" "$H/hero-fashion.jpg" 1920x820
cover "$H/hero-beauty.png"  "$H/hero-beauty.jpg"  1920x820
cover "$H/hero-tech.png"    "$H/hero-tech.jpg"    1920x820
rm -f "$H"/hero-*.png

# ---- بنرها (1600x620) ----
N="$OUT/banners"
cover "$N/banner-beauty.png"  "$N/banner-beauty.jpg"  1600x620
cover "$N/banner-kitchen.png" "$N/banner-kitchen.jpg" 1600x620
cover "$N/banner-home.png"    "$N/banner-home.jpg"    1600x620
rm -f "$N"/*.png

# ---- درباره ما ----
cover assets/img/about-store.png assets/img/about-store.jpg 1400x900
rm -f assets/img/about-store.png

echo "✔ processed:"
find "$OUT" -name '*.jpg' | wc -l