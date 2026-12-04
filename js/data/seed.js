/* ============================================================
   آرورا — داده‌های اولیه کاتالوگ (Seed)
   این فایل «منبع حقیقت» پیش‌فرض فروشگاه است. پنل مدیریت
   تغییرات را روی آن (در localStorage) سوار می‌کند و
   supabase-adapter.js امکان اتصال backend واقعی را فراهم می‌کند.
   ============================================================ */

/* ---------- دسته‌بندی‌ها ---------- */
export const CATEGORIES = [
  {
    slug: "women-wear", name: "پوشاک زنانه", image: "women-wear.jpg",
    desc: "پالتو، پیراهن و بافت زنانه با انتخابی مراقب‌شده از برندهای معتبر؛ پارچه‌های باکیفیت و دوخت تمیز.",
    subs: [
      { slug: "coat", name: "پالتو و بارانی" },
      { slug: "dress", name: "پیراهن و لباس بافت" },
      { slug: "set", name: "ست و شومیز" },
    ],
  },
  {
    slug: "men-wear", name: "پوشاک مردانه", image: "men-wear.jpg",
    desc: "کت‌تک و پوشاک رسمی مردانه با فیت‌بندی استاندارد و پارچه‌های ضدچروک.",
    subs: [
      { slug: "blazer", name: "کت‌تک و کاپشن" },
      { slug: "shirt", name: "پیراهن" },
      { slug: "pants", name: "شلوار" },
    ],
  },
  {
    slug: "bags-shoes", name: "کیف و کفش", image: "bags-shoes.jpg",
    desc: "کیف‌های چرم و کفش‌های اسپرت و رسمی؛ ضمانت اصالت چرم.",
    subs: [
      { slug: "bag", name: "کیف زنانه" },
      { slug: "sneaker", name: "کتانی" },
      { slug: "formal", name: "کفش رسمی" },
    ],
  },
  {
    slug: "beauty", name: "آرایشی و بهداشتی", image: "beauty.jpg",
    desc: "سرم، کرم و مراقبت پوست با شناسه رهگیری اصالت؛ مناسب همه‌ی انواع پوست.",
    subs: [
      { slug: "skin", name: "مراقبت پوست" },
      { slug: "hair", name: "مراقبت مو" },
      { slug: "giftset", name: "ست هدیه" },
    ],
  },
  {
    slug: "home-kitchen", name: "خانه و آشپزخانه", image: "home-kitchen.jpg",
    desc: "از ست ظروف پخت‌وپز تا دکور و روتختی؛ خانه‌ای مرتب و دوست‌داشتنی.",
    subs: [
      { slug: "cookware", name: "ظروف پخت‌وپز" },
      { slug: "decor", name: "دکور خانه" },
      { slug: "bedding", name: "روتختی و نسجی" },
      { slug: "serving", name: "لوازم سرو" },
    ],
  },
  {
    slug: "electronics", name: "لوازم الکترونیک", image: "electronics.jpg",
    desc: "هدفون، ساعت هوشمند و لوازم جانبی با گارانتی رسمی و خدمات پس از فروش.",
    subs: [
      { slug: "audio", name: "هدفون و اسپیکر" },
      { slug: "wearable", name: "ساعت هوشمند" },
      { slug: "mobile", name: "لوازم جانبی موبایل" },
    ],
  },
  {
    slug: "jewelry-watches", name: "جواهر و ساعت", image: "jewelry.jpg",
    desc: "ست‌های طلا و جواهر با شناسه اصالت و ساعت‌های کلاسیک و اسپرت.",
    subs: [
      { slug: "gold", name: "طلا و جواهر" },
      { slug: "watch-men", name: "ساعت مردانه" },
      { slug: "watch-women", name: "ساعت زنانه" },
    ],
  },
  {
    slug: "sports-travel", name: "ورزش و سفر", image: "sports-travel.jpg",
    desc: "تجهیزات ورزش در خانه و کوله‌پشتی‌های سفر؛ همراه روزهای پرتحرک شما.",
    subs: [
      { slug: "fitness", name: "لوازم ورزشی" },
      { slug: "travel", name: "کوله و لوازم سفر" },
    ],
  },
  {
    slug: "books-stationery", name: "کتاب و لوازم‌تحریر", image: "books-stationery.jpg",
    desc: "دفتر، نوت‌بوک و لوازم‌تحریر فانتزی و مینیمال برای نوشتن‌های خوب.",
    subs: [
      { slug: "notebook", name: "دفتر و نوت‌بوک" },
      { slug: "pen", name: "خودکار و اکسسوری" },
    ],
  },
  {
    slug: "grocery", name: "خواروبار و هدیه", image: "grocery.jpg",
    desc: "باکس هدیه، شکلات دست‌ساز و خشکبار درجه یک؛ انتخابی برای سلیقه‌های خاص.",
    subs: [
      { slug: "giftbox", name: "باکس هدیه" },
      { slug: "nuts", name: "خشکبار و آجیل" },
      { slug: "chocolate", name: "شکلات" },
    ],
  },
];

/* ---------- برندها ---------- */
export const BRANDS = [
  { id: "nila", name: "نیلا", desc: "مد پایدار زنانه با پارچه‌های انتخابی", since: 1392 },
  { id: "arta", name: "آرتا", desc: "پوشاک کلاسیک مردانه با فیت استاندارد", since: 1388 },
  { id: "leila", name: "لیلا", desc: "چرم دست‌دوز ایرانی", since: 1395 },
  { id: "step", name: "استپ", desc: "کفش راحت برای هر روز", since: 1397 },
  { id: "glau", name: "گلاو", desc: "مراقبت پوست علمی", since: 1399 },
  { id: "ashpizcheh", name: "آشپزچه", desc: " ظروف پخت‌وپز بدون مواد مضر", since: 1390 },
  { id: "khanenow", name: "خانه‌نو", desc: "دکور مینیمال برای خانه مدرن", since: 1396 },
  { id: "nasaj", name: "نسج", desc: "نسجی خانه با الیاف طبیعی", since: 1391 },
  { id: "technova", name: "تکنووا", desc: "گجت‌های روز با گارانتی رسمی", since: 1400 },
  { id: "zarinarra", name: "زرین‌آرا", desc: "طلا و جواهر با شناسه اصالت", since: 1385 },
  { id: "zaman", name: "زمان", desc: "ساعت؛ دقیق به‌اندازه‌ی ارزش شما", since: 1394 },
  { id: "fitland", name: "فیت‌لند", desc: "تجهیزات ورزش در خانه", since: 1398 },
  { id: "sayyah", name: "سیاح", desc: "کوله و لوازم سفر", since: 1393 },
  { id: "ghalamchin", name: "قلم‌چین", desc: "لوازم‌تحریر خلاقانه", since: 1397 },
  { id: "mazechin", name: "مزه‌چین", desc: "چشیدنِ بهترین‌ها", since: 1395 },
];

/* ---------- رنگ‌های مشترک ---------- */
const C = {
  gray: { name: "طوسی", hex: "#8e8e93" },
  charcoal: { name: "مشکی", hex: "#2b2b30" },
  mocha: { name: "موکا", hex: "#8a6d55" },
  brown: { name: "قهوه‌ای", hex: "#5d4037" },
  camel: { name: "شتری", hex: "#c19a6b" },
  cream: { name: "کرم", hex: "#efe6d8" },
  white: { name: "سفید", hex: "#f6f6f4" },
  navy: { name: "سرمه‌ای", hex: "#27354e" },
  blue: { name: "آبی", hex: "#3b6ea5" },
  beige: { name: "بژ", hex: "#d8c9b0" },
  gold: { name: "طلایی", hex: "#d4af37" },
  pink: { name: "صورتی", hex: "#e8a0b4" },
  green: { name: "سبز", hex: "#5f7d5c" },
  burgundy: { name: "زرشکی", hex: "#7c1a39" },
};

/* ---------- محصولات ---------- */
const P = (o) => o;

export const PRODUCTS = [
  /* === پوشاک زنانه === */
  P({ id: "w-coat-luna", title: "پالتو زنانه پشمی دو ردیفه مدل لونا", cat: "women-wear", sub: "coat", brand: "nila", price: 8450000, oldPrice: 12900000, stock: 12, sold: 240, createdAt: "2026-09-12", featured: true, deal: true, images: ["c1.jpg", "c3.jpg"], coupon: { code: "LUNA200", amount: 200000 }, attrs: { size: ["S", "M", "L", "XL"], color: [C.gray, C.charcoal], material: "پشم", pattern: "ساده", season: "پاییز و زمستان" }, desc: "پالتو دو ردیفه با آستر ساتن و جیب‌های خطی؛ مناسب استایل رسمی و مهمانی." }),
  P({ id: "w-coat-gabrielle", title: "پالتو زنانه کرپ مدل گابریل", cat: "women-wear", sub: "coat", brand: "nila", price: 7280000, oldPrice: 9500000, stock: 8, sold: 180, createdAt: "2026-09-20", images: ["c2.jpg", "c1.jpg"], attrs: { size: ["S", "M", "L"], color: [C.mocha], material: "کرپ پشمی", pattern: "ساده", season: "پاییز و زمستان" }, desc: "یقه برگردان پهن، برش آرام و جیب‌دار; انتخابی گرم و شیک برای پاییز." }),
  P({ id: "w-coat-matilda", title: "پالتو بلند زنانه مدل ماتیلدا", cat: "women-wear", sub: "coat", brand: "nila", price: 9150000, oldPrice: 11800000, stock: 5, sold: 310, createdAt: "2026-08-30", featured: true, images: ["c3.jpg", "c5.jpg"], attrs: { size: ["M", "L", "XL"], color: [C.brown, C.charcoal], material: "پشم", pattern: "ساده", season: "پاییز و زمستان" }, desc: "بلند، یک‌ردیفه و بدون آستر اضافه؛ سبک ولی بسیار گرم." }),
  P({ id: "w-coat-oversize", title: "پالتو اورسایز زنانه مشکی", cat: "women-wear", sub: "coat", brand: "nila", price: 6990000, stock: 15, sold: 95, createdAt: "2026-11-02", isNew: true, images: ["c4.jpg", "c1.jpg"], attrs: { size: ["OneSize"], color: [C.charcoal], material: "میکسر پشم", pattern: "ساده", season: "پاییز و زمستان" }, desc: "برش اورسایز مدرن با شانه‌های افتاده؛ روی هر استایلی می‌نشیند." }),
  P({ id: "w-coat-caramel", title: "پالتو زنانه کرپ بلند کاراملی", cat: "women-wear", sub: "coat", brand: "nila", price: 8900000, oldPrice: 10500000, stock: 7, sold: 150, createdAt: "2026-10-05", images: ["c5.jpg", "c2.jpg"], attrs: { size: ["S", "M", "L"], color: [C.camel], material: "کرپ پشمی", pattern: "ساده", season: "پاییز و زمستان" }, desc: "رنگ کاراملی ترند این فصل؛ همراه کمربند پارچه‌ای." }),
  P({ id: "w-knit-esp", title: "پیراهن بافت زنانه کرم مدل اسپا", cat: "women-wear", sub: "dress", brand: "nila", price: 2350000, oldPrice: 3100000, stock: 20, sold: 420, createdAt: "2026-10-18", deal: true, images: ["d1.jpg", "d5.jpg"], attrs: { size: ["S", "M", "L"], color: [C.cream], material: "کرک بافت", pattern: "رشته‌باف", season: "پاییز و زمستان" }, desc: "بافت درشت کرمی با فرم نیمه‌چسبان؛ مناسب مهمانی‌های دنج." }),
  P({ id: "w-knit-rust", title: "پیراهن بافت بلند زنانه قهوه‌ای", cat: "women-wear", sub: "dress", brand: "nila", price: 1890000, stock: 14, sold: 260, createdAt: "2026-11-10", images: ["d2.jpg", "d3.jpg"], attrs: { size: ["S", "M", "L"], color: [C.brown], material: "کرک بافت", pattern: "راه‌راه", season: "پاییز و زمستان" }, desc: "بافت کشباف راحت با آستین بلند; برای روزهای خنک." }),
  P({ id: "w-knit-turtle", title: "پیراهن بافت یقه‌اسکی قهوه‌ای", cat: "women-wear", sub: "dress", brand: "nila", price: 1650000, oldPrice: 2200000, stock: 25, sold: 530, createdAt: "2026-10-01", featured: true, images: ["d3.jpg", "d2.jpg"], attrs: { size: ["S", "M", "L", "XL"], color: [C.brown, C.charcoal, C.camel], material: "ویسکوز", pattern: "ساده", season: "پاییز و زمستان" }, desc: "یقه‌اسکی راحت با فرم بادی؛ پرفروش‌ترین بافت این فصل." }),
  P({ id: "w-cardigan", title: "کارتیگان بافت زنانه کرم", cat: "women-wear", sub: "set", brand: "nila", price: 1420000, stock: 18, sold: 190, createdAt: "2026-11-15", isNew: true, images: ["d4.jpg", "d1.jpg"], attrs: { size: ["OneSize"], color: [C.cream], material: "اکریلیک", pattern: "ساده", season: "پاییز و زمستان" }, desc: "دکمه‌دار، آستین کوتاه و یقه گرد; لایه‌ی دوم عالی برای استایل لایه‌ای." }),
  P({ id: "w-knit-white", title: "پیراهن بافت سفید مجلسی", cat: "women-wear", sub: "dress", brand: "nila", price: 2780000, oldPrice: 3400000, stock: 9, sold: 140, createdAt: "2026-09-25", images: ["d5.jpg", "d4.jpg"], attrs: { size: ["S", "M", "L"], color: [C.white], material: "بافت ظریف", pattern: "ساده", season: "چهارفصل" }, desc: "بافت ریز و کشی با فرم ساعت شنی; مناسب مهمانی و دورهمی." }),

  /* === پوشاک مردانه === */
  P({ id: "m-blazer-navy", title: "کت‌تک مردانه سرمه‌ای مدل کلاسیک", cat: "men-wear", sub: "blazer", brand: "arta", price: 5450000, oldPrice: 6800000, stock: 10, sold: 220, createdAt: "2026-09-14", featured: true, images: ["m1.jpg", "m3.jpg"], attrs: { size: ["46", "48", "50", "52"], color: [C.navy], material: "فلانل", pattern: "ساده", season: "پاییز و زمستان" }, desc: "کت‌تک دونردیفه با آستر نیمه؛ فیت کلاسیک برای محیط کار." }),
  P({ id: "m-blazer-blue", title: "کت‌تک مردانه آبی اسلیم‌فیت", cat: "men-wear", sub: "blazer", brand: "arta", price: 4980000, stock: 12, sold: 160, createdAt: "2026-10-08", images: ["m2.jpg", "m1.jpg"], attrs: { size: ["46", "48", "50"], color: [C.blue], material: "پارچه‌ی ضدچروک", pattern: "ساده", season: "چهارفصل" }, desc: "اسلیم‌فیت مدرن با پارچه ضدچروک; مناسب سفر و جلسات." }),
  P({ id: "m-blazer-steel", title: "کت‌تک مردانه سرمه‌ای استیل‌فیت", cat: "men-wear", sub: "blazer", brand: "arta", price: 5200000, oldPrice: 6100000, stock: 6, sold: 130, createdAt: "2026-10-22", images: ["m3.jpg", "m5.jpg"], attrs: { size: ["48", "50", "52"], color: [C.navy], material: "ونوس", pattern: "ساده", season: "بهار و تابستان" }, desc: "یک‌ردیفه با سرشانه ساختارمند; استایل رسمی بدون تشریفات." }),
  P({ id: "m-blazer-summit", title: "کت‌تک کرم مردانه مدل سامیت", cat: "men-wear", sub: "blazer", brand: "arta", price: 6350000, stock: 8, sold: 75, createdAt: "2026-11-18", isNew: true, images: ["m4.jpg", "m2.jpg"], attrs: { size: ["48", "50", "52"], color: [C.beige], material: "کتان", pattern: "ساده", season: "بهار و تابستان" }, desc: "رنگ شتری روشن با دکمه‌های شاخ; انتخابی متفاوت برای بهار." }),
  P({ id: "m-blazer-black", title: "کت‌تک مشکی مردانه مدل مدرن", cat: "men-wear", sub: "blazer", brand: "arta", price: 4750000, oldPrice: 5900000, stock: 11, sold: 200, createdAt: "2026-10-12", deal: true, images: ["m5.jpg", "m4.jpg"], attrs: { size: ["46", "48", "50", "52"], color: [C.charcoal], material: "پشم صنعتی", pattern: "ساده", season: "چهارفصل" }, desc: "مشکی مات با برش مدرن; از جلسه تا مهمانی شب." }),

  /* === کیف و کفش === */
  P({ id: "bag-rima", title: "کیف دوشی زنانه چرم سفید مدل ریما", cat: "bags-shoes", sub: "bag", brand: "leila", price: 3890000, stock: 9, sold: 170, createdAt: "2026-10-02", featured: true, images: ["b2.jpg", "b1.jpg"], coupon: { code: "RIMA300", amount: 300000 }, attrs: { color: [C.white], material: "چرم طبیعی", pattern: "ساده", season: "چهارفصل" }, desc: "چرم گاوی نرم با یدک جداشدنی; گنجایش کامل لوازم روز." }),
  P({ id: "bag-ivory", title: "کیف دوشی زنانه آیکوری", cat: "bags-shoes", sub: "bag", brand: "leila", price: 3250000, oldPrice: 4100000, stock: 13, sold: 240, createdAt: "2026-09-18", deal: true, images: ["b1.jpg", "b3.jpg"], attrs: { color: [C.white, C.cream], material: "چرم مصنوعی درجه‌یک", pattern: "ساده", season: "چهارفصل" }, desc: "فرم هندسی با سگک طلایی; مینیمال و روشن برای استایل روز." }),
  P({ id: "bag-office", title: "کیف اداری زنانه سفید", cat: "bags-shoes", sub: "bag", brand: "leila", price: 2980000, stock: 16, sold: 120, createdAt: "2026-10-25", images: ["b3.jpg", "b2.jpg"], attrs: { color: [C.white], material: "چرم مصنوعی", pattern: "ساده", season: "چهارفصل" }, desc: "جیب لپ‌تاپ اختصاصی و ارگانایزر داخلی; مناسب محیط کار." }),
  P({ id: "bag-hardware", title: "کیف دوشی زنانه یراق‌دار", cat: "bags-shoes", sub: "bag", brand: "leila", price: 4450000, oldPrice: 5200000, stock: 5, sold: 90, createdAt: "2026-11-08", isNew: true, images: ["b4.jpg", "b5.jpg"], attrs: { color: [C.cream, C.charcoal], material: "چرم طبیعی", pattern: "ساده", season: "چهارفصل" }, desc: "یراق‌های طلایی مات و بدنه‌ی ساختارمند; حس یک کیف لوکس." }),
  P({ id: "bag-chain", title: "کیف دوشی زنجیری کرم", cat: "bags-shoes", sub: "bag", brand: "leila", price: 3650000, stock: 7, sold: 140, createdAt: "2026-10-30", images: ["b5.jpg", "b4.jpg"], attrs: { color: [C.cream], material: "چرم مصنوعی", pattern: "ساده", season: "چهارفصل" }, desc: "زنجیر فلزی ظریف با بدنه‌ی کرم; مناسب مهمانی و دوردستی." }),
  P({ id: "sh-snw-white", title: "کتانی زنانه سفید چرم", cat: "bags-shoes", sub: "sneaker", brand: "step", price: 2450000, stock: 22, sold: 480, createdAt: "2026-09-28", featured: true, images: ["s1.webp", "s4.webp"], attrs: { size: ["36", "37", "38", "39", "40"], color: [C.white], material: "چرم", pattern: "ساده", season: "چهارفصل" }, desc: "زیره فوم سبک و رویه چرم قابل شست‌وشو; هر روزی‌ترین کتانی." }),
  P({ id: "sh-sneak-black", title: "کتانی مردانه مشکی", cat: "bags-shoes", sub: "sneaker", brand: "step", price: 2890000, oldPrice: 3400000, stock: 17, sold: 350, createdAt: "2026-10-15", images: ["s3.webp", "s1.webp"], attrs: { size: ["40", "41", "42", "43", "44"], color: [C.charcoal], material: "چرم", pattern: "ساده", season: "چهارفصل" }, desc: "طراحی مینیمال مشکی با دوخت تقویت‌شده; بادوام و راحت." }),
  P({ id: "sh-sport-gray", title: "کتانی اسپرت سفید-خاکستری", cat: "bags-shoes", sub: "sneaker", brand: "step", price: 2650000, stock: 19, sold: 210, createdAt: "2026-11-12", isNew: true, images: ["s4.webp", "s3.webp"], attrs: { size: ["38", "39", "40", "41", "42"], color: [C.white, C.gray], material: "شبکه و چرم", pattern: "دو تونه", season: "بهار و تابستان" }, desc: "تهویه‌ی شبکه‌ای و زیره کائوچویی; مناسب پیاده‌روی طولانی." }),
  P({ id: "sh-heel-beige", title: "کفش پاشنه‌دار کرم-قهوه", cat: "bags-shoes", sub: "formal", brand: "step", price: 3150000, oldPrice: 3950000, stock: 6, sold: 110, createdAt: "2026-09-22", images: ["s5.jpg", "s2.jpg"], attrs: { size: ["36", "37", "38", "39"], color: [C.beige, C.brown], material: "جیر", pattern: "دو تونه", season: "بهار و تابستان" }, desc: "پاشنه ۷ سانتی با کفی طبی; رسمی‌های رنگی را جدی بگیرید." }),

  /* === آرایشی و بهداشتی === */
  P({ id: "b-serum-set", title: "ست سرم و کرم مرطوب‌کننده با درب طلایی", cat: "beauty", sub: "giftset", brand: "glau", price: 1850000, oldPrice: 2400000, stock: 14, sold: 380, createdAt: "2026-10-06", featured: true, deal: true, images: ["k1.jpg", "k3.jpg"], attrs: { color: [C.gold], material: "شیشه", pattern: "ساده", season: "چهارفصل" }, desc: "سرم آنتی‌اکسیدان + کرم آبرسان; روتین کامل صبح و شب در یک باکس." }),
  P({ id: "b-dropper", title: "سرم پوستی شیشه‌ای با قطره‌چکان", cat: "beauty", sub: "skin", brand: "glau", price: 980000, stock: 30, sold: 620, createdAt: "2026-09-10", images: ["k2.jpg", "k1.jpg"], attrs: { color: [C.beige], material: "شیشه", pattern: "ساده", season: "چهارفصل" }, desc: "سرم ویتامینه با بافت سبک; جذب سریع و بدون چربی." }),
  P({ id: "b-frosted", title: "سرم مات شیشه‌ای با پمپ", cat: "beauty", sub: "skin", brand: "glau", price: 1240000, stock: 21, sold: 290, createdAt: "2026-11-05", isNew: true, images: ["k3.jpg", "k2.jpg"], attrs: { color: [C.white], material: "شیشه مات", pattern: "ساده", season: "چهارفصل" }, desc: "پمب‌بندی بهداشتی و فرمول سرامید; برای پوست‌های حساس." }),
  P({ id: "b-travel-kit", title: "ست کوچک مراقبت پوست مسافرتی", cat: "beauty", sub: "giftset", brand: "glau", price: 750000, oldPrice: 950000, stock: 26, sold: 180, createdAt: "2026-10-20", images: ["k4.jpg", "k3.jpg"], attrs: { color: [C.pink], material: "پلاستیک بازیافتی", pattern: "ساده", season: "چهارفصل" }, desc: "۵ قلم مینی‌سایز مطابق مقررات حمل‌ونقل هوایی." }),

  /* === خانه و آشپزخانه === */
  P({ id: "h-pot-steel", title: "ست قابلمه استیل ۳ تکه", cat: "home-kitchen", sub: "cookware", brand: "ashpizcheh", price: 4850000, oldPrice: 6200000, stock: 10, sold: 260, createdAt: "2026-09-16", featured: true, images: ["t1.jpg", "t3.jpg"], attrs: { color: [C.gray], material: "استیل ۱۸/۸", pattern: "ساده", season: "چهارفصل" }, desc: "کف سه‌لایه انتشار یکنواخت حرارت; سازگار با انواع اجاق." }),
  P({ id: "h-ceramic-set", title: "ست ظروف سرامیک کرم ۱۰ تکه", cat: "home-kitchen", sub: "cookware", brand: "ashpizcheh", price: 7950000, oldPrice: 9800000, stock: 6, sold: 190, createdAt: "2026-10-11", deal: true, images: ["t2.jpg", "t5.jpg"], coupon: { code: "CERAM500", amount: 500000 }, attrs: { color: [C.cream], material: "سرامیک ضدچسب", pattern: "ساده", season: "چهارفصل" }, desc: "پوشش سرامیک بدون PFOA با دسته چوب; پختن سالم، سرو زیبا." }),
  P({ id: "h-pan-set", title: "ست تابه و قابلمه استیل", cat: "home-kitchen", sub: "cookware", brand: "ashpizcheh", price: 5600000, stock: 8, sold: 140, createdAt: "2026-10-28", images: ["t3.jpg", "t1.jpg"], attrs: { color: [C.gray], material: "استیل", pattern: "ساده", season: "چهارفصل" }, desc: "در شیشه‌ای و دستگیره‌ی سرد؛ پخت‌وپز آسان‌تر." }),
  P({ id: "h-shiny-set", title: "ست پخت‌وپز استیل براق", cat: "home-kitchen", sub: "cookware", brand: "ashpizcheh", price: 6400000, oldPrice: 7500000, stock: 7, sold: 110, createdAt: "2026-11-14", isNew: true, images: ["t4.jpg", "t2.jpg"], attrs: { color: [C.gray], material: "استیل براق", pattern: "ساده", season: "چهارفصل" }, desc: "لوکس و براق؛ مناسب سرآشپزهای خانگی." }),
  P({ id: "h-granite-set", title: "ست ظروف گرانیت سفید ۱۱ تکه", cat: "home-kitchen", sub: "cookware", brand: "ashpizcheh", price: 8900000, stock: 5, sold: 160, createdAt: "2026-09-30", images: ["t5.jpg", "t4.jpg"], attrs: { color: [C.white], material: "گرانیت", pattern: "ساده", season: "چهارفصل" }, desc: "پوشش گرانیت ضخیم با ۱۱ قطعه؛ کامل‌ترین ست این فصل." }),
  P({ id: "d-vase-candle", title: "ست دکوری واز و شمع", cat: "home-kitchen", sub: "decor", brand: "khanenow", price: 690000, oldPrice: 890000, stock: 34, sold: 540, createdAt: "2026-10-04", images: ["h1.jpg", "h3.jpg"], attrs: { color: [C.beige], material: "سرامیک", pattern: "ریب‌دار", season: "چهارفصل" }, desc: " واز ریب‌دار و شمع فانتزی; گرمای ظریف به میز و کنسول." }),
  P({ id: "d-vase-plant", title: "واز سرامیک دکوری با شاخه", cat: "home-kitchen", sub: "decor", brand: "khanenow", price: 480000, stock: 40, sold: 310, createdAt: "2026-10-19", images: ["h2.jpg", "h4.jpg"], attrs: { color: [C.white], material: "سرامیک مات", pattern: "ریب‌دار", season: "چهارفصل" }, desc: "مناسب شاخه خشک و گل طبیعی; پایه‌ی سنگین و تعادل‌دار." }),
  P({ id: "d-candle-rib", title: "شمع فانتزی و واز ریب‌دار", cat: "home-kitchen", sub: "decor", brand: "khanenow", price: 560000, stock: 28, sold: 220, createdAt: "2026-11-09", isNew: true, images: ["h3.jpg", "h1.jpg"], attrs: { color: [C.camel], material: "سرامیک و موم سویا", pattern: "ریب‌دار", season: "پاییز و زمستان" }, desc: "موم سویا با سوختن پاک; رایحه‌ی وانیل-دارچین." }),
  P({ id: "d-lotus-set", title: "ست شمع و واز سفید مینیمال", cat: "home-kitchen", sub: "decor", brand: "khanenow", price: 620000, stock: 24, sold: 180, createdAt: "2026-10-24", images: ["h4.jpg", "h2.jpg"], attrs: { color: [C.white], material: "سرامیک", pattern: "گل‌دار", season: "چهارفصل" }, desc: "شمع نیلوفر و واز مینیمال; روی سینی سرو." }),
  P({ id: "d-tray-set", title: "ست دکوری واز و شمع روی سینی", cat: "home-kitchen", sub: "decor", brand: "khanenow", price: 750000, oldPrice: 980000, stock: 18, sold: 150, createdAt: "2026-11-01", images: ["h5.jpg", "h5.jpg"], attrs: { color: [C.cream], material: "سرامیک", pattern: "ریب‌دار", season: "چهارفصل" }, desc: "کامل‌ترین ست دکوری با سینی چوبی." }),
  P({ id: "bed-classic", title: "ست روتختی ۳ تکه طرح کلاسیک", cat: "home-kitchen", sub: "bedding", brand: "nasaj", price: 2450000, oldPrice: 3200000, stock: 12, sold: 210, createdAt: "2026-09-26", images: ["p1.webp", "p2.webp"], attrs: { size: ["یک‌نفره", "دونفری"], color: [C.gray], material: "میکروفایبر", pattern: "کلاسیک", season: "چهارفصل" }, desc: "دوخت کواچرد با پرز میانی؛ نرم و قابل شست‌وشو." }),
  P({ id: "bed-gray", title: "ست روتختی دو نفره طوسی", cat: "home-kitchen", sub: "bedding", brand: "nasaj", price: 2890000, stock: 10, sold: 240, createdAt: "2026-10-13", featured: true, images: ["p2.webp", "p1.webp"], attrs: { size: ["دونفری", "کینگ"], color: [C.gray], material: "پنبه و میکروفایبر", pattern: "ساده", season: "چهارفصل" }, desc: "طرح‌دار ظریف با روبالشی ست; اتاق خوابی آرام." }),
  P({ id: "blanket-walnut", title: "پتو مبل فرفه‌ای قهوه‌ای", cat: "home-kitchen", sub: "bedding", brand: "nasaj", price: 1350000, stock: 16, sold: 330, createdAt: "2026-11-16", isNew: true, images: ["p3.jpg", "p4.webp"], attrs: { color: [C.brown], material: "پلیستر نرم", pattern: "ساده", season: "پاییز و زمستان" }, desc: "جنس پرزدار ابریشمی; وزن متعادل برای زمستان." }),
  P({ id: "bed-geo", title: "ست روتختی آبی هندسی", cat: "home-kitchen", sub: "bedding", brand: "nasaj", price: 2650000, oldPrice: 3100000, stock: 9, sold: 130, createdAt: "2026-10-09", images: ["p4.webp", "p5.webp"], attrs: { size: ["دونفری"], color: [C.blue], material: "میکروفایبر", pattern: "هندسی", season: "چهارفصل" }, desc: "طرح هندسی مدرن با رنگ‌های سرد." }),
  P({ id: "bed-floral", title: "ست روتختی مشکی گل‌دار", cat: "home-kitchen", sub: "bedding", brand: "nasaj", price: 2980000, stock: 7, sold: 100, createdAt: "2026-09-21", images: ["p5.webp", "p3.jpg"], attrs: { size: ["کینگ"], color: [C.charcoal], material: "پنبه", pattern: "گل‌دار", season: "چهارفصل" }, desc: "گل‌های ظریف روی زمینه تیره; لوکس و متفاوت." }),

  /* === الکترونیک === */
  P({ id: "el-headphone-white", title: "هدفون بی‌سیم سفید نویزکانترا", cat: "electronics", sub: "audio", brand: "technova", price: 3450000, oldPrice: 4200000, stock: 15, sold: 410, createdAt: "2026-10-03", featured: true, images: ["e1.jpg", "e5.jpg"], attrs: { color: [C.white], material: "پلاستیک و فوم", pattern: "ساده", season: "چهارفصل" }, desc: "باتری ۴۰ ساعته و ANC سبک; همراه همیشگی روزهای شلوغ." }),
  P({ id: "el-headphone-black", title: "هدفون روگوشی مشکی استودیویی", cat: "electronics", sub: "audio", brand: "technova", price: 4890000, stock: 11, sold: 350, createdAt: "2026-09-29", images: ["e2.jpg", "e4.jpg"], attrs: { color: [C.charcoal], material: "فلز و چرم مصنوعی", pattern: "ساده", season: "چهارفصل" }, desc: "درایور ۴۰ میلی‌متری با بیس عمیق; میکروفن واضح برای جلسات." }),
  P({ id: "el-watch-earbuds", title: "ساعت هوشمند و ایرباد هدیه‌ای", cat: "electronics", sub: "wearable", brand: "technova", price: 5600000, oldPrice: 6900000, stock: 8, sold: 280, createdAt: "2026-11-07", isNew: true, images: ["e3.jpg", "e1.jpg"], attrs: { color: [C.charcoal, C.gray], material: "استیل و شیشه", pattern: "ساده", season: "چهارفصل" }, desc: "پایش ضربان و خواب + ایرباد TWS در یک باکس." }),
  P({ id: "el-anc-pro", title: "هدفون نویزکنسلینگ حرفه‌ای", cat: "electronics", sub: "audio", brand: "technova", price: 8450000, oldPrice: 9800000, stock: 4, sold: 190, createdAt: "2026-10-16", deal: true, images: ["e4.jpg", "e2.jpg"], attrs: { color: [C.charcoal], material: "آلومینیوم", pattern: "ساده", season: "چهارفصل" }, desc: "ANC تطبیقی ۴۰dB و حالت شفافیت; برای پرواز و محیط شلوغ." }),
  P({ id: "el-studio-white", title: "هدفون بی‌سیم استودیویی سفید", cat: "electronics", sub: "audio", brand: "technova", price: 3980000, stock: 13, sold: 170, createdAt: "2026-11-03", images: ["e5.jpg", "e3.jpg"], attrs: { color: [C.white], material: "پلاستیک مات", pattern: "ساده", season: "چهارفصل" }, desc: "صداگیر محیط برای تماس و پخش یکدست." }),

  /* === جواهر و ساعت === */
  P({ id: "j-set-royal", title: "ست جواهر طلای عروسی مدل رویال", cat: "jewelry-watches", sub: "gold", brand: "zarinarra", price: 85000000, stock: 3, sold: 40, createdAt: "2026-09-08", featured: true, images: ["j1.jpg", "j5.jpg"], attrs: { color: [C.gold], material: "طلای ۱۸ عیار", pattern: "نگین‌دار", season: "چهارفصل" }, desc: "ست کامل با نگین زیرکون؛ همراه جعبه و شناسنامه." }),
  P({ id: "j-set-22k", title: "ست گردن‌آویز و گوشواره طلای ۲۲", cat: "jewelry-watches", sub: "gold", brand: "zarinarra", price: 120000000, stock: 2, sold: 25, createdAt: "2026-08-25", images: ["j2.jpg", "j3.jpg"], attrs: { color: [C.gold], material: "طلای ۲۲ عیار", pattern: "ساده", season: "چهارفصل" }, desc: "ظرفیت سرمایه‌گذاری + زیبایی؛ وزین و اصیل." }),
  P({ id: "j-halfset", title: "ست نیم‌ست طلای ۱۸ با سنگ", cat: "jewelry-watches", sub: "gold", brand: "zarinarra", price: 48500000, oldPrice: 55000000, stock: 4, sold: 85, createdAt: "2026-10-07", images: ["j3.jpg", "j4.jpg"], attrs: { color: [C.gold], material: "طلای ۱۸ عیار", pattern: "نگین‌دار", season: "چهارفصل" }, desc: "نیم‌ست ظریف روزمره با سنگ زیرکون; هدیه‌ای ماندگار." }),
  P({ id: "j-set-delicate", title: "ست طلای زنانه ظریف", cat: "jewelry-watches", sub: "gold", brand: "zarinarra", price: 65000000, stock: 3, sold: 55, createdAt: "2026-11-11", isNew: true, images: ["j4.jpg", "j1.jpg"], attrs: { color: [C.gold], material: "طلای ۱۸ عیار", pattern: "ساده", season: "چهارفصل" }, desc: "زنجیر ظریف با آویز مینیمال; لایه‌بندی آسان." }),
  P({ id: "j-set-heritage", title: "ست نگین‌دار سنتی", cat: "jewelry-watches", sub: "gold", brand: "zarinarra", price: 95000000, stock: 2, sold: 30, createdAt: "2026-09-13", images: ["j5.jpg", "j2.jpg"], attrs: { color: [C.gold], material: "طلای ۱۸ عیار", pattern: "سنتی", season: "چهارفصل" }, desc: "الهام از نگین‌کاری سنتی ایرانی." }),
  P({ id: "wt-men-steel", title: "ساعت مردانه ضدآب بند استیل", cat: "jewelry-watches", sub: "watch-men", brand: "zaman", price: 12500000, oldPrice: 15000000, stock: 6, sold: 140, createdAt: "2026-09-19", deal: true, images: ["w1.jpg", "w4.jpg"], attrs: { color: [C.charcoal, C.gray], material: "استیل", pattern: "ساده", season: "چهارفصل" }, desc: "مقاوم تا ۱۰ ATM با حرکت کوارتز ژاپنی." }),
  P({ id: "wt-men-classic", title: "ساعت مردانه کلاسیک قهوه‌ای", cat: "jewelry-watches", sub: "watch-men", brand: "zaman", price: 9800000, stock: 8, sold: 120, createdAt: "2026-10-14", images: ["w2.jpg", "w1.jpg"], attrs: { color: [C.brown], material: "استیل و چرم", pattern: "ساده", season: "چهارفصل" }, desc: "صفحه مشکی با نشانگرهای رومی; رسمی و سنگین." }),
  P({ id: "wt-classic-steel", title: "ساعت کلاسیک بند استیل", cat: "jewelry-watches", sub: "watch-men", brand: "zaman", price: 14200000, stock: 5, sold: 160, createdAt: "2026-09-27", featured: true, images: ["w3.jpg", "w5.jpg"], attrs: { color: [C.gray], material: "استیل", pattern: "ساده", season: "چهارفصل" }, desc: "کرونوگراف با بند مشبک; انتخاب رسمی‌پوشان." }),
  P({ id: "wt-chrono", title: "ساعت کرونوگراف مردانه", cat: "jewelry-watches", sub: "watch-men", brand: "zaman", price: 18900000, oldPrice: 21500000, stock: 4, sold: 70, createdAt: "2026-11-13", isNew: true, images: ["w4.jpg", "w2.jpg"], attrs: { color: [C.charcoal], material: "استیل", pattern: "کرونوگراف", season: "چهارفصل" }, desc: "سه زیرصفحه کرونوگراف با تاریخ." }),
  P({ id: "wt-gold-dial", title: "ساعت با صفحه طلایی", cat: "jewelry-watches", sub: "watch-women", brand: "zaman", price: 7450000, stock: 9, sold: 130, createdAt: "2026-10-21", images: ["w5.jpg", "w3.jpg"], attrs: { color: [C.gold], material: "استیل آب‌اندازی", pattern: "ساده", season: "چهارفصل" }, desc: "صفحه شمپاینی با بند زنجیری; زنانه و ظریف." }),

  /* === ورزش و سفر === */
  P({ id: "sp-yoga-pink", title: "ست یوگا؛ مت و دمبل صورتی", cat: "sports-travel", sub: "fitness", brand: "fitland", price: 1250000, oldPrice: 1600000, stock: 20, sold: 460, createdAt: "2026-10-05", images: ["f1.jpg", "f4.jpg"], attrs: { color: [C.pink], material: "TPE", pattern: "ساده", season: "چهارفصل" }, desc: "مت ۶ میلی‌متری ضدلغزش + دمبل ۲ کیلویی." }),
  P({ id: "sp-yoga-purple", title: "مت یوگا بنفش و دمبل زرد", cat: "sports-travel", sub: "fitness", brand: "fitland", price: 980000, stock: 24, sold: 380, createdAt: "2026-10-17", images: ["f2.jpg", "f1.jpg"], attrs: { color: [C.burgundy], material: "TPE", pattern: "ساده", season: "چهارفصل" }, desc: "سبک و قابل‌شست‌وشو؛ همراه بند حمل." }),
  P({ id: "sp-rack", title: "رکیز دیواری هالتر و مت", cat: "sports-travel", sub: "fitness", brand: "fitland", price: 1850000, stock: 7, sold: 90, createdAt: "2026-11-10", isNew: true, images: ["f3.jpg", "f5.jpg"], attrs: { color: [C.charcoal], material: "فلز", pattern: "ساده", season: "چهارفصل" }, desc: "نصب دیواری؛ خانه‌تان را باشگاه کنید." }),
  P({ id: "sp-mat-duo", title: "مت یوگا دونرنگ با دمبل", cat: "sports-travel", sub: "fitness", brand: "fitland", price: 1100000, stock: 15, sold: 170, createdAt: "2026-10-26", images: ["f4.jpg", "f2.jpg"], attrs: { color: [C.pink], material: "TPE", pattern: "دو تونه", season: "چهارفصل" }, desc: "دو لایه TPE با خط‌گذاری تراز." }),
  P({ id: "sp-cart", title: "ارگنایزر وسایل ورزشی چرخ‌دار", cat: "sports-travel", sub: "fitness", brand: "fitland", price: 2400000, oldPrice: 2900000, stock: 6, sold: 110, createdAt: "2026-11-04", images: ["f5.jpg", "f3.jpg"], attrs: { color: [C.gray], material: "فلز و پارچه", pattern: "ساده", season: "چهارفصل" }, desc: "جای هالتر، مت و توپ؛ مرتب‌سازی باشگاه خانگی." }),
  P({ id: "tr-laptop-pack", title: "کوله‌پشتی لپ‌تاپ مسافرتی مشکی", cat: "sports-travel", sub: "travel", brand: "sayyah", price: 2850000, stock: 12, sold: 300, createdAt: "2026-09-23", featured: true, images: ["v1.jpg", "v4.jpg"], attrs: { color: [C.charcoal], material: "پلی‌استر ۹۰۰D", pattern: "ساده", season: "چهارفصل" }, desc: "بازشدن کامل چمدونی؛ جیب لپ‌تاپ ۱۷ اینچ." }),
  P({ id: "tr-leather-pack", title: "کوله پشتی چرم‌دوخت", cat: "sports-travel", sub: "travel", brand: "sayyah", price: 3450000, oldPrice: 4100000, stock: 8, sold: 180, createdAt: "2026-10-10", images: ["v2.jpg", "v1.jpg"], attrs: { color: [C.charcoal, C.brown], material: "کنواس و چرم", pattern: "ساده", season: "چهارفصل" }, desc: "استایل کلاسیک با بدنه مقاوم; مناسب کار و سفر." }),
  P({ id: "tr-slim", title: "کوله سفر سبک", cat: "sports-travel", sub: "travel", brand: "sayyah", price: 1950000, stock: 14, sold: 150, createdAt: "2026-11-06", isNew: true, images: ["v3.jpg", "v2.jpg"], attrs: { color: [C.charcoal], material: "نایلون", pattern: "ساده", season: "چهارفصل" }, desc: "وزن زیر ۷۰۰ گرم؛ تاشو برای سفرهای کوتاه." }),
  P({ id: "tr-antitheft", title: "کوله ضدسرقت ۱۵.۶ اینچ", cat: "sports-travel", sub: "travel", brand: "sayyah", price: 2250000, stock: 16, sold: 340, createdAt: "2026-10-02", images: ["v4.jpg", "v5.jpg"], attrs: { color: [C.charcoal], material: "پلی‌استر", pattern: "ساده", season: "چهارفصل" }, desc: "زیپ مخفی و پارچه ضدبرش; برای شهرهای شلوغ." }),
  P({ id: "tr-hike", title: "کوله کوهنوردی خاکستری", cat: "sports-travel", sub: "travel", brand: "sayyah", price: 2650000, oldPrice: 3100000, stock: 9, sold: 130, createdAt: "2026-09-15", images: ["v5.jpg", "v3.jpg"], attrs: { color: [C.gray], material: "نایلون مقاوم", pattern: "ساده", season: "پاییز و زمستان" }, desc: "۴۰ لیتر با سیستم تهویه پشت." }),

  /* === کتاب و لوازم‌تحریر === */
  P({ id: "st-note-mint", title: "دفتر طراحی مارپیچ با خودکار", cat: "books-stationery", sub: "notebook", brand: "ghalamchin", price: 185000, stock: 60, sold: 520, createdAt: "2026-10-08", images: ["n1.jpg", "n3.jpg"], attrs: { color: [C.green], material: "کاغذ ۱۲۰ گرمی", pattern: "ساده", season: "چهارفصل" }, desc: "صفحه مارپیچ با کاغذ بدون خط; مناسب اسکچ و نوت‌برداری." }),
  P({ id: "st-pen-set", title: "ست دفتر و خودکار روکش کرم", cat: "books-stationery", sub: "pen", brand: "ghalamchin", price: 240000, oldPrice: 310000, stock: 45, sold: 430, createdAt: "2026-09-20", images: ["n2.jpg", "n1.jpg"], attrs: { color: [C.cream], material: "کاغذ و فلز", pattern: "ساده", season: "چهارفصل" }, desc: "خودکار فلزی سنگین + دفتر خط‌دار A5." }),
  P({ id: "st-flower", title: "دفترچه طرح گل با خودکار", cat: "books-stationery", sub: "notebook", brand: "ghalamchin", price: 165000, stock: 55, sold: 280, createdAt: "2026-11-02", isNew: true, images: ["n3.jpg", "n5.jpg"], attrs: { color: [C.pink], material: "کاغذ ۹۰ گرمی", pattern: "گل‌دار", season: "چهارفصل" }, desc: "جلد سخت با گل‌های فشرده; هدیه‌ی کوچک و دوست‌داشتنی." }),
  P({ id: "st-metal-set", title: "ست نوت‌بوک و خودکار فلزی", cat: "books-stationery", sub: "pen", brand: "ghalamchin", price: 285000, stock: 38, sold: 210, createdAt: "2026-10-23", images: ["n4.jpg", "n2.jpg"], attrs: { color: [C.gray], material: "فلز و کاغذ", pattern: "ساده", season: "چهارفصل" }, desc: "نوت‌بوک خال‌خالی با خودکار ماتی." }),
  P({ id: "st-planner", title: "دفتر برنامه‌ریزی پاستلی", cat: "books-stationery", sub: "notebook", brand: "ghalamchin", price: 210000, oldPrice: 260000, stock: 42, sold: 260, createdAt: "2026-10-12", images: ["n5.jpg", "n4.jpg"], attrs: { color: [C.pink], material: "کاغذ ۱۰۰ گرمی", pattern: "پاستل", season: "چهارفصل" }, desc: "پلنر هفتگی و ماهانه با برچسب." }),

  /* === خواروبار و هدیه === */
  P({ id: "gr-coffee-box", title: "ست هدیه قهوه و دمنوش", cat: "grocery", sub: "giftbox", brand: "mazechin", price: 850000, oldPrice: 1100000, stock: 18, sold: 390, createdAt: "2026-10-01", featured: true, deal: true, images: ["g2.jpg", "g3.webp"], attrs: { color: [C.brown], material: "مقوا و کرافت", pattern: "ساده", season: "چهارفصل" }, desc: "۲۰۰ گرم قهوه دمی + ۳ نوع دمنوش در باکس کرافت." }),
  P({ id: "gr-choco-box", title: "جعبه شکلات تلخ دست‌ساز", cat: "grocery", sub: "chocolate", brand: "mazechin", price: 690000, stock: 25, sold: 450, createdAt: "2026-10-18", images: ["g3.webp", "g2.jpg"], attrs: { color: [C.brown], material: "شکلات ۷۰٪", pattern: "میکس", season: "چهارفصل" }, desc: "۱۶ تکه میکس با مغزهای انتخابی." }),
  P({ id: "gr-pistachio", title: "پسته خنجیری درجه یک ۵۰۰ گرمی", cat: "grocery", sub: "nuts", brand: "mazechin", price: 1450000, stock: 20, sold: 510, createdAt: "2026-09-24", images: ["x4.jpg", "x5.jpg"], attrs: { color: [C.green], material: "خشکبار", pattern: "ساده", season: "پاییز و زمستان" }, desc: "برداشت جدید؛ درجه یک خنجیری با بسته‌بندی زیپ‌دار." }),
  P({ id: "gr-dried-set", title: "ست خشکبار و شکلات کادویی", cat: "grocery", sub: "giftbox", brand: "mazechin", price: 1850000, oldPrice: 2300000, stock: 12, sold: 230, createdAt: "2026-11-05", isNew: true, images: ["x5.jpg", "g2.jpg"], attrs: { color: [C.camel], material: "چوب و کرافت", pattern: "ساده", season: "چهارفصل" }, desc: "باکس چوبی با زعفران، پسته و شکلات تلخ." }),
];

/* ---------- اسلایدرهای صفحه اصلی ---------- */
export const SLIDES = [
  {
    id: "s1", image: "assets/img/hero/hero-fashion.jpg", theme: "light",
    kicker: "جشنواره پاییزه",
    title: "پالتو و بارانی زنانه؛ تا ۵۰٪ تخفیف",
    sub: "پوشاک پاییزه با پارچه‌ی انتخابی از برندهای نیلا و آرتا — ارسال رایگان بالای ۲ میلیون تومان.",
    cta: { label: "خرید پوشاک زنانه", href: "shop.html?cat=women-wear" },
    href: "shop.html?cat=women-wear",
  },
  {
    id: "s2", image: "assets/img/hero/hero-beauty.jpg", theme: "light",
    kicker: "جشنواره مراقبت پوست",
    title: "سرم و کرم اورجینال با تا ۶۰٪ تخفیف",
    sub: "همه‌ی محصولات آرایشی با شناسه اصالت و ضمانت بازگشت ۷ روزه.",
    cta: { label: "مشاهده محصولات آرایشی", href: "shop.html?cat=beauty" },
    href: "shop.html?cat=beauty",
  },
  {
    id: "s3", image: "assets/img/hero/hero-tech.jpg", theme: "dark",
    kicker: "هفته‌ی تکنووا",
    title: "هدفون و ساعت هوشمند با گارانتی رسمی",
    sub: "تا پایان هفته ۲۵٪ تخفیف + یک سال خدمات پس از فروش.",
    cta: { label: "خرید الکترونیک", href: "shop.html?cat=electronics" },
    href: "shop.html?cat=electronics",
  },
];

/* ---------- بنرهای صفحه اصلی ---------- */
export const BANNERS = [
  {
    id: "bn1", placement: "home-beauty", image: "assets/img/banners/banner-beauty.jpg", theme: "light",
    kicker: "پیشنهاد محدود", title: "تا ۶۰٪ تخفیف مراقبت پوست و آرایش",
    sub: "ست‌های هدیه‌ی گلاو با بسته‌بندی ویژه", cta: { label: "مشاهده محصولات", href: "shop.html?cat=beauty" },
    href: "shop.html?cat=beauty",
  },
  {
    id: "bn2", placement: "home-kitchen", image: "assets/img/banners/banner-kitchen.jpg", theme: "dark",
    kicker: "جشنواره آشپزخانه", title: "تا ۵۰٪ تخفیف ظروف پخت‌وپز",
    sub: "ست‌های سرامیک و گرانیت آشپزچه با کد تخفیف CERAM500", cta: { label: "خرید ظروف", href: "shop.html?cat=home-kitchen&sub=cookware" },
    href: "shop.html?cat=home-kitchen&sub=cookware",
  },
  {
    id: "bn3", placement: "home-home", image: "assets/img/banners/banner-home.jpg", theme: "light",
    kicker: "کالکشن نسجی", title: "ست‌های روتختی؛ اتاق خوابی لطیف",
    sub: "نسجی پنبه‌ای با طرح‌های کلاسیک و هندسی", cta: { label: "مشاهده روتختی‌ها", href: "shop.html?cat=home-kitchen&sub=bedding" },
    href: "shop.html?cat=home-kitchen&sub=bedding",
  },
];

/* ---------- کدهای تخفیف ---------- */
export const COUPONS = [
  { code: "AURORA10", title: "۱۰٪ تخفیف اولین خرید", type: "percent", value: 10, minAmount: 1000000, maxDiscount: 500000, scope: "all", startsAt: "2026-01-01", endsAt: "2027-12-31", maxUses: 1000, used: 214, active: true },
  { code: "WELCOME500", title: "۵۰۰ هزار تومان تخفیف", type: "fixed", value: 500000, minAmount: 3000000, maxDiscount: 500000, scope: "all", startsAt: "2026-01-01", endsAt: "2027-06-31", maxUses: 500, used: 87, active: true },
  { code: "BEAUTY20", title: "۲۰٪ تخفیف آرایشی و بهداشتی", type: "percent", value: 20, minAmount: 800000, maxDiscount: 800000, scope: "categories", scopeCategories: ["beauty"], startsAt: "2026-11-01", endsAt: "2027-03-21", maxUses: 300, used: 45, active: true },
  { code: "KITCHEN15", title: "۱۵٪ تخفیف خانه و آشپزخانه", type: "percent", value: 15, minAmount: 2000000, maxDiscount: 1500000, scope: "categories", scopeCategories: ["home-kitchen"], startsAt: "2026-10-01", endsAt: "2027-01-30", maxUses: 200, used: 198, active: true },
];

/* ---------- کاربران اولیه ---------- */
export const USERS = [
  {
    id: "u-demo", name: "سارا محمدی", email: "demo@aurora.shop", password: "123456",
    role: "user", phone: "09121234567", wallet: 2500000, clubPoints: 1240, status: "active",
    joinedAt: "2025-03-12",
    addresses: [
      { id: "ad1", alias: "خانه", receiver: "سارا محمدی", phone: "09121234567", city: "تهران", state: "تهران", district: "منطقه ۶", postal: "1234567890", text: "خیابان ولیعصر، بالاتر از پارک‌وی، کوچه‌ی مهر، پلاک ۱۲، واحد ۴", isDefault: true },
      { id: "ad2", alias: "محل کار", receiver: "سارا محمدی", phone: "09121234567", city: "تهران", state: "تهران", district: "منطقه ۳", postal: "1234567890", text: "خیابان مطهری، بعد از میرزای شیرازی، مجتمع نگین، طبقه ۷", isDefault: false },
    ],
  },
  { id: "u-admin", name: "مدیر آرورا", email: "admin@aurora.shop", password: "admin123", role: "admin", phone: "09120000000", wallet: 0, clubPoints: 0, status: "active", joinedAt: "2024-01-01", addresses: [] },
  { id: "u2", name: "امیر حسینی", email: "amir@example.com", password: "123456", role: "user", phone: "09351112233", wallet: 350000, clubPoints: 420, status: "active", joinedAt: "2025-07-02", addresses: [] },
  { id: "u3", name: "نگار کریمی", email: "negar@example.com", password: "123456", role: "user", phone: "09193334455", wallet: 0, clubPoints: 860, status: "active", joinedAt: "2025-11-19", addresses: [] },
  { id: "u4", name: "رضا قاسمی", email: "reza@example.com", password: "123456", role: "user", phone: "09125556677", wallet: 120000, clubPoints: 95, status: "blocked", joinedAt: "2026-02-08", addresses: [] },
];

/* ---------- سفارش‌های نمونه ---------- */
export const ORDERS = [
  {
    id: "ord-1001", trace: "AR-7K2M-P9QX", userId: "u-demo",
    createdAt: "2026-11-20T10:24:00Z",
    status: "shipped", payMethod: "card", payStatus: "paid",
    items: [
      { productId: "w-knit-turtle", qty: 1, variant: { size: "M", color: "قهوه‌ای" } },
      { productId: "st-pen-set", qty: 2, variant: {} },
    ],
    receiver: { name: "سارا محمدی", phone: "09121234567" },
    address: "خیابان ولیعصر، بالاتر از پارک‌وی، کوچه‌ی مهر، پلاک ۱۲، واحد ۴ — تهران",
    shipping: "fast", couponCode: "AURORA10",
    timeline: [
      { status: "placed", at: "2026-11-20T10:24:00Z", desc: "سفارش ثبت شد" },
      { status: "paid", at: "2026-11-20T10:26:00Z", desc: "پرداخت موفق" },
      { status: "packed", at: "2026-11-21T08:10:00Z", desc: "سفارش بسته‌بندی شد" },
      { status: "shipped", at: "2026-11-21T15:40:00Z", desc: "تحویل پست سریع — کد مرسوله ۲۰۴۱۳۳۵" },
    ],
  },
  {
    id: "ord-1002", trace: "AR-3F8D-L2MN", userId: "u-demo",
    createdAt: "2026-10-02T18:02:00Z",
    status: "delivered", payMethod: "wallet", payStatus: "paid",
    items: [{ productId: "b-dropper", qty: 1, variant: {} }],
    receiver: { name: "سارا محمدی", phone: "09121234567" },
    address: "خیابان ولیعصر، بالاتر از پارک‌وی، کوچه‌ی مهر، پلاک ۱۲، واحد ۴ — تهران",
    shipping: "express", couponCode: null,
    timeline: [
      { status: "placed", at: "2026-10-02T18:02:00Z", desc: "سفارش ثبت شد" },
      { status: "paid", at: "2026-10-02T18:03:00Z", desc: "پرداخت با کیف پول" },
      { status: "shipped", at: "2026-10-03T09:00:00Z", desc: "تحویل داده شد" },
      { status: "delivered", at: "2026-10-04T13:20:00Z", desc: "به دست گیرنده رسید" },
    ],
  },
  {
    id: "ord-1003", trace: "AR-9B4T-K7WE", userId: "u2",
    createdAt: "2026-11-25T09:15:00Z",
    status: "pending", payMethod: "card", payStatus: "pending",
    items: [{ productId: "el-headphone-white", qty: 1, variant: {} }],
    receiver: { name: "امیر حسینی", phone: "09351112233" },
    address: "تهران، بزرگراه همت — نمونه سفارش پنل مدیریت",
    shipping: "express", couponCode: null,
    timeline: [{ status: "placed", at: "2026-11-25T09:15:00Z", desc: "سفارش ثبت شد؛ در انتظار پرداخت" }],
  },
];

/* ---------- نظرات نمونه ---------- */
export const REVIEWS = [
  { id: "r1", productId: "w-knit-turtle", userId: "u2", name: "امیر ح.", rating: 5, title: "کیفیت عالی", text: "بافتش خیلی نرمه و رنگش دقیقاً مثل عکسه. برای این قیمت واقعاً فوق‌العاده‌ست.", date: "2026-11-02", suggest: true, verified: true },
  { id: "r2", productId: "w-knit-turtle", userId: "u3", name: "نگار ک.", rating: 4, title: "خوب ولی سایزش بزرگ‌تر", text: "کیفیت خوبه؛ فقط یه سایز کوچیک‌تر بگیرید. ارسالشون هم سریع بود.", date: "2026-11-08", suggest: true, verified: true },
  { id: "r3", productId: "w-knit-turtle", userId: null, name: "مریم", rating: 5, title: "پشیمونم نکرد", text: "سومین خریدم از آرورا و باز هم عالی بود. دوخت تمیز، بسته‌بندی شیک.", date: "2026-11-15", suggest: false, verified: false },
  { id: "r4", productId: "w-coat-luna", userId: "u3", name: "نگار ک.", rating: 5, title: "پالتو رویایی", text: "پشم واقعی و آستر ساتنش خیلی باکیفیته. تو مهمانی‌ها همه ازش پرسیدن!", date: "2026-10-25", suggest: true, verified: true },
  { id: "r5", productId: "w-coat-luna", userId: null, name: "سمانه", rating: 4, title: "خوب", text: "به‌اندازه‌ی تصویر و توضیحات. فقط کاش سایزهای خاص‌تر هم داشت.", date: "2026-11-01", suggest: true, verified: false },
  { id: "r6", productId: "el-headphone-white", userId: "u2", name: "امیر ح.", rating: 5, title: "صدای شفاف", text: "نویزکنسلینگش برای محیط کار عالیه. باتری هم قولش صد در صد درمیاد.", date: "2026-11-10", suggest: true, verified: true },
  { id: "r7", productId: "el-headphone-white", userId: null, name: "پویا", rating: 4, title: "راحت و سبک", text: "برای استفاده‌ی روزانه عالیه؛ چند ساعتم تو گوشم درد نمی‌گیره.", date: "2026-11-18", suggest: true, verified: true },
  { id: "r8", productId: "b-dropper", userId: "u3", name: "نگار ک.", rating: 5, title: "پوستم ممنونم", text: "بعد دو هفته استفاده، بافت پوستم محسوس بهتر شده. جذبش سریع بدون چربیه.", date: "2026-10-30", suggest: true, verified: true },
  { id: "r9", productId: "h-pot-steel", userId: null, name: "م. رضایی", rating: 5, title: "آشپزخانه‌ام عوض شد", text: "گرما یکنواخت می‌پچه و تمیز کردنش راحته. استیلش واقعاً ۱۸/۸ هست.", date: "2026-11-05", suggest: true, verified: false },
  { id: "r10", productId: "j-halfset", userId: null, name: "الناز", rating: 5, title: "هدیه‌ی عالی", text: "با شناسنامه و جعبه‌ی مخمل اومد. ظریف و لطیف؛ دقیقاً چیزی که می‌خواستم.", date: "2026-11-12", suggest: true, verified: true },
  { id: "r11", productId: "sp-yoga-pink", userId: null, name: "زهرا م.", rating: 4, title: "ست کامل", text: "مت ضدلغزش واقعاً چسبندگی خوبی داره؛ دمبل‌ها هم برای شروع کافیه.", date: "2026-11-07", suggest: true, verified: false },
  { id: "r12", productId: "tr-laptop-pack", userId: "u2", name: "امیر ح.", rating: 5, title: "سفرپذیر", text: "بازش چمدونی هست و لپ‌تاپم راحت جا می‌شه. زیپ‌ها محکمن.", date: "2026-10-28", suggest: true, verified: true },
];

/* ---------- مقالات مجله ---------- */
export const ARTICLES = [
  {
    slug: "skin-morning-routine", title: "روتین مراقبت پوست صبح؛ هفت قدم ساده",
    category: "آرایشی و بهداشتی", image: "assets/img/blog/blog-1.jpg",
    date: "2026-11-18", readMin: 5, author: "تیم محتوا آرورا",
    excerpt: "صبح‌ها فقط ۷ قدم کوتاه بین شما و یک پوست سالم فاصله است؛ بدون محصولات گران و بدون سردرگمی.",
    content: `<p>روتین صبحگاهی قرار نیست پیچیده باشد. هدف اصلی، محافظت از پوست در برابر تنش‌های روز است: آلودگی، نور و خشکی.</p>
<h3>۱. پاک‌سازی ملایم</h3><p>با یک ژل بدون سولفات شروع کنید؛ پوست صبح تنها به پاک‌سازی سبک نیاز دارد.</p>
<h3>۲. تونر بدون الکل</h3><p>تعادل pH پوست را برگردانید و زمینه را برای جذب بهتر آماده کنید.</p>
<h3>۳. سرم آنتی‌اکسیدان</h3><p>ویتامین C بهترین انتخاب صبح است؛ از سرم‌های شیشه‌اییرا استفاده کنید تا اکسید نشود.</p>
<h3>۴ تا ۷. آبرسان، کرم دور چشم، ضدآفتاب و مرطوب‌کننده</h3><p>هر لایه را صبر کنید تا جذب شود. SPF را دست‌کم نگیرید؛ مهم‌ترین قدم ضدپیری است.</p><p>یادآوری: تداوم مهم‌تر از تعداد محصولات است. یک روتین ساده‌ی همیشگی، از یک روتین لوکسِ هفته‌ای یک‌بار بهتر است.</p>`,
  },
  {
    slug: "slow-mornings", title: "صبح‌های آرام؛ چیدمان میز صبحانه در ۱۰ دقیقه",
    category: "خانه و آشپزخانه", image: "assets/img/blog/blog-2.jpg",
    date: "2026-11-10", readMin: 4, author: "نگار شریفی",
    excerpt: "با سه عنصر ساده — سینی چوبی، شمع و ظروف سفید — میز صبحانه‌ای بسازید که هر روز especial باشد.",
    content: `<p>صبح‌ها وقتی با شتاب شروع می‌شوند، خستگی‌شان تا شب می‌ماند. چیدمان میز صبحانه یک تمرین ساده برای آرام‌تر کردن شروع روز است.</p>
<h3>قاعده‌ی سه رنگ</h3><p>سفید، چوب و سبز گیاهی؛ این ترکیب همیشه آرام‌بخش است و با هر دکوری جور می‌شود.</p>
<h3>ارتفاع‌های متفاوت</h3><p>یک لیوان بلند، یک بشقاب کوتاه و یک ظرف کوچک؛ بازی با ارتفاع، میز را حرفه‌ای نشان می‌دهد.</p>
<h3>نور طبیعی</h3><p>ظروف را نزدیک پنجره بچینید؛ نور صبح بهترین نور عکاسی و صبحانه است.</p>`,
  },
  {
    slug: "shelf-order", title: "نظم‌دهی قفسه‌ی مراقبت پوست؛ متد قفسه‌ی زنده",
    category: "آرایشی و بهداشتی", image: "assets/img/blog/blog-3.jpg",
    date: "2026-10-28", readMin: 4, author: "تیم محتوا آرورا",
    excerpt: "قفسه‌ی مرتب یعنی روتین سریع‌تر و مصرف آگاهانه‌تر؛ با این متد در ۲۰ دقیقه قفسه‌تان را تغییر دهید.",
    content: `<p>بیشتر ما محصولاتی داریم که استفاده نمی‌کنیم؛ چون پیدایشان نمی‌کنیم. قفسه‌ی منظم، مصرف را آگاه و روتین را سریع می‌کند.</p>
<h3>خالی کردن و دسته‌بندی</h3><p>همه‌ی محصولات را بیرون بریزید و به دسته‌های «صبح»، «شب» و «هفتگی» تقسیم کنید.</p>
<h3>قانون تاریخ انقضا</h3><p>هر ۶ ماه تاریخ PAO (مصرف پس از باز شدن) را چک کنید؛ محصولات باز شده عمر محدودی دارند.</p>
<h3>چیدمان بر اساس میزان استفاده</h3><p>پرمصرف‌ترین‌ها در دسترس‌ترین طبقه؛ محصولات دیرمصرف در بالا.</p>`,
  },
  {
    slug: "small-gifts", title: "هدیه‌های کوچک، اثرهای بزرگ",
    category: "خرید", image: "assets/img/blog/blog-4.jpg",
    date: "2026-10-15", readMin: 3, author: "سارا محمدی",
    excerpt: "لازم نیست برای هدیه دادن هزینه‌ی سنگین کنید؛ این ۵ گزینه‌ی کوچک اما به‌یادماندنی را ببینید.",
    content: `<p>هدیه‌ی خوب، هدیه‌ی گران نیست؛ هدیه‌ای است که نشان دهد شما را دیده‌ایم.</p>
<h3>ست‌های مینی‌اسایز</h3><p>ست‌های کوچک مراقبت پوست امکان امتحان برندهای جدید را می‌دهند؛ بدون تعهد بزرگ.</p>
<h3>باکس خشکبار</h3><p>ترکیب زعفران، پسته و شکلات تلخ؛ کلاسیک که هیچ‌وقت قدیمی نمی‌شود.</p>
<h3>دفتر و خودکار خوب</h3><p>برای کسی که ایده دارد، یک دفتر باکیفیت شروع یک عادت خوب است.</p>`,
  },
  {
    slug: "minimal-decor", title: "دکور مینیمال با وسایل طبیعی",
    category: "خانه و آشپزخانه", image: "assets/img/blog/blog-5.jpg",
    date: "2026-09-30", readMin: 5, author: "نگار شریفی",
    excerpt: "سه واز سرامیکی، یک شمع سویا و کمی شاخه‌ی خشک؛ دکوری که بدون شلوغی خانه را زنده نگه می‌دارد.",
    content: `<p>مینیمال یعنی حذف نکردن؛ یعنی انتخاب دقیق. چند عنصر طبیعی با فرم ساده، از ده‌ها تزئین شلوغ بهتر عمل می‌کند.</p>
<h3>بافت بافت</h3><p>سطوح بافت‌دار (سرامیک ریب‌دار، کنواس، چوب) عمق بصری می‌سازند بدون رنگ اضافه.</p>
<h3>تکرار فرم</h3><p>یک فرم (مثلاً قوس) را در دو سه نقطه تکرار کنید تا خانه یکدست دیده شود.</p>
<h3>نبض طبیعی</h3><p>شاخه‌ی خشک یا گل تازه، همیشه بهاری به فضا می‌دهد.</p>`,
  },
  {
    slug: "fashion-1405", title: "ترندهای بافت و پالتو؛ پاییز ۱۴۰۵",
    category: "مد و پوشاک", image: "assets/img/blog/blog-6.jpg",
    date: "2026-09-12", readMin: 6, author: "تیم محتوا آرورا",
    excerpt: "رنگ‌های کارامل، موکا و طوسی؛ بافت‌های درشت و پالتوهای اورسایز؛ راهنمای کامل استایل پاییز امسال.",
    content: `<p>پاییز ۱۴۰۵ فصل رنگ‌های گرم خنثی است. کارامل، موکا و شتری جای رنگ‌های جیغ را گرفته‌اند.</p>
<h3>پالتوی اورسایز</h3><p>برش افتاده‌ی شانه ترند اصلی فصل است; روی بافت‌های mỏng می‌نشیند و فرم آزاد می‌دهد.</p>
<h3>بافت‌های درشت</h3><p>کشباف‌های درشت با دامن یا شلوار مخمل; ترکیب بافت‌ها رمز استایل پاییز است.</p>
<h3>اکسسوری چرمی</h3><p>کیف سفید و کمربند قهوه‌ای؛ تضاد روشن و تیره استایل را کامل می‌کند.</p>`,
  },
];

/* ---------- سؤالات متداول ---------- */
export const FAQS = [
  { q: "ثبت سفارش در آرورا بدون عضویت ممکن است؟", a: "بله. می‌توانید بدون ساخت حساب، خرید خود را تکمیل کنید؛ البته با عضویت، پیگیری سفارش، کیف پول و امتیاز باشگاه برایتان فعال می‌شود." },
  { q: "هزینه ارسال چطور محاسبه می‌شود؟", a: "برای خریدهای بالای ۲ میلیون تومان ارسال رایگان است. در غیر این صورت بسته به روش انتخابی (پست پیشتاز یا ارسال سریع) مبلغ ارسال در مرحله‌ی چک‌اوت نمایش داده می‌شود." },
  { q: "امکان تعویض یا بازگشت کالا وجود دارد؟", a: "تا ۷ روز پس از تحویل، در صورت سالم بودن بسته‌بندی و استفاده‌نشدن کالا (به‌جز محصولات بهداشتی که باز شده‌اند قابل بازگشت نیستند) می‌توانید درخواست تعویض یا بازگشت ثبت کنید." },
  { q: "پرداخت از طریق کیف پول چگونه است؟", a: "پس از شارژ کیف پول در پنل حساب کاربری، در مرحله‌ی پرداخت گزینه‌ی «کیف پول آرورا» را انتخاب کنید؛ مبلغ بلافاصله کسر و سفارش ثبت می‌شود." },
  { q: "کد تخفیف چند بار قابل استفاده است؟", a: "هر کد تخفیف یک‌بار به ازای هر کد ملی/حساب کاربری قابل استفاده است؛ ظرفیت و تاریخ انقضای هر کد در صفحه‌ی کدها درج شده است." },
  { q: "کالاهای طلایی و جواهر چه گارانتی‌ای دارند؟", a: "تمام محصولات طلا و جواهر با شناسه اصالت، فاکتور رسمی و ضمانت تعویض ۷ روزه ارسال می‌شوند. وزن و عیار روی فاکتق قید می‌شود." },
  { q: "پیگیری سفارش از کجا ممکن است؟", a: "در صفحه‌ی «پیگیری سفارش» با وارد کردن کد پیگیری (AR-XXXX-XXXX) و شماره‌ی موبایل، وضعیت لحظه‌ای سفارش را می‌بینید." },
  { q: "آیا امکان خرید عمده یا همکاری در فروش وجود دارد؟", a: "برای همکاری در فروش و خرید عمده از بخش «تماس با ما» فرم بفرمایید؛ تیم تجاری آرورا خلال ۴۸ ساعت کاری پاسخ می‌دهد." },
];

/* ---------- لیست برندهای جستجو / تگ‌های محبوب ---------- */
export const POPULAR_SEARCHES = ["پالتو زنانه", "کتانی سفید", "ست روتختی", "سرم پوستی", "کیف دوشی", "هدفون بی‌سیم", "کوله لپ‌تاپ", "پسته خنجیری"];

export const PROVINCES = ["تهران", "البرز", "اصفهان", "فارس", "خراسان رضوی", "آذربایجان شرقی", "مازندران", "گیلان", "کرمان", "خوزستان", "مرکزی", "یزد", "قزوین", "قم", "همدان", "کردستان", "کرمانشاه", "بوشهر", "هرمزگان", "سیستان و بلوچستان", "چهارمحال و بختیاری", "لرستان", "ایلام", "اردبیل", "خراسان شمالی", "خراسان جنوبی", "سمنان", "زنجان"];

export const SITE = {
  name: "آرورا",
  latin: "AURORA",
  tagline: "خریدی خوش‌سلیقه",
  phone: "۰۲۱-۹۱۰۰۰۰۰۰",
  email: "support@aurora.shop",
  address: "تهران، خیابان ولیعصر، بالاتر از پارک‌وی، مجتمع آرورا، طبقه ۷",
  hours: "شنبه تا پنجشنبه، ۹ تا ۱۸ — پاسخ‌گویی آنلاین ۷/۲۴",
  description: "آرورا؛ فروشگاه اینترنتی مد، کیف و کفش، آرایشی و بهداشتی، خانه و آشپزخانه، جواهر و الکترونیک با ضمانت اصالت و ارسال سریع.",
};