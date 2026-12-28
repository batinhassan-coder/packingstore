// App Check: paste your Fraud Defense (reCAPTCHA Enterprise) website key here.
const RECAPTCHA_SITE_KEY = "6Ldm9VAuAAAAAD1GlaBzE5pO8m-P4JM7BLNr4Uhg";

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  getDocs,
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAiT2aqNg6DG7dfigm4hdy7TymsBF-XbsU",
  authDomain: "packing-store.firebaseapp.com",
  projectId: "packing-store",
  storageBucket: "packing-store.firebasestorage.app",
  messagingSenderId: "484449436356",
  appId: "1:484449436356:web:5bd390fc9c150ffeeabf91",
  measurementId: "G-VK7SSGVWPB"
};

const app = initializeApp(firebaseConfig);

async function initAppCheck(app) {
  if (!RECAPTCHA_SITE_KEY || RECAPTCHA_SITE_KEY.startsWith("PUT_")) {
    console.warn("App Check skipped: no reCAPTCHA site key yet.");
    return;
  }
  try {
    if (location.hostname === "localhost" || location.hostname === "127.0.0.1") {
      self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
    }
    const { initializeAppCheck, ReCaptchaEnterpriseProvider } =
      await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-app-check.js");
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(RECAPTCHA_SITE_KEY),
      isTokenAutoRefreshEnabled: true
    });
  } catch (err) {
    console.warn("App Check could not start:", err);
  }
}

// Data loading waits for this, but never longer than 4 seconds.
const appCheckReady = Promise.race([
  initAppCheck(app),
  new Promise((resolve) => setTimeout(resolve, 4000))
]);
// Keeps a copy of products and categories on the device for offline visits.
const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch((err) => console.warn("Service worker:", err));
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );
}

function safeUrl(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  if (raw.startsWith("data:image/")) return raw;
  try {
    const parsed = new URL(raw, window.location.href);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
  } catch {
    return "";
  }
  return "";
}

function optimizeImageKitUrl(url, width = 800, quality = 70) {
  const clean = safeUrl(url);
  if (!clean || clean.startsWith("data:")) return clean;
  try {
    const parsed = new URL(clean);
    if (parsed.hostname.endsWith("ik.imagekit.io") && !parsed.searchParams.has("tr")) {
      const hashIdx = clean.indexOf("#");
      const base = hashIdx >= 0 ? clean.slice(0, hashIdx) : clean;
      const hash = hashIdx >= 0 ? clean.slice(hashIdx) : "";
      const sep = base.includes("?") ? "&" : "?";
      return `${base}${sep}tr=w-${width},q-${quality},f-auto${hash}`;
    }
  } catch {
    return clean;
  }
  return clean;
}

const FALLBACK_IMAGE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 300'%3E%3Crect fill='%23dce8e6' width='400' height='300'/%3E%3Cpath d='M160 120h80v60h-80z' fill='none' stroke='%235b7c79' stroke-width='6' rx='8'/%3E%3Ccircle cx='185' cy='140' r='8' fill='%235b7c79'/%3E%3Cpath d='M165 170l22-20 18 15 16-12 14 17' fill='none' stroke='%235b7c79' stroke-width='5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E";

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const supportsHoverPointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

const WHATSAPP_NUMBER = "9647701542666";
const NEW_DAYS = 7;
const LANGS = ["ckb", "ar", "en"];

/* key: [ckb, ar, en] */
const I18N = {
  "splash.skip": ["بازدان", "تخطي", "Skip"],
  "splash.welcome": ["بەخێربێیت بۆ پاکینگ ستۆر", "أهلاً بكم في باكينغ ستور", "Welcome to Packing Store"],
  "wc.head": ["ئامادەکردنی پرسیارەکەت", "تجهيز استفسارك", "Preparing your message"],
  "wc.back": ["گەڕانەوە", "رجوع", "Back"],
  "wc.open": ["کردنەوەی وەتسەپ ئێستا", "افتح واتساب الآن", "Open WhatsApp now"],
  "wc.replay": ["دووبارە پێچانەوە", "إعادة التغليف", "Wrap again"],
  "wc.title1": ["ئامادەکردنی کارتۆنەکە", "تجهيز الكرتون", "Preparing the box"],
  "wc.title2": ["پێچانەوە بە نایلۆنی بڵق", "التغليف بالفقاعات", "Bubble wrapping"],
  "wc.title3": ["بەستنی شریتی قاوەیی", "لف الشريط البني", "Adding the brown tape"],
  "wc.title4": ["مۆرکردن بە تیپی شەفاف", "الإغلاق بشريط شفاف", "Sealing with clear tape"],
  "wc.title5": ["ئامادەیە بۆ وەتسەپ", "جاهز لواتساب", "Ready for WhatsApp"],
  "wc.detail1": ["کاڵای داواکراو بە ئارامی دەخرێتە ناو کارتۆنەکەوە", "نضع المنتج في الكرتون بعناية", "Your item goes gently into the box"],
  "wc.detail2": ["نایلۆنی بڵقی کریستاڵی بە لەسەرخۆیی دەکشێنرێت", "نلف غلاف الفقاعات بهدوء", "Bubble wrap rolls over slowly"],
  "wc.detail3": ["شریتی کرافتی پاراستن دەبەسترێت بە کارتۆنەکەوە", "نثبت شريط الكرافت على الكرتون", "Kraft tape goes around the box"],
  "wc.detail4": ["ناوەڕاستی شریتەکان مۆر دەکرێت و نامەکە ئامادە دەبێت", "نختم وسط الشريط", "The tape is sealed"],
  "wc.detail5": ["داواکارییەکەت بە جوانی پێچرایەوە", "تم تغليف طلبك بشكل جميل", "Your request is nicely wrapped"],
  "nav.title": ["پاکینگ ستۆر | کاتالۆگی کاڵاکان", "باكينغ ستور | كتالوج المنتجات", "Packing Store | Product catalog"],
  "nav.brand": ["پاکینگ ستۆر", "باكينغ ستور", "Packing Store"],
  "nav.catalog": ["کاتالۆگ", "الكتالوج", "Catalog"],
  "nav.contact": ["پەیوەندی", "اتصل بنا", "Contact"],
  "nav.lang": ["گۆڕینی زمان", "تغيير اللغة", "Change language"],
  "nav.langShort": ["کوردی", "العربية", "English"],
  "nav.theme": ["گۆڕینی دۆخی تاریک و ڕووناک", "تبديل الوضع الداكن والفاتح", "Toggle dark and light mode"],
  "nav.top": ["سەرەتای لاپەڕە", "أعلى الصفحة", "Top of page"],
  "hero.eyebrow": ["کاتالۆگی دیگیتاڵی دوکان — بەبێ نرخ", "كتالوج المتجر الرقمي — بدون أسعار", "Our digital shop catalog — no prices"],
  "hero.title": ["کەلوپەلی سەفەری و بۆنەکان،", "لوازم السفر والمناسبات،", "Disposables and party supplies,"],
  "hero.titleAccent": ["بە شێوەیەکی مۆدێرن ببینە", "شاهدها بأسلوب عصري", "seen the modern way"],
  "hero.desc": ["قاپ، کەوچک و چەتاڵ، پەرداخ، زبڵی خۆڵ و هەموو پێداویستیەکانی بۆنە و سەیران. دۆخی بەردەستبوون بزانە و کاڵاکان بە گۆشەی ٣٦٠° بسوڕێنە.", "أطباق وملاعق وشوك وأكواب وأكياس قمامة وكل ما تحتاجه للمناسبات والنزهات. تعرّف على التوفر ودوّر المنتجات بزاوية ٣٦٠°.", "Plates, cutlery, cups, trash bags and everything for parties and picnics. Check availability and spin products in 360°."],
  "hero.cta": ["سەیرکردنی کاڵاکان", "تصفح المنتجات", "Browse products"],
  "hero.only360": ["تەنها کاڵاکانی ٣٦٠°", "منتجات ٣٦٠° فقط", "360° products only"],
  "hero.tile": ["پیشاندانی کاڵا لە هەموو گۆشەیەکەوە", "عرض المنتج من كل الزوايا", "See products from every angle"],
  "hero.categories": ["پۆلێنەکان", "الأقسام", "Categories"],
  "hero.parts": ["{n} بەش", "{n} أقسام", "{n} sections"],
  "hero.live": ["دۆخی زیندوو", "حالة مباشرة", "Live status"],
  "hero.statTotal": ["کۆی کاڵاکان", "مجموع المنتجات", "Total products"],
  "hero.statAvailable": ["بەردەستە ئێستا", "متوفر الآن", "Available now"],
  "hero.stat360": ["پیشاندانی ٣٦٠°", "عرض ٣٦٠°", "360° views"],
  "hero.statCategories": ["پۆلێنی سەرەکی", "الأقسام الرئيسية", "Main categories"],
  "hero.scroll": ["بۆ خوارەوە", "إلى الأسفل", "Scroll down"],
  "filter.search": ["بگەڕێ بۆ قاپ، کەوچک، پەرداخ...", "ابحث عن أطباق، ملاعق، أكواب...", "Search plates, spoons, cups..."],
  "filter.searchLabel": ["گەڕان لە کاڵاکان", "البحث في المنتجات", "Search products"],
  "filter.clear": ["سڕینەوەی گەڕان", "مسح البحث", "Clear search"],
  "filter.quick": ["فلتەری خێرا", "تصفية سريعة", "Quick filters"],
  "filter.categories": ["پۆلێنەکان", "الأقسام", "Categories"],
  "filter.all": ["هەمووی", "الكل", "All"],
  "filter.available": ["تەنها بەردەست", "المتوفر فقط", "Available only"],
  "filter.featured": ["پێشنیارکراو", "مميز", "Featured"],
  "filter.bulk": ["بە کۆمەڵ", "بالجملة", "Bulk"],
  "results.loading": ["خەریکی بارکردنی کاڵاکانە...", "جارٍ تحميل المنتجات...", "Loading products..."],
  "results.none": ["هیچ کاڵایەک نەدۆزرایەوە", "لم يتم العثور على منتجات", "No products found"],
  "results.count": ["پیشاندانی {n} کاڵا", "عدد المنتجات المعروضة: {n}", "Products shown: {n}"],
  "results.chip": ["{n} کاڵا", "المنتجات: {n}", "Products: {n}"],
  "results.error": ["هەڵە لە بارکردنی کاڵاکان", "خطأ في تحميل المنتجات", "Could not load products"],
  "results.note": ["تێبینی: ئەم وێبسایتە تەنها بۆ بینینی کاڵاکانە و نرخ لەسەر ئایتمەکان نییە.", "ملاحظة: هذا الموقع لعرض المنتجات فقط ولا يتضمن أسعاراً.", "Note: this site only shows products; no prices are listed."],
  "state.errorTitle": ["کێشەیەک لە بارکردنی کاڵاکاندا ڕوویدا", "حدثت مشكلة أثناء تحميل المنتجات", "Something went wrong while loading"],
  "state.errorSub": ["تکایە هێڵی ئینتەرنێتەکەت بپشکنە و دووبارە هەوڵبدەرەوە.", "تحقق من اتصال الإنترنت وحاول مرة أخرى.", "Check your connection and try again."],
  "state.offline": ["ئینتەرنێت نییە — زانیاری پاشەکەوتکراو پیشان دەدرێت", "لا يوجد إنترنت — تُعرض بيانات محفوظة", "Offline: showing saved data"],
  "state.retry": ["دووبارە هەوڵبدەرەوە", "أعد المحاولة", "Try again"],
  "state.emptyTitle": ["هیچ کاڵایەک بەم ناو یان پۆلێنە نەدۆزرایەوە", "لا يوجد منتج بهذا الاسم أو القسم", "No product matches this name or category"],
  "state.emptySub": ["وشەیەکی تر بنووسە یان هەموو فلتەرەکان بسڕەوە.", "جرّب كلمة أخرى أو امسح كل الفلاتر.", "Try another word or clear all filters."],
  "state.reset": ["پیشاندانی هەموو کاڵاکان", "عرض كل المنتجات", "Show all products"],
  "modal.available": ["بەردەستە", "متوفر", "Available"],
  "modal.out": ["تەواو بووە", "نفد", "Out of stock"],
  "modal.view": ["بینین", "عرض", "View"],
  "modal.product": ["کاڵا", "منتج", "Product"],
  "modal.noName": ["بێ ناو", "بدون اسم", "Unnamed"],
  "modal.general": ["گشتی", "عام", "General"],
  "modal.close": ["داخستن", "إغلاق", "Close"],
  "modal.detailsLabel": ["وردەکاری کاڵا", "تفاصيل المنتج", "Product details"],
  "modal.noDetails": ["هیچ وردەکارییەکی تر تۆمار نەکراوە.", "لا توجد تفاصيل إضافية.", "No further details."],
  "modal.noPrice": ["ئەم کاڵایە لە کاتالۆگدا بەبێ نرخ پیشان دەدرێت.", "يُعرض هذا المنتج في الكتالوج بدون سعر.", "This product is listed without a price."],
  "modal.share": ["هاوبەشکردن", "مشاركة", "Share"],
  "modal.copied": ["بەستەرەکە کۆپی کرا", "تم نسخ الرابط", "Link copied"],
  "modal.shareFail": ["نەتوانرا بەستەرەکە هاوبەش بکرێت", "تعذرت مشاركة الرابط", "Could not share the link"],
  "modal.whatsapp": ["پرسیار لە WhatsApp", "استفسر عبر واتساب", "Ask on WhatsApp"],
  "modal.addCart": ["زیادکردن بۆ لیستی داواکاری", "أضف إلى قائمة الطلب", "Add to request list"],
  "modal.modes": ["شێوازی پیشاندان", "طريقة العرض", "View mode"],
  "modal.photo": ["وێنە", "صورة", "Photo"],
  "modal.photos": ["وێنەکان ({n})", "الصور ({n})", "Photos ({n})"],
  "modal.photoN": ["وێنەی {n}", "الصورة {n}", "Photo {n}"],
  "modal.prev": ["وێنەی پێشوو", "الصورة السابقة", "Previous photo"],
  "modal.next": ["وێنەی دواتر", "الصورة التالية", "Next photo"],
  "modal.loading3d": ["خەریکی بارکردنی مۆدێلی ٣D...", "جارٍ تحميل المجسم ٣D...", "Loading 3D model..."],
  "modal.badge360": ["پیشاندانی ٣٦٠ پلە", "عرض ٣٦٠ درجة", "360 degree view"],
  "modal.viewer": ["پیشاندەری ٣٦٠ پلە — ڕابکێشە یان کلیلی تیر بەکاربهێنە", "عارض ٣٦٠ درجة — اسحب أو استخدم الأسهم", "360 viewer — drag or use arrow keys"],
  "modal.drag": ["بۆ سوڕاندن ڕابکێشە", "اسحب للتدوير", "Drag to rotate"],
  "modal.playPause": ["ڕاگرتن یان سوڕانەوە", "إيقاف أو تدوير", "Pause or rotate"],
  "modal.pause": ["ڕاگرتن", "إيقاف", "Pause"],
  "modal.rotate": ["سوڕانەوە", "تدوير", "Rotate"],
  "modal.angle": ["گۆشەی ٣٦٠ پلە", "زاوية العرض", "View angle"],
  "modal.zoomIn": ["گەورەکردنەوە", "تكبير", "Zoom in"],
  "modal.zoomOut": ["بچووککردنەوە", "تصغير", "Zoom out"],
  "modal.zoomReset": ["گەڕاندنەوەی زووم", "إعادة ضبط التكبير", "Reset zoom"],
  "badge.new": ["نوێ", "جديد", "New"],
  "badge.featured": ["پێشنیارکراو", "مميز", "Featured"],
  "badge.bulk": ["بە کۆمەڵ", "بالجملة", "Bulk"],
  "cart.title": ["لیستی داواکاری", "قائمة الطلب", "Request list"],
  "cart.open": ["کردنەوەی لیستی داواکاری", "فتح قائمة الطلب", "Open request list"],
  "cart.empty": ["لیستەکەت بەتاڵە.", "قائمتك فارغة.", "Your list is empty."],
  "cart.send": ["ناردن بە WhatsApp", "إرسال عبر واتساب", "Send on WhatsApp"],
  "cart.clear": ["بەتاڵکردنەوە", "إفراغ القائمة", "Clear list"],
  "cart.added": ["زیادکرا بۆ لیستەکە", "أضيف إلى القائمة", "Added to your list"],
  "cart.add": ["زیادکردن: {name}", "إضافة: {name}", "Add: {name}"],
  "cart.more": ["زیادکردنی ژمارە", "زيادة الكمية", "Increase quantity"],
  "cart.less": ["کەمکردنەوەی ژمارە", "تقليل الكمية", "Decrease quantity"],
  "cart.remove": ["لابردن", "إزالة", "Remove"],
  "wa.product": ["سڵاو، دەربارەی ئەم کاڵایە پرسیارم هەیە: {name}", "مرحباً، لدي استفسار عن هذا المنتج: {name}", "Hello, I have a question about this product: {name}"],
  "wa.cart": ["سڵاو، ئەم کاڵایانەم دەوێت:", "مرحباً، أريد هذه المنتجات:", "Hello, I would like these products:"],
  "contact.title": ["پەیوەندی و لقەکانمان", "اتصل بنا وفروعنا", "Contact and branches"],
  "contact.branch1": ["لقی ١", "الفرع ١", "Branch 1"],
  "contact.branch2": ["لقی ٢", "الفرع ٢", "Branch 2"],
  "contact.address1": ["سلێمانی - ئیسکان - بەرامبەر کەمپی کۆنی کچان", "السليمانية - إسكان - مقابل القسم الداخلي القديم للبنات", "Sulaymaniyah, Iskan, opposite the old girls' camp"],
  "contact.address2": ["سلێمانی - کازیوەی ١ - فەرعی پشت بۆباچا", "السليمانية - كازيوة ١ - الفرع خلف بوباتشا", "Sulaymaniyah, Kaziwa 1, side street behind Bobacha"],
  "contact.reach": ["پەیوەندیمان پێوە بکە", "تواصل معنا", "Get in touch"],
  "contact.phone": ["مۆبایل:", "الهاتف:", "Phone:"],
  "contact.hours1": ["شەممە تا پێنجشەممە: ٨ی بەیانی تا ١٢ی شەو", "السبت إلى الخميس: ٨ صباحاً - ١٢ ليلاً", "Saturday to Thursday: 8 am to midnight"],
  "contact.friday1": ["هەینی: ١ی دوانیوەڕۆ تا ١٠ی شەو", "الجمعة: ١ ظهراً - ١٠ ليلاً", "Friday: 1 pm to 10 pm"],
  "contact.hours2": ["شەممە تا پێنجشەممە: ٢ی دوانیوەڕۆ تا ١٠ی شەو", "السبت إلى الخميس: ٢ ظهراً - ١٠ ليلاً", "Saturday to Thursday: 2 pm to 10 pm"],
  "contact.friday2": ["هەینی: داخراوە", "الجمعة: مغلق", "Friday: closed"],
  "contact.map": ["بینین لەسەر نەخشە", "عرض على الخريطة", "View on map"],
  "contact.instagram": ["ئینستاگرام:", "إنستغرام:", "Instagram:"],
  "contact.facebook": ["فەیسبووک:", "فيسبوك:", "Facebook:"],
  "footer.note": ["بەبێ پیشاندانی نرخ — تەنها بینین و زانینی بەردەستبوون", "بدون أسعار — للعرض ومعرفة التوفر فقط", "No prices — browse and check availability"]
};

function readStorage(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function writeStorage(key, value) {
  try { localStorage.setItem(key, value); } catch {}
}

let currentLang = LANGS.includes(readStorage("catalog-lang")) ? readStorage("catalog-lang") : "ckb";
let categoryTranslations = {};

function t(key, vars = {}) {
  const row = I18N[key];
  if (!row) return key;
  return row[LANGS.indexOf(currentLang)].replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
}

function formatNumber(n) {
  if (currentLang === "en") return String(n);
  return String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
}

function localized(item, field) {
  const suffix = { ar: "Ar", en: "En" }[currentLang];
  const value = suffix ? String(item[field + suffix] || "").trim() : "";
  return value || String(item[field] || "");
}

function categoryLabel(ckb) {
  return categoryTranslations?.[currentLang]?.[ckb] || ckb;
}

function isNewProduct(item) {
  const time = item.createdAt?.toMillis?.();
  return Boolean(time) && Date.now() - time < NEW_DAYS * 86400000;
}

function badgesHtml(item) {
  const badges = [];
  if (item.featured === true) badges.push(`<span class="badge-featured">★ ${t("badge.featured")}</span>`);
  if (isNewProduct(item)) badges.push(`<span class="badge-new">${t("badge.new")}</span>`);
  if (item.isBulk === true) badges.push(`<span class="badge-bulk">${t("badge.bulk")}</span>`);
  return badges.length ? `<span class="badge-row">${badges.join("")}</span>` : "";
}

function statusHtml(isAvailable) {
  return `<span class="status-badge ${isAvailable ? "status-available" : "status-unavailable"}">
    ${isAvailable ? '<span class="pulse-dot" aria-hidden="true"></span>' : ""}${t(isAvailable ? "modal.available" : "modal.out")}
  </span>`;
}

function resolveFrames360(product) {
  if (!product) return [];

  if (Array.isArray(product.images360) && product.images360.length >= 2) {
    return product.images360.map((u) => safeUrl(u)).filter(Boolean);
  }

  const pattern = typeof product.frames360Pattern === "string"
    ? product.frames360Pattern.trim()
    : "";
  const count = Number(product.frames360Count);
  const startRaw = Number(product.frames360Start);
  const start = Number.isFinite(startRaw) ? startRaw : 1;

  if (pattern && Number.isInteger(count) && count >= 2 && count <= 180) {
    const frames = [];
    for (let i = 0; i < count; i++) {
      const n = start + i;
      const candidate = pattern
        .replace(/\{nnn\}/gi, String(n).padStart(3, "0"))
        .replace(/\{nn\}/gi, String(n).padStart(2, "0"))
        .replace(/\{n\}/gi, String(n));
      const valid = safeUrl(candidate);
      if (valid) frames.push(valid);
    }
    if (frames.length >= 2) return frames;
  }

  return [];
}

function resolveGallery(product) {
  const list = [];
  const mainImg = safeUrl(product.imageUrl);
  if (mainImg) list.push(mainImg);
  if (Array.isArray(product.gallery)) {
    product.gallery.forEach((u) => {
      const valid = safeUrl(u);
      if (valid && !list.includes(valid)) list.push(valid);
    });
  }
  return list;
}

function has360OrModel(product) {
  return resolveFrames360(product).length >= 2 || Boolean(safeUrl(product.modelUrl));
}

const catalogGrid = document.getElementById("catalogGrid");
const searchInput = document.getElementById("searchInput");
const searchClearBtn = document.getElementById("searchClearBtn");
const categoryFilters = document.getElementById("categoryFilters");
const filterIndicator = document.getElementById("filterIndicator");
const resultsCount = document.getElementById("resultsCount");
const emptyState = document.getElementById("emptyState");
const errorState = document.getElementById("errorState");
const resetFiltersBtn = document.getElementById("resetFiltersBtn");
const retryBtn = document.getElementById("retryBtn");
const onlyAvailableBtn = document.getElementById("onlyAvailableBtn");
const only360Btn = document.getElementById("only360Btn");
const heroOnly360Btn = document.getElementById("heroOnly360Btn");
const headerCountChip = document.getElementById("headerCountChip");
const themeToggle = document.getElementById("themeToggle");

const statTotal = document.getElementById("statTotal");
const statAvailable = document.getElementById("statAvailable");
const stat360 = document.getElementById("stat360");

const productModal = document.getElementById("productModal");
const modalBackdrop = document.getElementById("modalBackdrop");
const modalSheet = document.getElementById("modalSheet");
const modalDragArea = document.getElementById("modalDragArea");
const modalCloseBtn = document.getElementById("modalCloseBtn");
const modalCategoryHeader = document.getElementById("modalCategoryHeader");
const modalCategory = document.getElementById("modalCategory");
const modalTitle = document.getElementById("modalTitle");
const modalStatusWrap = document.getElementById("modalStatusWrap");
const modalDetails = document.getElementById("modalDetails");
const mediaModeTabs = document.getElementById("mediaModeTabs");
const mediaStage = document.getElementById("mediaStage");

const onlyBulkBtn = document.getElementById("onlyBulkBtn");
const langBtn = document.getElementById("langBtn");
const cartBtn = document.getElementById("cartBtn");
const cartCount = document.getElementById("cartCount");
const modalBadges = document.getElementById("modalBadges");
const modalBulkNote = document.getElementById("modalBulkNote");
const modalShareBtn = document.getElementById("modalShareBtn");
const modalWhatsappBtn = document.getElementById("modalWhatsappBtn");
const modalAddCartBtn = document.getElementById("modalAddCartBtn");
const cartOverlay = document.getElementById("cartOverlay");
const cartBackdrop = document.getElementById("cartBackdrop");
const cartSheet = document.getElementById("cartSheet");
const cartCloseBtn = document.getElementById("cartCloseBtn");
const cartList = document.getElementById("cartList");
const cartEmpty = document.getElementById("cartEmpty");
const cartSendBtn = document.getElementById("cartSendBtn");
const cartClearBtn = document.getElementById("cartClearBtn");

let onlyBulk = false;
let onlyFeatured = false;
const onlyFeaturedBtn = document.getElementById("onlyFeaturedBtn");
let productsLoaded = false;
let loadFailed = false;
let categoryList = [];
let modalItem = null;
let openedByClick = false;
let pendingClick = false;
let modalCloseTimer = null;
let cartLastFocus = null;
let cart = loadCart();
let allProducts = [];
let selectedCategory = "all";
let searchQuery = "";
let onlyAvailable = false;
let only360 = false;
let activeViewer360 = null;
let lastFocusedElement = null;
let filterTimer = null;
let cardObserver = null;
let modelViewerLoaded = false;

function getCurrentTheme() {
  const attr = document.documentElement.getAttribute("data-theme");
  if (attr === "dark" || attr === "light") return attr;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

themeToggle.addEventListener("click", () => {
  const next = getCurrentTheme() === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  try {
    localStorage.setItem("catalog-theme", next);
  } catch {}
});

function positionFilterIndicator() {
  const activeBtn = categoryFilters.querySelector(".filter-btn.active");
  if (!activeBtn || !filterIndicator) return;
  filterIndicator.style.width = `${activeBtn.offsetWidth}px`;
  filterIndicator.style.transform = `translate3d(${activeBtn.offsetLeft}px, 0, 0)`;
}

window.addEventListener("resize", positionFilterIndicator);
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(positionFilterIndicator);
}

function renderSkeletons(count = 8) {
  catalogGrid.innerHTML = Array.from({ length: count })
    .map(
      () => `
      <div class="skeleton-card" aria-hidden="true">
        <div class="skeleton-box skeleton-img"></div>
        <div class="skeleton-body">
          <div class="skeleton-box skeleton-line w-40"></div>
          <div class="skeleton-box skeleton-line w-80"></div>
          <div class="skeleton-box skeleton-line w-60"></div>
          <div class="skeleton-box skeleton-pill"></div>
        </div>
      </div>`
    )
    .join("");
}

function animateCounter(el, target) {
  if (!el) return;
  if (prefersReducedMotion || target === 0) {
    el.textContent = formatNumber(target);
    return;
  }
  const duration = 850;
  const start = performance.now();
  function tick(now) {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = formatNumber(Math.round(target * eased));
    if (t < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

function updateStats() {
  const total = allProducts.length;
  const available = allProducts.filter((p) => p.status === "available").length;
  const interactive = allProducts.filter((p) => has360OrModel(p)).length;

  animateCounter(statTotal, total);
  animateCounter(statAvailable, available);
  animateCounter(stat360, interactive);
  headerCountChip.textContent = t("results.chip", { n: formatNumber(total) });
  if (onlyFeaturedBtn) onlyFeaturedBtn.hidden = !allProducts.some((p) => p.featured === true);
  if (onlyBulkBtn) onlyBulkBtn.hidden = !allProducts.some((p) => p.isBulk === true);

  const show360Filter = interactive > 0;
  only360Btn.hidden = !show360Filter;
  heroOnly360Btn.hidden = !show360Filter;
}

function setupCardObserver() {
  if (cardObserver) cardObserver.disconnect();
  if (prefersReducedMotion || !("IntersectionObserver" in window)) {
    catalogGrid.querySelectorAll(".product-card").forEach((c) => {
      c.classList.remove("card-enter");
      c.classList.add("card-visible");
    });
    return;
  }

  cardObserver = new IntersectionObserver(
    (entries) => {
      let delayIdx = 0;
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const card = entry.target;
        card.style.transitionDelay = `${Math.min(delayIdx * 45, 240)}ms`;
        card.classList.remove("card-enter");
        card.classList.add("card-visible");
        cardObserver.unobserve(card);
        delayIdx += 1;
        setTimeout(() => { card.style.transitionDelay = "0ms"; }, 520);
      });
    },
    { threshold: 0.08, rootMargin: "40px 0px" }
  );

  catalogGrid.querySelectorAll(".product-card").forEach((card) => cardObserver.observe(card));
}

function attachCardTilt(card) {
  if (!supportsHoverPointer || prefersReducedMotion) return;
  let rafId = 0;

  card.addEventListener("pointermove", (e) => {
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      const rect = card.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      card.style.setProperty("--rx", `${((0.5 - py) * 7).toFixed(2)}deg`);
      card.style.setProperty("--ry", `${((px - 0.5) * 7).toFixed(2)}deg`);
      card.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
      card.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
      rafId = 0;
    });
  });

  card.addEventListener("pointerleave", () => {
    card.style.setProperty("--rx", "0deg");
    card.style.setProperty("--ry", "0deg");
  });
}

function createProductCard(item) {
  const isAvailable = item.status === "available";
  const imgSrc = optimizeImageKitUrl(item.imageUrl, 600, 75) || FALLBACK_IMAGE;
  const name = localized(item, "name") || t("modal.noName");

  const card = document.createElement("article");
  card.className = prefersReducedMotion ? "product-card card-visible" : "product-card card-enter";

  card.innerHTML = `
    <div class="product-image-wrap">
      ${has360OrModel(item) ? `<span class="badge-360" role="img" aria-label="${t("modal.badge360")}">360°</span>` : ""}
      ${badgesHtml(item)}
      <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(name)}" loading="lazy" decoding="async" />
    </div>
    <div class="product-body">
      <span class="product-category">${escapeHtml(categoryLabel(item.category || "") || t("modal.general"))}</span>
      <h2 class="product-name">${escapeHtml(name)}</h2>
      <p class="product-details">${escapeHtml(localized(item, "details"))}</p>
      <div class="card-footer-row">
        ${statusHtml(isAvailable)}
        <button type="button" class="card-open-hint" aria-label="${escapeHtml(`${t("modal.view")}: ${name}`)}">${t("modal.view")}</button>
        ${isAvailable ? `<button type="button" class="card-add-btn" aria-label="${escapeHtml(t("cart.add", { name }))}">+</button>` : ""}
      </div>
    </div>
  `;

  const img = card.querySelector("img");
  img.addEventListener("error", () => {
    if (img.src !== FALLBACK_IMAGE) img.src = FALLBACK_IMAGE;
  });

  const openBtn = card.querySelector(".card-open-hint");
  card.addEventListener("click", (e) => {
    if (e.target.closest(".card-add-btn")) {
      addToCart(item.id);
      return;
    }
    lastFocusedElement = openBtn;
    pendingClick = true;
    location.hash = `product=${encodeURIComponent(item.id)}`;
  });
  attachCardTilt(card);
  return card;
}

// Makes search forgiving: Arabic vs Kurdish letter forms, missing diacritics,
// zero-width joiners and Arabic/Persian digits all match each other.
const SEARCH_LETTERS = {
  "ي": "ی", "ى": "ی", "ێ": "ی", "ك": "ک", "ة": "ه", "ە": "ه", "ھ": "ه",
  "ۆ": "و", "ڕ": "ر", "ڵ": "ل", "أ": "ا", "إ": "ا", "آ": "ا"
};

function normalizeSearch(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640\u200B-\u200F]/g, "")
    .replace(/[يىێكةەھۆڕڵأإآ]/g, (ch) => SEARCH_LETTERS[ch])
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\s+/g, " ")
    .trim();
}

function getFilteredProducts() {
  const searchWords = normalizeSearch(searchQuery).split(" ").filter(Boolean);
  return allProducts.filter((item) => {
    const matchesCategory = selectedCategory === "all" || item.category === selectedCategory;
    const matchesAvail = !onlyAvailable || item.status === "available";
    const matches360 = !only360 || has360OrModel(item);
    const searchText = normalizeSearch([
      item.name, localized(item, "name"),
      item.details, localized(item, "details"), item.bulkNote,
      item.category, categoryLabel(item.category || "")
    ].join(" "));
    // Every typed word must appear, in any order.
    const matchesSearch = searchWords.every((word) => searchText.includes(word));
    return matchesCategory && matchesAvail && matches360 && matchesSearch && (!onlyBulk || item.isBulk === true) && (!onlyFeatured || item.featured === true);
  });
}

function renderCatalog(animate = true) {
  if (!productsLoaded) return;
  errorState.classList.add("hidden");
  const doRender = () => {
    const filtered = getFilteredProducts();
    catalogGrid.innerHTML = "";
    if (filtered.length === 0) {
      emptyState.classList.remove("hidden");
      resultsCount.textContent = t("results.none");
    } else {
      emptyState.classList.add("hidden");
      resultsCount.textContent = t("results.count", { n: formatNumber(filtered.length) });
      const fragment = document.createDocumentFragment();
      filtered.forEach((item) => fragment.appendChild(createProductCard(item)));
      catalogGrid.appendChild(fragment);
      setupCardObserver();
    }
    catalogGrid.classList.remove("is-filtering");
  };

  if (animate && !prefersReducedMotion) {
    clearTimeout(filterTimer);
    catalogGrid.classList.add("is-filtering");
    filterTimer = setTimeout(doRender, 170);
  } else {
    doRender();
  }
}

class Viewer360 {
  constructor(container, frameUrls, fallbackUrl) {
    this.container = container;
    this.rawUrls = frameUrls;
    this.urls = frameUrls.map((u) => optimizeImageKitUrl(u, 800, 70));
    this.fallbackUrl = fallbackUrl || FALLBACK_IMAGE;
    this.frames = new Array(this.urls.length).fill(null);
    this.failed = new Set();
    this.loadedCount = 0;

    this.currentFloat = 0;
    this.currentIndex = 0;
    this.velocity = 0;
    this.isDragging = false;
    this.isAutoRotating = !prefersReducedMotion;
    this.zoom = 1;
    this.hasInteracted = false;
    this.destroyed = false;

    this.activePointers = new Map();
    this.lastX = 0;
    this.lastPinchDist = null;
    this.lastTapTime = 0;
    this.rafId = 0;
    this.lastFrameTime = 0;

    this.renderDOM();
    this.bindEvents();
    this.resizeCanvas();
    this.drawFrame(0);
    this.startPreload();
    this.startLoop();
  }

  renderDOM() {
    this.container.innerHTML = `
      <div class="viewer360">
        <div class="viewer360-viewport" tabindex="0" role="application" aria-label="${t("modal.viewer")}">
          <div class="viewer360-progress" aria-hidden="true">
            <div class="viewer360-progress-bar"></div>
          </div>
          <canvas class="viewer360-canvas"></canvas>
          <span class="viewer360-badge" aria-hidden="true">360°</span>
          <span class="viewer360-progress-label" aria-live="polite">${formatNumber(0)}%</span>
          <div class="viewer360-hint">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M5 12h14M9 8l-4 4 4 4M15 8l4 4-4 4" />
            </svg>
            <span>${t("modal.drag")}</span>
          </div>
        </div>
        <div class="viewer360-controls">
          <button type="button" class="v360-btn v360-play-btn" aria-label="${t("modal.playPause")}">
            <span class="play-label">${t(this.isAutoRotating ? "modal.pause" : "modal.rotate")}</span>
          </button>
          <input type="range" class="v360-slider" min="0" max="${Math.max(0, this.urls.length - 1)}" value="0" aria-label="${t("modal.angle")}" />
          <span class="v360-counter">${formatNumber(1)} / ${formatNumber(this.urls.length)}</span>
          <div class="v360-zoom-group">
            <button type="button" class="v360-btn v360-zoom-out" aria-label="${t("modal.zoomOut")}">−</button>
            <button type="button" class="v360-btn v360-zoom-reset" aria-label="${t("modal.zoomReset")}">${formatNumber(1)}×</button>
            <button type="button" class="v360-btn v360-zoom-in" aria-label="${t("modal.zoomIn")}">+</button>
          </div>
        </div>
      </div>
    `;

    this.viewport = this.container.querySelector(".viewer360-viewport");
    this.canvas = this.container.querySelector(".viewer360-canvas");
    this.ctx = this.canvas.getContext("2d");
    this.progressBar = this.container.querySelector(".viewer360-progress-bar");
    this.progressWrap = this.container.querySelector(".viewer360-progress");
    this.progressLabel = this.container.querySelector(".viewer360-progress-label");
    this.hint = this.container.querySelector(".viewer360-hint");
    this.playBtn = this.container.querySelector(".v360-play-btn");
    this.playLabel = this.container.querySelector(".play-label");
    this.slider = this.container.querySelector(".v360-slider");
    this.counter = this.container.querySelector(".v360-counter");
    this.zoomResetBtn = this.container.querySelector(".v360-zoom-reset");
    this.zoomInBtn = this.container.querySelector(".v360-zoom-in");
    this.zoomOutBtn = this.container.querySelector(".v360-zoom-out");
  }

  resizeCanvas() {
    if (!this.viewport || !this.canvas) return;
    const rect = this.viewport.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.drawFrame(this.currentIndex);
    }
  }

  buildLoadOrder() {
    const n = this.urls.length;
    const order = [];
    const seen = new Set();
    const push = (i) => {
      if (i >= 0 && i < n && !seen.has(i)) {
        seen.add(i);
        order.push(i);
      }
    };
    push(0);
    for (let step = 6; step >= 1; step = Math.floor(step / 2)) {
      for (let i = 0; i < n; i += step) push(i);
      if (step === 1) break;
    }
    return order;
  }

  startPreload() {
    const queue = this.buildLoadOrder();
    const total = queue.length;
    let cursor = 0;

    const updateProgress = () => {
      if (this.destroyed) return;
      const done = this.loadedCount + this.failed.size;
      const pct = Math.round((done / total) * 100);
      this.progressBar.style.width = `${pct}%`;
      this.progressLabel.textContent = `${formatNumber(pct)}%`;
      if (done >= total) {
        setTimeout(() => {
          if (this.destroyed) return;
          this.progressWrap.classList.add("hidden");
          this.progressLabel.classList.add("hidden");
        }, 350);
      }
    };

    const next = () => {
      if (this.destroyed || cursor >= queue.length) return;
      const idx = queue[cursor++];
      const img = new Image();
      img.decoding = "async";

      img.onload = () => {
        if (this.destroyed) return;
        this.frames[idx] = img;
        this.loadedCount += 1;
        if (idx === this.currentIndex || this.loadedCount === 1) {
          this.drawFrame(this.currentIndex);
        }
        updateProgress();
        next();
      };

      img.onerror = () => {
        if (this.destroyed) return;
        if (img.dataset.retried !== "1" && this.rawUrls[idx] !== img.src) {
          img.dataset.retried = "1";
          img.src = this.rawUrls[idx];
          return;
        }
        this.failed.add(idx);
        updateProgress();
        next();
      };

      img.src = this.urls[idx];
    };

    for (let w = 0; w < 4; w++) next();
  }

  getNearestLoadedFrame(idx) {
    if (this.frames[idx]) return this.frames[idx];
    const n = this.frames.length;
    for (let offset = 1; offset < n; offset++) {
      const right = (idx + offset) % n;
      if (this.frames[right]) return this.frames[right];
      const left = (idx - offset + n) % n;
      if (this.frames[left]) return this.frames[left];
    }
    return null;
  }

  drawFrame(idx) {
    if (!this.ctx || !this.canvas) return;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    this.ctx.clearRect(0, 0, cw, ch);

    const img = this.getNearestLoadedFrame(idx);
    if (!img) {
      if (!this.fallbackImg) {
        this.fallbackImg = new Image();
        this.fallbackImg.onload = () => {
          if (!this.destroyed && this.loadedCount === 0) this.drawFrame(this.currentIndex);
        };
        this.fallbackImg.src = this.fallbackUrl;
      }
      if (this.fallbackImg.complete && this.fallbackImg.naturalWidth > 0) {
        this.drawContained(this.fallbackImg, cw, ch);
      }
      return;
    }
    this.drawContained(img, cw, ch);
  }

  drawContained(img, cw, ch) {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;
    const scale = Math.min(cw / iw, ch / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = "high";
    this.ctx.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
  }

  setFrameFloat(val) {
    const n = this.urls.length;
    if (n === 0) return;
    this.currentFloat = ((val % n) + n) % n;
    const idx = Math.floor(this.currentFloat);
    if (idx !== this.currentIndex) {
      this.currentIndex = idx;
      this.drawFrame(idx);
      this.slider.value = String(idx);
      this.counter.textContent = `${formatNumber(idx + 1)} / ${formatNumber(n)}`;
    }
  }

  setZoom(nextZoom) {
    this.zoom = Math.max(1, Math.min(2.5, nextZoom));
    this.canvas.style.transform = `scale(${this.zoom.toFixed(3)})`;
    this.zoomResetBtn.textContent = `${formatNumber(this.zoom.toFixed(1).replace(/\.0$/, ""))}×`;
  }

  markInteracted() {
    if (!this.hasInteracted) {
      this.hasInteracted = true;
      this.hint.classList.add("is-hidden");
    }
    if (this.isAutoRotating) this.setAutoRotate(false);
  }

  setAutoRotate(active) {
    this.isAutoRotating = active;
    this.playLabel.textContent = t(active ? "modal.pause" : "modal.rotate");
  }

  getPinchDistance() {
    const pts = Array.from(this.activePointers.values());
    if (pts.length < 2) return null;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  bindEvents() {
    this.onResize = () => this.resizeCanvas();
    window.addEventListener("resize", this.onResize);

    this.onPointerDown = (e) => {
      this.viewport.setPointerCapture(e.pointerId);
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.markInteracted();

      if (this.activePointers.size === 1) {
        const now = Date.now();
        if (now - this.lastTapTime < 280) this.setZoom(this.zoom > 1.2 ? 1 : 1.8);
        this.lastTapTime = now;
        this.isDragging = true;
        this.velocity = 0;
        this.lastX = e.clientX;
        this.viewport.classList.add("is-dragging");
      } else if (this.activePointers.size === 2) {
        this.isDragging = false;
        this.lastPinchDist = this.getPinchDistance();
        this.viewport.classList.add("is-zooming");
      }
    };

    this.onPointerMove = (e) => {
      if (!this.activePointers.has(e.pointerId)) return;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size === 2) {
        const dist = this.getPinchDistance();
        if (this.lastPinchDist && dist) this.setZoom(this.zoom * (dist / this.lastPinchDist));
        this.lastPinchDist = dist;
        return;
      }

      if (!this.isDragging) return;
      const dx = e.clientX - this.lastX;
      this.lastX = e.clientX;
      const sensitivity = Math.max(4, this.viewport.clientWidth / (this.urls.length * 1.15));
      const deltaFrames = -dx / sensitivity;
      this.velocity = deltaFrames;
      this.setFrameFloat(this.currentFloat + deltaFrames);
    };

    this.onPointerUp = (e) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size < 2) {
        this.lastPinchDist = null;
        this.viewport.classList.remove("is-zooming");
      }
      if (this.activePointers.size === 0) {
        this.isDragging = false;
        this.viewport.classList.remove("is-dragging");
      }
    };

    this.onWheel = (e) => {
      e.preventDefault();
      this.markInteracted();
      this.setZoom(this.zoom + (e.deltaY < 0 ? 0.2 : -0.2));
    };

    this.onKeyDown = (e) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        this.markInteracted();
        this.setFrameFloat(this.currentIndex + 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        this.markInteracted();
        this.setFrameFloat(this.currentIndex - 1);
      } else if (e.key === " ") {
        e.preventDefault();
        this.setAutoRotate(!this.isAutoRotating);
      }
    };

    this.viewport.addEventListener("pointerdown", this.onPointerDown);
    this.viewport.addEventListener("pointermove", this.onPointerMove);
    this.viewport.addEventListener("pointerup", this.onPointerUp);
    this.viewport.addEventListener("pointercancel", this.onPointerUp);
    this.viewport.addEventListener("wheel", this.onWheel, { passive: false });
    this.viewport.addEventListener("keydown", this.onKeyDown);

    this.playBtn.addEventListener("click", () => this.setAutoRotate(!this.isAutoRotating));
    this.slider.addEventListener("input", () => {
      this.markInteracted();
      this.velocity = 0;
      this.setFrameFloat(Number(this.slider.value));
    });
    this.zoomInBtn.addEventListener("click", () => this.setZoom(this.zoom + 0.35));
    this.zoomOutBtn.addEventListener("click", () => this.setZoom(this.zoom - 0.35));
    this.zoomResetBtn.addEventListener("click", () => this.setZoom(1));
  }

  startLoop() {
    this.lastFrameTime = performance.now();
    const tick = (now) => {
      if (this.destroyed) return;
      const dt = Math.min(48, now - this.lastFrameTime) / 16.667;
      this.lastFrameTime = now;

      if (!this.isDragging) {
        if (Math.abs(this.velocity) > 0.015) {
          this.setFrameFloat(this.currentFloat + this.velocity * dt);
          this.velocity *= Math.pow(0.92, dt);
        } else if (this.isAutoRotating && this.loadedCount >= 2) {
          this.setFrameFloat(this.currentFloat + 0.14 * dt);
        }
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener("resize", this.onResize);
    if (this.viewport) {
      this.viewport.removeEventListener("pointerdown", this.onPointerDown);
      this.viewport.removeEventListener("pointermove", this.onPointerMove);
      this.viewport.removeEventListener("pointerup", this.onPointerUp);
      this.viewport.removeEventListener("pointercancel", this.onPointerUp);
      this.viewport.removeEventListener("wheel", this.onWheel);
      this.viewport.removeEventListener("keydown", this.onKeyDown);
    }
  }
}

function destroyActiveMedia() {
  if (activeViewer360) {
    activeViewer360.destroy();
    activeViewer360 = null;
  }
  mediaStage.innerHTML = "";
}

function loadModelViewerScript() {
  if (modelViewerLoaded || customElements.get("model-viewer")) {
    modelViewerLoaded = true;
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.type = "module";
    script.src = "https://cdn.jsdelivr.net/npm/@google/model-viewer@3.5.0/dist/model-viewer.min.js";
    script.onload = () => { modelViewerLoaded = true; resolve(); };
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

function renderSingleImage(item) {
  const src = optimizeImageKitUrl(item.imageUrl, 1000, 82) || FALLBACK_IMAGE;
  mediaStage.innerHTML = `
    <div class="single-media-wrap">
      <img src="${escapeHtml(src)}" alt="${escapeHtml(localized(item, "name") || t("modal.product"))}" />
    </div>
  `;
  const img = mediaStage.querySelector("img");
  img.addEventListener("error", () => {
    if (img.src !== FALLBACK_IMAGE) img.src = FALLBACK_IMAGE;
  });
}

function renderGallery(item, urls) {
  let idx = 0;
  const optimized = urls.map((u) => optimizeImageKitUrl(u, 1000, 82));

  mediaStage.innerHTML = `
    <div class="gallery-viewer">
      <div class="gallery-main">
        <button type="button" class="gallery-nav prev" aria-label="${t("modal.prev")}">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 18l6-6-6-6"/></svg>
        </button>
        <img class="gallery-active-img" src="${escapeHtml(optimized[0] || FALLBACK_IMAGE)}" alt="${escapeHtml(localized(item, "name") || t("modal.product"))}" />
        <button type="button" class="gallery-nav next" aria-label="${t("modal.next")}">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M15 18l-6-6 6-6"/></svg>
        </button>
      </div>
      <div class="gallery-thumbs">
        ${urls
          .map(
            (u, i) => `
          <button type="button" class="gallery-thumb ${i === 0 ? "active" : ""}" data-index="${i}" aria-label="${t("modal.photoN", { n: formatNumber(i + 1) })}">
            <img src="${escapeHtml(optimizeImageKitUrl(u, 220, 70))}" alt="" loading="lazy" />
          </button>`
          )
          .join("")}
      </div>
    </div>
  `;

  const mainImg = mediaStage.querySelector(".gallery-active-img");
  const mainWrap = mediaStage.querySelector(".gallery-main");
  const thumbs = mediaStage.querySelectorAll(".gallery-thumb");

  const show = (nextIdx) => {
    idx = (nextIdx + optimized.length) % optimized.length;
    mainImg.src = optimized[idx] || FALLBACK_IMAGE;
    thumbs.forEach((t, i) => t.classList.toggle("active", i === idx));
  };

  mainImg.addEventListener("error", () => {
    if (mainImg.src !== FALLBACK_IMAGE) mainImg.src = FALLBACK_IMAGE;
  });

  mediaStage.querySelector(".gallery-nav.prev").addEventListener("click", () => show(idx - 1));
  mediaStage.querySelector(".gallery-nav.next").addEventListener("click", () => show(idx + 1));
  thumbs.forEach((btn) => btn.addEventListener("click", () => show(Number(btn.dataset.index))));

  let startX = null;
  mainWrap.addEventListener("touchstart", (e) => { startX = e.touches[0].clientX; }, { passive: true });
  mainWrap.addEventListener("touchend", (e) => {
    if (startX === null) return;
    const dx = e.changedTouches[0].clientX - startX;
    startX = null;
    const forward = document.documentElement.dir === "rtl" ? dx > 0 : dx < 0;
    if (Math.abs(dx) > 45) show(forward ? idx + 1 : idx - 1);
  });
}

async function renderModel3D(item, modelUrl) {
  mediaStage.innerHTML = `<div class="model-viewer-wrap"><p style="color:var(--text-muted);font-weight:700;">${t("modal.loading3d")}</p></div>`;
  try {
    await loadModelViewerScript();
    if (modalItem !== item || !mediaStage.querySelector(".model-viewer-wrap")) return;
    mediaStage.innerHTML = `
      <div class="model-viewer-wrap">
        <model-viewer
          src="${escapeHtml(modelUrl)}"
          alt="${escapeHtml(localized(item, "name") || t("modal.product"))}"
          poster="${escapeHtml(optimizeImageKitUrl(item.imageUrl, 800, 75))}"
          camera-controls
          auto-rotate
          shadow-intensity="1"
          loading="eager"
        ></model-viewer>
      </div>
    `;
  } catch {
    renderSingleImage(item);
  }
}

function openProductModal(item, triggerEl) {
  if (triggerEl) lastFocusedElement = triggerEl;
  clearTimeout(modalCloseTimer);
  modalItem = item;
  destroyActiveMedia();

  const isAvailable = item.status === "available";
  const frames360 = resolveFrames360(item);
  const galleryUrls = resolveGallery(item);
  const modelUrl = safeUrl(item.modelUrl);

  const category = categoryLabel(item.category || "") || t("modal.general");
  modalCategoryHeader.textContent = category;
  modalCategory.textContent = category;
  modalTitle.textContent = localized(item, "name") || t("modal.noName");
  modalDetails.textContent = localized(item, "details") || t("modal.noDetails");
  modalStatusWrap.innerHTML = statusHtml(isAvailable);
  if (modalBadges) modalBadges.innerHTML = badgesHtml(item);
  if (modalBulkNote) {
    const note = item.isBulk === true ? String(item.bulkNote || "").trim() : "";
    modalBulkNote.textContent = note;
    modalBulkNote.hidden = !note;
  }
  if (modalAddCartBtn) modalAddCartBtn.hidden = !isAvailable;

  const modes = [];
  if (frames360.length >= 2) modes.push({ id: "360", label: `${formatNumber(360)}°` });
  if (modelUrl) modes.push({ id: "3d", label: `${formatNumber(3)}D` });
  if (galleryUrls.length > 1) {
    modes.push({ id: "gallery", label: t("modal.photos", { n: formatNumber(galleryUrls.length) }) });
  } else if (modes.length > 0 && galleryUrls.length === 1) {
    modes.push({ id: "photo", label: t("modal.photo") });
  }

  const activateMode = (modeId) => {
    destroyActiveMedia();
    mediaModeTabs.querySelectorAll(".media-tab-btn").forEach((b) => {
      const active = b.dataset.mode === modeId;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });

    if (modeId === "360") {
      activeViewer360 = new Viewer360(mediaStage, frames360, optimizeImageKitUrl(item.imageUrl, 800, 75));
    } else if (modeId === "3d") {
      renderModel3D(item, modelUrl);
    } else if (modeId === "gallery") {
      renderGallery(item, galleryUrls);
    } else {
      renderSingleImage(item);
    }
  };

  if (modes.length > 1) {
    mediaModeTabs.classList.remove("hidden");
    mediaModeTabs.innerHTML = modes
      .map(
        (m, i) => `
        <button type="button" role="tab" class="media-tab-btn ${i === 0 ? "active" : ""}" aria-selected="${i === 0}" data-mode="${m.id}">
          ${escapeHtml(m.label)}
        </button>`
      )
      .join("");
    mediaModeTabs.querySelectorAll(".media-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => activateMode(btn.dataset.mode));
    });
  } else {
    mediaModeTabs.classList.add("hidden");
    mediaModeTabs.innerHTML = "";
  }

  productModal.classList.remove("hidden");
  productModal.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  modalSheet.style.transform = "";

  requestAnimationFrame(() => {
    if (modalItem !== item) return;
    productModal.classList.add("is-open");
    const defaultMode = modes.length > 0 ? modes[0].id : (galleryUrls.length > 1 ? "gallery" : "photo");
    activateMode(defaultMode);
    modalCloseBtn.focus();
  });
}

function hideProductModal() {
  if (!modalItem) return;
  modalItem = null;
  productModal.classList.remove("is-open");
  productModal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
  modalSheet.style.transform = "";

  modalCloseTimer = setTimeout(() => {
    destroyActiveMedia();
    productModal.classList.add("hidden");
    if (lastFocusedElement?.isConnected) lastFocusedElement.focus();
  }, 300);
}

function closeProductModal() {
  if (!modalItem) return;
  const hasHash = Boolean(productIdFromHash());
  hideProductModal();
  if (!hasHash) return;
  if (openedByClick) history.back();
  else history.replaceState(history.state, "", location.pathname + location.search);
  openedByClick = false;
}

function productIdFromHash() {
  const match = location.hash.match(/^#product=(.+)$/);
  if (!match) return "";
  try { return decodeURIComponent(match[1]); } catch { return ""; }
}

function syncModalWithHash() {
  if (!productsLoaded) return;
  const id = productIdFromHash();
  const item = id ? allProducts.find((p) => p.id === id) : null;
  const fromClick = pendingClick;
  pendingClick = false;
  if (!item) { hideProductModal(); return; }
  if (modalItem === item) return;
  openedByClick = fromClick;
  openProductModal(item);
}

window.addEventListener("hashchange", syncModalWithHash);

function showToast(msg) {
  let toast = document.getElementById("toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "toast";
    toast.setAttribute("role", "status");
    document.body.appendChild(toast);
  }
  toast.className = "toast is-visible";
  toast.textContent = msg;
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("is-visible"), 2400);
}

async function shareProduct(item) {
  const url = `${location.origin}${location.pathname}#product=${encodeURIComponent(item.id)}`;
  try {
    if (navigator.share) {
      await navigator.share({ title: localized(item, "name"), url });
    } else {
      await navigator.clipboard.writeText(url);
      showToast(t("modal.copied"));
    }
  } catch (err) {
    if (err?.name !== "AbortError") showToast(t("modal.shareFail"));
  }
}

function whatsappUrl(text) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

/* ---- Carton wrapping animation shown before WhatsApp ---- */
const WC_DURATION = 6200;
const wc = Object.fromEntries(
  ["waCarton", "wcImg", "wcKraft", "wcRoll", "wcBandV", "wcBandH", "wcSeal", "wcGloss", "wcTitle",
   "wcDetail", "wcFill", "wcPct", "wcReady", "wcMsg", "wcLink", "wcSkip", "wcReplay", "wcClose"]
    .map((id) => [id, document.getElementById(id)])
);
let wcFrameId = 0;
let wcLastFocus = null;

// If the photo is missing, the drawn box from the CSS stays visible.
wc.wcImg.addEventListener("error", () => { wc.wcImg.hidden = true; });

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeSine = (v) => -(Math.cos(Math.PI * clamp01(v)) - 1) / 2;
const easeOut = (v) => 1 - Math.pow(1 - clamp01(v), 3);
// Fades in from a to b, holds until c, fades out by d.
const fade = (p, a, b, c, d) => (p < a ? 0 : p < b ? (p - a) / (b - a) : p < c ? 1 : clamp01(1 - (p - c) / (d - c)));

function drawCarton(p) {
  wc.wcFill.style.width = `${p}%`;
  wc.wcPct.textContent = `${formatNumber(Math.round(p))}%`;

  const wrap = easeSine((p - 18) / 34);
  wc.wcKraft.style.opacity = p < 18 ? 1 : p < 54 ? 1 - wrap : 0;
  wc.wcKraft.style.clipPath = `inset(0 0 0 ${(wrap * 100).toFixed(1)}%)`;
  wc.wcRoll.style.opacity = fade(p, 16, 22, 49, 55);
  wc.wcRoll.style.left = `${33 + wrap * 34}%`;
  wc.wcBandV.style.opacity = wc.wcBandH.style.opacity = fade(p, 52, 56, 80, 90);
  wc.wcBandV.style.transform = `scaleY(${easeSine((p - 52) / 13)})`;
  wc.wcBandH.style.transform = `rotate(2.2deg) scaleX(${easeSine((p - 61) / 12)})`;
  wc.wcSeal.style.opacity = fade(p, 74, 78, 86, 94);
  wc.wcSeal.style.transform = `scale(${0.86 + 0.14 * easeOut((p - 74) / 10)})`;
  const shine = p < 72 || p > 96 ? 0 : (p - 72) / 24;
  wc.wcGloss.style.opacity = shine > 0 ? Math.sin(shine * Math.PI) * 0.72 : 0;
  wc.wcGloss.style.transform = `translateX(${-75 + shine * 150}%)`;

  const step = p < 18 ? 1 : p < 52 ? 2 : p < 76 ? 3 : p < 96 ? 4 : 5;
  const title = t(`wc.title${step}`);
  if (wc.wcTitle.textContent !== title) {
    wc.wcTitle.textContent = title;
    wc.wcDetail.textContent = t(`wc.detail${step}`);
  }
}

function finishCarton() {
  cancelAnimationFrame(wcFrameId);
  drawCarton(100);
  wc.wcSkip.hidden = true;
  wc.wcReady.hidden = false;
  wc.wcLink.focus();
}

function playCarton() {
  cancelAnimationFrame(wcFrameId);
  wc.wcReady.hidden = true;
  wc.wcSkip.hidden = false;
  if (prefersReducedMotion) { finishCarton(); return; }
  wc.wcSkip.focus();
  const start = performance.now();
  const frame = (now) => {
    const p = clamp01((now - start) / WC_DURATION) * 100;
    if (p >= 100) { finishCarton(); return; }
    drawCarton(p);
    wcFrameId = requestAnimationFrame(frame);
  };
  drawCarton(0);
  wcFrameId = requestAnimationFrame(frame);
}

function openCarton(url, message = "") {
  wcLastFocus = document.activeElement;
  wc.wcLink.href = url;
  wc.wcMsg.textContent = message;
  wc.wcMsg.hidden = !message;
  if (!wc.wcImg.src) wc.wcImg.src = wc.wcImg.dataset.src;
  wc.waCarton.classList.remove("hidden");
  playCarton();
}

function closeCarton() {
  if (wc.waCarton.classList.contains("hidden")) return;
  cancelAnimationFrame(wcFrameId);
  wc.waCarton.classList.add("hidden");
  wcLastFocus?.focus?.();
}

function openWhatsapp(text) {
  openCarton(whatsappUrl(text), text);
}

wc.wcClose.addEventListener("click", closeCarton);
wc.wcSkip.addEventListener("click", finishCarton);
wc.wcReplay.addEventListener("click", playCarton);
window.addEventListener("hashchange", closeCarton);

// The WhatsApp link in the contact section uses the same animation.
document.querySelectorAll('#contact a[href^="https://wa.me/"]').forEach((link) => {
  link.addEventListener("click", (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    openCarton(link.href);
  });
});

// Capture phase, so Escape and Tab don't also act on the dialog underneath.
document.addEventListener("keydown", (e) => {
  if (wc.waCarton.classList.contains("hidden")) return;
  if (e.key === "Escape") { e.stopPropagation(); closeCarton(); return; }
  if (e.key !== "Tab") return;
  e.stopPropagation();
  e.preventDefault();
  const items = [...wc.waCarton.querySelectorAll("button, a[href]")].filter((el) => el.offsetParent !== null);
  const next = items.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1);
  items[(next + items.length) % items.length]?.focus();
}, true);

function loadCart() {
  try {
    const saved = JSON.parse(localStorage.getItem("catalog-cart"));
    return Array.isArray(saved)
      ? saved.filter((e) => e && typeof e.id === "string" && Number.isInteger(e.qty) && e.qty > 0)
      : [];
  } catch {
    return [];
  }
}

function saveCart() {
  writeStorage("catalog-cart", JSON.stringify(cart));
}

function updateCart() {
  saveCart();
  renderCart();
}

function addToCart(id) {
  const entry = cart.find((e) => e.id === id);
  if (entry) entry.qty = Math.min(999, entry.qty + 1);
  else cart.push({ id, qty: 1 });
  updateCart();
  showToast(t("cart.added"));
}

function changeQty(id, delta) {
  const entry = cart.find((e) => e.id === id);
  if (!entry) return;
  entry.qty = Math.max(1, Math.min(999, entry.qty + delta));
  updateCart();
}

function removeFromCart(id) {
  cart = cart.filter((e) => e.id !== id);
  updateCart();
}

function cartEntries() {
  return cart
    .map((e) => ({ ...e, item: allProducts.find((p) => p.id === e.id) }))
    .filter((e) => e.item);
}

function renderCart() {
  const entries = cartEntries();
  const total = (productsLoaded ? entries : cart).reduce((sum, e) => sum + e.qty, 0);
  if (cartCount) {
    cartCount.textContent = formatNumber(total);
    cartCount.hidden = total === 0;
  }
  if (!cartList) return;

  const active = document.activeElement?.closest?.(".cart-item button");
  const focusKey = active ? [active.closest(".cart-item").dataset.id, active.dataset.action] : null;

  cartList.innerHTML = entries
    .map(({ id, qty, item }) => `
      <li class="cart-item" data-id="${escapeHtml(id)}">
        <span class="cart-item-name">${escapeHtml(localized(item, "name") || t("modal.noName"))}</span>
        <span class="cart-qty">
          <button type="button" class="cart-qty-btn" data-action="less" aria-label="${t("cart.less")}">−</button>
          <span>${formatNumber(qty)}</span>
          <button type="button" class="cart-qty-btn" data-action="more" aria-label="${t("cart.more")}">+</button>
        </span>
        <button type="button" class="cart-remove-btn" data-action="remove">${t("cart.remove")}</button>
      </li>`)
    .join("");

  if (focusKey) {
    const row = [...cartList.children].find((li) => li.dataset.id === focusKey[0]);
    (row?.querySelector(`[data-action="${focusKey[1]}"]`) || cartCloseBtn)?.focus();
  }
  if (cartEmpty) cartEmpty.hidden = entries.length > 0;
  if (cartSendBtn) cartSendBtn.disabled = entries.length === 0;
  if (cartClearBtn) cartClearBtn.disabled = entries.length === 0;
}

function openCart() {
  if (!cartOverlay) return;
  cartLastFocus = document.activeElement;
  renderCart();
  cartOverlay.classList.remove("hidden");
  cartOverlay.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  requestAnimationFrame(() => {
    cartOverlay.classList.add("is-open");
    cartCloseBtn?.focus();
  });
}

function closeCart() {
  if (!cartOverlay || cartOverlay.classList.contains("hidden")) return;
  cartOverlay.classList.remove("is-open");
  cartOverlay.classList.add("hidden");
  cartOverlay.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
  cartLastFocus?.focus?.();
}

function cartMessage() {
  const lines = cartEntries().map(
    ({ qty, item }) => `• ${localized(item, "name") || t("modal.noName")} × ${formatNumber(qty)}`
  );
  return [t("wa.cart"), ...lines].join("\n");
}

cartBtn?.addEventListener("click", openCart);
cartCloseBtn?.addEventListener("click", closeCart);
cartBackdrop?.addEventListener("click", closeCart);
cartSendBtn?.addEventListener("click", () => openWhatsapp(cartMessage()));
cartClearBtn?.addEventListener("click", () => { cart = []; updateCart(); cartCloseBtn?.focus(); });
cartList?.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const { id } = btn.closest(".cart-item").dataset;
  if (btn.dataset.action === "remove") { removeFromCart(id); cartCloseBtn?.focus(); }
  else changeQty(id, btn.dataset.action === "more" ? 1 : -1);
});

modalShareBtn?.addEventListener("click", () => modalItem && shareProduct(modalItem));
modalAddCartBtn?.addEventListener("click", () => modalItem && addToCart(modalItem.id));
modalWhatsappBtn?.addEventListener("click", () => {
  if (!modalItem) return;
  const url = `${location.origin}${location.pathname}#product=${encodeURIComponent(modalItem.id)}`;
  openWhatsapp(`${t("wa.product", { name: localized(modalItem, "name") })}\n${url}`);
});

modalCloseBtn.addEventListener("click", closeProductModal);
modalBackdrop.addEventListener("click", closeProductModal);

document.addEventListener("keydown", (e) => {
  const cartOpen = cartOverlay?.classList.contains("is-open");
  const dialog = cartOpen ? cartSheet : productModal.classList.contains("is-open") ? productModal : null;
  if (!dialog) return;
  if (e.key === "Escape") { cartOpen ? closeCart() : closeProductModal(); return; }
  if (e.key === "Tab") {
    const focusables = [...dialog.querySelectorAll(
      'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"]), a[href]'
    )].filter((el) => el.offsetParent !== null);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
});

let sheetStartY = null;
let sheetDeltaY = 0;

modalDragArea.addEventListener("touchstart", (e) => {
  sheetStartY = e.touches[0].clientY;
  sheetDeltaY = 0;
  modalSheet.style.transition = "none";
}, { passive: true });

modalDragArea.addEventListener("touchmove", (e) => {
  if (sheetStartY === null) return;
  const dy = e.touches[0].clientY - sheetStartY;
  if (dy > 0) {
    sheetDeltaY = dy;
    modalSheet.style.transform = `translate3d(0, ${dy}px, 0)`;
  }
}, { passive: true });

modalDragArea.addEventListener("touchend", () => {
  if (sheetStartY === null) return;
  modalSheet.style.transition = "";
  if (sheetDeltaY > 95) closeProductModal();
  else modalSheet.style.transform = "";
  sheetStartY = null;
  sheetDeltaY = 0;
});

function renderCategories() {
  categoryFilters.querySelectorAll(".filter-btn").forEach((b) => b.remove());
  ["all", ...categoryList].forEach((name) => {
    const btn = document.createElement("button");
    const active = name === selectedCategory;
    btn.type = "button";
    btn.className = active ? "filter-btn active" : "filter-btn";
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", String(active));
    btn.dataset.category = name;
    btn.textContent = name === "all" ? t("filter.all") : categoryLabel(name);
    categoryFilters.appendChild(btn);
  });
  positionFilterIndicator();

  const items = categoryList.map((n) => `<span>${escapeHtml(categoryLabel(n))}</span><i class="ticker-sep">✦</i>`).join("");
  document.querySelectorAll(".ticker-group").forEach((g) => { g.innerHTML = items.repeat(2); });

  const count = formatNumber(categoryList.length);
  const stat = document.getElementById("statCategories");
  if (stat) stat.textContent = count;
  const tile = document.querySelector(".tile-float-a strong");
  if (tile) tile.textContent = t("hero.parts", { n: count });
}

async function loadCategories() {
  categoryList = ["قاپ", "کەوچک و چەتاڵ", "پەرداخ", "زبڵی خۆڵ", "سەفەری و بۆنە"];
  renderCategories();
  try {
    await appCheckReady;
    const data = (await getDoc(doc(db, "settings", "categories"))).data();
    if (Array.isArray(data?.list) && data.list.length) categoryList = data.list;
    categoryTranslations = data?.translations || {};
  } catch (err) {
    console.warn("Categories load error:", err);
  }
  if (selectedCategory !== "all" && !categoryList.includes(selectedCategory)) selectedCategory = "all";
  renderCategories();
  // products may have arrived first
  renderCatalog(false);
}

function applyStaticI18n() {
  const root = document.documentElement;
  root.lang = currentLang;
  root.dir = currentLang === "en" ? "ltr" : "rtl";
  document.title = t("nav.title");
  document.querySelectorAll("#langMenu [data-lang]").forEach((el) => {
    el.setAttribute("aria-current", String(el.dataset.lang === currentLang));
  });
  document.getElementById("langCode").textContent = { ckb: "کو", ar: "ع", en: "EN" }[currentLang];
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
  document.querySelectorAll("[data-i18n-aria]").forEach((el) => { el.setAttribute("aria-label", t(el.dataset.i18nAria)); });
}

function setLanguage(lang) {
  if (!LANGS.includes(lang)) return;
  currentLang = lang;
  writeStorage("catalog-lang", lang);
  applyStaticI18n();
  renderCategories();
  if (productsLoaded) {
    updateStats();
    renderCatalog(false);
  } else {
    resultsCount.textContent = t(loadFailed ? "results.error" : "results.loading");
  }
  renderCart();
  requestAnimationFrame(positionFilterIndicator);
}

const langMenu = document.getElementById("langMenu");

function setLangMenu(open) {
  langMenu.hidden = !open;
  langBtn.setAttribute("aria-expanded", String(open));
}

langBtn.addEventListener("click", () => {
  const open = langMenu.hidden;
  setLangMenu(open);
  if (open) langMenu.querySelector('[aria-current="true"]')?.focus();
});

langMenu.addEventListener("click", (e) => {
  const option = e.target.closest("button[data-lang]");
  if (!option) return;
  setLanguage(option.dataset.lang);
  setLangMenu(false);
  langBtn.focus();
});

document.addEventListener("click", (e) => {
  if (!e.target.closest(".lang-picker")) setLangMenu(false);
});

document.querySelector(".lang-picker").addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || langMenu.hidden) return;
  setLangMenu(false);
  langBtn.focus();
});

document.querySelector(".lang-picker").addEventListener("focusout", (e) => {
  if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setLangMenu(false);
});

// Featured products first, then newest first.
function sortProducts(list) {
  const time = (p) => p.createdAt?.toMillis?.() || 0;
  return [...list].sort(
    (a, b) => Number(b.featured === true) - Number(a.featured === true) || time(b) - time(a)
  );
}

async function loadProducts() {
  errorState.classList.add("hidden");
  emptyState.classList.add("hidden");
  loadFailed = false;
  resultsCount.textContent = t("results.loading");
  renderSkeletons(8);

  try {
    await appCheckReady;
    const snapshot = await getDocs(collection(db, "products"));
    // Offline with nothing saved yet: show the error screen, not an empty shop.
    if (snapshot.empty && snapshot.metadata.fromCache) throw new Error("offline, no saved products");
    if (snapshot.metadata.fromCache) showToast(t("state.offline"));
    allProducts = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
    allProducts = sortProducts(allProducts);
    productsLoaded = true;
    updateStats();
    renderCatalog(false);
    renderCart();
    syncModalWithHash();
  } catch (err) {
    console.error("Firestore load error:", err);
    catalogGrid.innerHTML = "";
    loadFailed = true;
    resultsCount.textContent = t("results.error");
    errorState.classList.remove("hidden");
  }
}

let searchDebounce = null;
searchInput.addEventListener("input", (e) => {
  searchQuery = e.target.value;
  searchClearBtn.classList.toggle("hidden", !searchQuery);
  clearTimeout(searchDebounce);
  searchDebounce = setTimeout(() => renderCatalog(true), 120);
});

searchClearBtn.addEventListener("click", () => {
  searchQuery = "";
  searchInput.value = "";
  searchClearBtn.classList.add("hidden");
  searchInput.focus();
  renderCatalog(true);
});

categoryFilters.addEventListener("click", (e) => {
  const btn = e.target.closest(".filter-btn");
  if (!btn) return;
  categoryFilters.querySelectorAll(".filter-btn").forEach((b) => {
    const active = b === btn;
    b.classList.toggle("active", active);
    b.setAttribute("aria-selected", String(active));
  });
  selectedCategory = btn.dataset.category;
  positionFilterIndicator();
  btn.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth", inline: "center", block: "nearest" });
  renderCatalog(true);
});

onlyAvailableBtn.addEventListener("click", () => {
  onlyAvailable = !onlyAvailable;
  onlyAvailableBtn.setAttribute("aria-pressed", String(onlyAvailable));
  renderCatalog(true);
});

function setOnly360(state) {
  only360 = state;
  only360Btn.setAttribute("aria-pressed", String(only360));
  renderCatalog(true);
}

only360Btn.addEventListener("click", () => setOnly360(!only360));
heroOnly360Btn.addEventListener("click", () => {
  setOnly360(true);
  document.getElementById("catalog").scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth" });
});

resetFiltersBtn.addEventListener("click", () => {
  selectedCategory = "all";
  searchQuery = "";
  onlyAvailable = false;
  only360 = false;
  onlyBulk = false;
  onlyFeatured = false;
  onlyFeaturedBtn?.setAttribute("aria-pressed", "false");
  onlyBulkBtn?.setAttribute("aria-pressed", "false");
  searchInput.value = "";
  searchClearBtn.classList.add("hidden");
  onlyAvailableBtn.setAttribute("aria-pressed", "false");
  only360Btn.setAttribute("aria-pressed", "false");
  categoryFilters.querySelectorAll(".filter-btn").forEach((b) => {
    const active = b.dataset.category === "all";
    b.classList.toggle("active", active);
    b.setAttribute("aria-selected", String(active));
  });
  positionFilterIndicator();
  renderCatalog(true);
});

onlyBulkBtn?.addEventListener("click", () => {
  onlyBulk = !onlyBulk;
  onlyBulkBtn.setAttribute("aria-pressed", String(onlyBulk));
  renderCatalog(true);
});

onlyFeaturedBtn?.addEventListener("click", () => {
  onlyFeatured = !onlyFeatured;
  onlyFeaturedBtn.setAttribute("aria-pressed", String(onlyFeatured));
  renderCatalog(true);
});

retryBtn.addEventListener("click", loadProducts);

function initMotion() {
  if (prefersReducedMotion || !window.gsap) return;
  const gsap = window.gsap;
  if (window.ScrollTrigger) gsap.registerPlugin(window.ScrollTrigger);

  gsap.from(".hero-anim", {
    y: 26, opacity: 0, duration: 0.75, stagger: 0.09, ease: "power3.out", clearProps: "transform,opacity"
  });
  gsap.from(".stat-card", {
    y: 20, opacity: 0, duration: 0.65, stagger: 0.08, delay: 0.25, ease: "power2.out", clearProps: "transform,opacity"
  });

  if (window.ScrollTrigger) {
    document.querySelectorAll("[data-parallax]").forEach((el) => {
      const speed = Number(el.dataset.parallax) || 0.15;
      gsap.to(el, {
        y: () => speed * -140,
        ease: "none",
        scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true }
      });
    });

    document.querySelectorAll(".reveal-section").forEach((el) => {
      gsap.from(el, {
        y: 22, opacity: 0, duration: 0.65, ease: "power2.out", clearProps: "transform,opacity",
        scrollTrigger: { trigger: el, start: "top 90%", once: true }
      });
    });
  }
}

applyStaticI18n();
renderCart();
window.addEventListener("load", () => {
  positionFilterIndicator();
  initMotion();
});
loadCategories();
loadProducts();