import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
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
const db = getFirestore(app);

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

function toKurdishDigits(num) {
  const map = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];
  return String(num).replace(/\d/g, (d) => map[Number(d)]);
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
    el.textContent = toKurdishDigits(target);
    return;
  }
  const duration = 850;
  const start = performance.now();
  function tick(now) {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = toKurdishDigits(Math.round(target * eased));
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
  headerCountChip.textContent = `${toKurdishDigits(total)} کاڵا`;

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
  const hasInteractive = has360OrModel(item);
  const imgSrc = optimizeImageKitUrl(item.imageUrl, 600, 75) || FALLBACK_IMAGE;

  const card = document.createElement("button");
  card.type = "button";
  card.className = prefersReducedMotion ? "product-card card-visible" : "product-card card-enter";
  card.setAttribute("aria-label", `${item.name || "کاڵا"} — ${isAvailable ? "بەردەستە" : "تەواو بووە"}`);

  card.innerHTML = `
    <div class="product-image-wrap">
      ${
        hasInteractive
          ? `<span class="badge-360" aria-label="پیشاندانی ٣٦٠ پلە">
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M21 12a9 9 0 1 1-9-9" />
                <path d="M21 3v6h-6" />
              </svg>
              360°
            </span>`
          : ""
      }
      <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(item.name || "کاڵا")}" loading="lazy" decoding="async" />
    </div>
    <div class="product-body">
      <span class="product-category">${escapeHtml(item.category || "گشتی")}</span>
      <h2 class="product-name">${escapeHtml(item.name || "بێ ناو")}</h2>
      <p class="product-details">${escapeHtml(item.details || "")}</p>
      <div class="card-footer-row">
        <span class="status-badge ${isAvailable ? "status-available" : "status-unavailable"}">
          ${isAvailable ? '<span class="pulse-dot" aria-hidden="true"></span>بەردەستە' : "تەواو بووە"}
        </span>
        <span class="card-open-hint">بینین ←</span>
      </div>
    </div>
  `;

  const img = card.querySelector("img");
  img.addEventListener("error", () => {
    if (img.src !== FALLBACK_IMAGE) img.src = FALLBACK_IMAGE;
  });

  card.addEventListener("click", () => openProductModal(item, card));
  attachCardTilt(card);
  return card;
}

function getFilteredProducts() {
  const normalizedSearch = searchQuery.trim().toLowerCase();
  return allProducts.filter((item) => {
    const matchesCategory = selectedCategory === "all" || item.category === selectedCategory;
    const matchesAvail = !onlyAvailable || item.status === "available";
    const matches360 = !only360 || has360OrModel(item);
    const nameText = String(item.name || "").toLowerCase();
    const detailsText = String(item.details || "").toLowerCase();
    const categoryText = String(item.category || "").toLowerCase();
    const matchesSearch =
      !normalizedSearch ||
      nameText.includes(normalizedSearch) ||
      detailsText.includes(normalizedSearch) ||
      categoryText.includes(normalizedSearch);
    return matchesCategory && matchesAvail && matches360 && matchesSearch;
  });
}

function renderCatalog(animate = true) {
  errorState.classList.add("hidden");
  const doRender = () => {
    const filtered = getFilteredProducts();
    catalogGrid.innerHTML = "";
    if (filtered.length === 0) {
      emptyState.classList.remove("hidden");
      resultsCount.textContent = "٠ کاڵا دۆزرایەوە";
    } else {
      emptyState.classList.add("hidden");
      resultsCount.textContent = `پیشاندانی ${toKurdishDigits(filtered.length)} کاڵا`;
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
        <div class="viewer360-viewport" tabindex="0" role="application" aria-label="پیشاندەری ٣٦٠ پلە — بۆ سوڕاندن ڕابکێشە یان کلیلی تیر بەکاربهێنە">
          <div class="viewer360-progress" aria-hidden="true">
            <div class="viewer360-progress-bar"></div>
          </div>
          <canvas class="viewer360-canvas"></canvas>
          <span class="viewer360-badge" aria-hidden="true">360°</span>
          <span class="viewer360-progress-label" aria-live="polite">٠%</span>
          <div class="viewer360-hint">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M5 12h14M9 8l-4 4 4 4M15 8l4 4-4 4" />
            </svg>
            <span>بۆ سوڕاندن ڕابکێشە</span>
          </div>
        </div>
        <div class="viewer360-controls">
          <button type="button" class="v360-btn v360-play-btn" aria-label="ڕاگرتن یان سوڕانەوە">
            <span class="play-label">${this.isAutoRotating ? "ڕاگرتن" : "سوڕانەوە"}</span>
          </button>
          <input type="range" class="v360-slider" min="0" max="${Math.max(0, this.urls.length - 1)}" value="0" aria-label="گۆشەی ٣٦٠ پلە" />
          <span class="v360-counter">١ / ${toKurdishDigits(this.urls.length)}</span>
          <div class="v360-zoom-group">
            <button type="button" class="v360-btn v360-zoom-out" aria-label="بچووککردنەوە">−</button>
            <button type="button" class="v360-btn v360-zoom-reset" aria-label="گەڕاندنەوەی زووم">١×</button>
            <button type="button" class="v360-btn v360-zoom-in" aria-label="گەورەکردنەوە">+</button>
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
      this.progressLabel.textContent = `${toKurdishDigits(pct)}%`;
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
      this.counter.textContent = `${toKurdishDigits(idx + 1)} / ${toKurdishDigits(n)}`;
    }
  }

  setZoom(nextZoom) {
    this.zoom = Math.max(1, Math.min(2.5, nextZoom));
    this.canvas.style.transform = `scale(${this.zoom.toFixed(3)})`;
    this.zoomResetBtn.textContent = `${toKurdishDigits(this.zoom.toFixed(1).replace(/\.0$/, ""))}×`;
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
    this.playLabel.textContent = active ? "ڕاگرتن" : "سوڕانەوە";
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
      <img src="${escapeHtml(src)}" alt="${escapeHtml(item.name || "کاڵا")}" />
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
        <button type="button" class="gallery-nav prev" aria-label="وێنەی پێشوو">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 18l6-6-6-6"/></svg>
        </button>
        <img class="gallery-active-img" src="${escapeHtml(optimized[0] || FALLBACK_IMAGE)}" alt="${escapeHtml(item.name || "کاڵا")}" />
        <button type="button" class="gallery-nav next" aria-label="وێنەی دواتر">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M15 18l-6-6 6-6"/></svg>
        </button>
      </div>
      <div class="gallery-thumbs">
        ${urls
          .map(
            (u, i) => `
          <button type="button" class="gallery-thumb ${i === 0 ? "active" : ""}" data-index="${i}" aria-label="وێنەی ${toKurdishDigits(i + 1)}">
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
    if (Math.abs(dx) > 45) show(dx > 0 ? idx + 1 : idx - 1);
  });
}

async function renderModel3D(item, modelUrl) {
  mediaStage.innerHTML = `<div class="model-viewer-wrap"><p style="color:var(--text-muted);font-weight:700;">خەریکی بارکردنی مۆدێلی ٣D...</p></div>`;
  try {
    await loadModelViewerScript();
    mediaStage.innerHTML = `
      <div class="model-viewer-wrap">
        <model-viewer
          src="${escapeHtml(modelUrl)}"
          alt="${escapeHtml(item.name || "کاڵا")}"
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
  lastFocusedElement = triggerEl || document.activeElement;
  destroyActiveMedia();

  const isAvailable = item.status === "available";
  const frames360 = resolveFrames360(item);
  const galleryUrls = resolveGallery(item);
  const modelUrl = safeUrl(item.modelUrl);

  modalCategoryHeader.textContent = item.category || "گشتی";
  modalCategory.textContent = item.category || "گشتی";
  modalTitle.textContent = item.name || "بێ ناو";
  modalDetails.textContent = item.details || "هیچ وردەکارییەکی تر تۆمار نەکراوە.";
  modalStatusWrap.innerHTML = `
    <span class="status-badge ${isAvailable ? "status-available" : "status-unavailable"}">
      ${isAvailable ? '<span class="pulse-dot" aria-hidden="true"></span>بەردەستە' : "تەواو بووە"}
    </span>
  `;

  const modes = [];
  if (frames360.length >= 2) modes.push({ id: "360", label: "٣٦٠°" });
  if (modelUrl) modes.push({ id: "3d", label: "٣D" });
  if (galleryUrls.length > 1) {
    modes.push({ id: "gallery", label: `وێنەکان (${toKurdishDigits(galleryUrls.length)})` });
  } else if (modes.length > 0 && galleryUrls.length === 1) {
    modes.push({ id: "photo", label: "وێنە" });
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
    productModal.classList.add("is-open");
    const defaultMode = modes.length > 0 ? modes[0].id : (galleryUrls.length > 1 ? "gallery" : "photo");
    activateMode(defaultMode);
    modalCloseBtn.focus();
  });
}

function closeProductModal() {
  if (!productModal.classList.contains("is-open")) return;
  productModal.classList.remove("is-open");
  productModal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
  modalSheet.style.transform = "";

  setTimeout(() => {
    destroyActiveMedia();
    productModal.classList.add("hidden");
    if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
      lastFocusedElement.focus();
    }
  }, 300);
}

modalCloseBtn.addEventListener("click", closeProductModal);
modalBackdrop.addEventListener("click", closeProductModal);

document.addEventListener("keydown", (e) => {
  if (!productModal.classList.contains("is-open")) return;
  if (e.key === "Escape") { closeProductModal(); return; }
  if (e.key === "Tab") {
    const focusables = productModal.querySelectorAll(
      'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"]), a[href]'
    );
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

async function loadCategories() {
  let list = ["قاپ", "کەوچک و چەتاڵ", "پەرداخ", "زبڵی خۆڵ", "سەفەری و بۆنە"];
  try {
    const saved = (await getDoc(doc(db, "settings", "categories"))).data()?.list;
    if (Array.isArray(saved) && saved.length) list = saved;
  } catch (err) {
    console.error("Categories load error:", err);
  }
  if (!list.includes(selectedCategory)) selectedCategory = "all";

  categoryFilters.querySelectorAll(".filter-btn").forEach((b) => b.remove());
  ["all", ...list].forEach((name) => {
    const btn = document.createElement("button");
    const active = name === selectedCategory;
    btn.type = "button";
    btn.className = active ? "filter-btn active" : "filter-btn";
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", String(active));
    btn.dataset.category = name;
    btn.textContent = name === "all" ? "هەمووی" : name;
    categoryFilters.appendChild(btn);
  });
  positionFilterIndicator();

  const items = list.map((n) => `<span>${escapeHtml(n)}</span><i class="ticker-sep">✦</i>`).join("");
  document.querySelectorAll(".ticker-group").forEach((g) => { g.innerHTML = items.repeat(2); });

  const count = toKurdishDigits(list.length);
  const stat = document.getElementById("statCategories");
  if (stat) stat.textContent = count;
  const tile = document.querySelector(".tile-float-a strong");
  if (tile) tile.textContent = `${count} بەش`;
}

async function loadProducts() {
  errorState.classList.add("hidden");
  emptyState.classList.add("hidden");
  resultsCount.textContent = "خەریکی بارکردنی کاڵاکانە...";
  renderSkeletons(8);

  try {
    const snapshot = await getDocs(collection(db, "products"));
    allProducts = snapshot.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
    allProducts.sort((a, b) => {
      const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
      const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
      return timeB - timeA;
    });
    updateStats();
    renderCatalog(false);
  } catch (err) {
    console.error("Firestore load error:", err);
    catalogGrid.innerHTML = "";
    resultsCount.textContent = "هەڵە لە بارکردنی کاڵاکان";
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

positionFilterIndicator();
window.addEventListener("load", () => {
  positionFilterIndicator();
  initMotion();
});
loadCategories();
loadProducts();