import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  collection,
  getDocs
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

const catalogGrid = document.getElementById("catalogGrid");
const searchInput = document.getElementById("searchInput");
const categoryFilters = document.getElementById("categoryFilters");
const resultsCount = document.getElementById("resultsCount");
const emptyState = document.getElementById("emptyState");
const resetFiltersBtn = document.getElementById("resetFiltersBtn");

let allProducts = [];
let selectedCategory = "all";
let searchQuery = "";

// پاراستنی دەق پێش خستنە ناو HTML
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );
}

// دروستکردنی کارتی هەر کاڵایەک (بەبێ نرخ)
function createProductCard(item) {
  const isAvailable = item.status === "available";
  const card = document.createElement("article");
  card.className = "product-card";

  card.innerHTML = `
    <div class="product-image-wrap">
      <img
        src="${escapeHtml(item.imageUrl || "")}"
        alt="${escapeHtml(item.name || "کاڵا")}"
        loading="lazy"
      />
    </div>
    <div class="product-body">
      <span class="product-category">${escapeHtml(item.category || "گشتی")}</span>
      <h2 class="product-name">${escapeHtml(item.name || "بێ ناو")}</h2>
      <p class="product-details">${escapeHtml(item.details || "")}</p>
      <span class="status-badge ${isAvailable ? "status-available" : "status-unavailable"}">
        ${isAvailable ? "بەردەستە" : "تەواو بووە"}
      </span>
    </div>
  `;

  return card;
}

// فلتەرکردن و پیشاندانی کاڵاکان
function renderCatalog() {
  const normalizedSearch = searchQuery.trim().toLowerCase();

  const filtered = allProducts.filter((item) => {
    const matchesCategory =
      selectedCategory === "all" || item.category === selectedCategory;

    const nameText = (item.name || "").toLowerCase();
    const detailsText = (item.details || "").toLowerCase();
    const categoryText = (item.category || "").toLowerCase();

    const matchesSearch =
      !normalizedSearch ||
      nameText.includes(normalizedSearch) ||
      detailsText.includes(normalizedSearch) ||
      categoryText.includes(normalizedSearch);

    return matchesCategory && matchesSearch;
  });

  catalogGrid.innerHTML = "";

  if (filtered.length === 0) {
    emptyState.classList.remove("hidden");
    resultsCount.textContent = "٠ کاڵا دۆزرایەوە";
    return;
  }

  emptyState.classList.add("hidden");
  resultsCount.textContent = `پیشاندانی ${filtered.length} کاڵا`;

  filtered.forEach((item) => {
    catalogGrid.appendChild(createProductCard(item));
  });
}

// خوێندنەوەی کاڵاکان لە Firestore و ڕیزکردنیان بەپێی createdAt ئەگەر هەبێت
async function loadProducts() {
  resultsCount.textContent = "خەریکی بارکردنی کاڵاکانە...";
  try {
    const snapshot = await getDocs(collection(db, "products"));

    allProducts = snapshot.docs.map((docSnap) => ({
      id: docSnap.id,
      ...docSnap.data()
    }));

    allProducts.sort((a, b) => {
      const timeA = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
      const timeB = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
      return timeB - timeA;
    });

    renderCatalog();
  } catch (err) {
    console.error("Firestore load error:", err);
    resultsCount.textContent = "کێشەیەک لە بارکردنی کاڵاکاندا ڕوویدا.";
  }
}

// رووداوەکانی گەڕان و پۆلێن
searchInput.addEventListener("input", (e) => {
  searchQuery = e.target.value;
  renderCatalog();
});

categoryFilters.addEventListener("click", (e) => {
  const btn = e.target.closest(".filter-btn");
  if (!btn) return;

  categoryFilters
    .querySelectorAll(".filter-btn")
    .forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");

  selectedCategory = btn.dataset.category;
  renderCatalog();
});

resetFiltersBtn.addEventListener("click", () => {
  selectedCategory = "all";
  searchQuery = "";
  searchInput.value = "";

  categoryFilters
    .querySelectorAll(".filter-btn")
    .forEach((b) => b.classList.toggle("active", b.dataset.category === "all"));

  renderCatalog();
});

loadProducts();