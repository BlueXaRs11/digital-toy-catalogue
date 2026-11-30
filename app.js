/**
 * Digital Toy Catalogue — Frontend Application
 * Replace APPS_SCRIPT_URL with your deployed Google Apps Script Web App URL.
 */
const CONFIG = {
  APPS_SCRIPT_URL: "https://script.google.com/macros/s/AKfycbwsgtB1S4xlMvz9lnGvJPBDpOu8ZiQCV92LSnOOKd-Y3PQfJJw9gfGVGjeZ7FmrNQA/exec",
  STORE_NAME: "EMBUN Collection Catalogue",
  FALLBACK_IMAGE: "https://placehold.co/600x600/f1f5f9/64748b?text=No+Image"
};

let allProducts = [];
let selectedCategory = "ALL";
let selectedStock = "ALL";
let searchQuery = "";

const el = {
  storeTitle: document.getElementById("store-title"),
  searchInput: document.getElementById("search-input"),
  clearSearch: document.getElementById("clear-search"),
  categoryPills: document.getElementById("category-pills"),
  stockFilter: document.getElementById("stock-filter"),
  resultCount: document.getElementById("result-count"),
  lastUpdated: document.getElementById("last-updated"),
  loadingGrid: document.getElementById("loading-grid"),
  productGrid: document.getElementById("product-grid"),
  errorState: document.getElementById("error-state"),
  errorMessage: document.getElementById("error-message"),
  emptyState: document.getElementById("empty-state"),
  refreshBtn: document.getElementById("refresh-btn"),
  retryBtn: document.getElementById("retry-btn"),
  resetFiltersBtn: document.getElementById("reset-filters-btn"),
  modal: document.getElementById("product-modal"),
  closeModal: document.getElementById("close-modal"),
  modalImg: document.getElementById("modal-img"),
  modalCategory: document.getElementById("modal-category"),
  modalStock: document.getElementById("modal-stock"),
  modalName: document.getElementById("modal-name"),
  modalCode: document.getElementById("modal-code"),
  modalPrice: document.getElementById("modal-price"),
  modalDesc: document.getElementById("modal-desc")
};

function formatRM(value) {
  const num = Number(value) || 0;
  return `RM ${num.toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function getStockBadgeClass(status) {
  const normalized = String(status).toLowerCase();
  if (normalized.includes("out")) return "stock-out";
  if (normalized.includes("low")) return "stock-low";
  return "stock-in";
}

function showView(view) {
  el.loadingGrid.classList.toggle("hidden", view !== "loading");
  el.productGrid.classList.toggle("hidden", view !== "grid");
  el.errorState.classList.toggle("hidden", view !== "error");
  el.emptyState.classList.toggle("hidden", view !== "empty");
}

async function fetchProducts() {
  showView("loading");
  el.resultCount.textContent = "Loading catalogue...";

  try {
    // Cache-bust query parameter ensures staff updates appear immediately
    const url = `${CONFIG.APPS_SCRIPT_URL}?t=${Date.now()}`;
    const response = await fetch(url, { method: "GET", redirect: "follow" });

    if (!response.ok) {
      throw new Error(`Server returned status ${response.status}`);
    }

    const payload = await response.json();
    if (payload.status !== "success" || !Array.isArray(payload.products)) {
      throw new Error("Invalid data format from Google Sheets API.");
    }

    allProducts = payload.products;
    buildCategoryPills(allProducts);
    renderProducts();

    const now = new Date();
    el.lastUpdated.textContent = `Updated ${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
  } catch (err) {
    console.error("Catalogue fetch error:", err);
    el.errorMessage.textContent = "Could not retrieve latest prices. Please tap Try Again.";
    el.resultCount.textContent = "Offline";
    showView("error");
  }
}

function buildCategoryPills(products) {
  const categories = ["ALL", ...new Set(products.map(p => p.category).filter(Boolean))];
  el.categoryPills.innerHTML = "";

  categories.forEach(cat => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `pill ${cat === selectedCategory ? "active" : ""}`;
    btn.dataset.category = cat;
    btn.textContent = cat === "ALL" ? "All Toys" : cat;
    btn.addEventListener("click", () => {
      selectedCategory = cat;
      document.querySelectorAll(".pill").forEach(p => p.classList.remove("active"));
      btn.classList.add("active");
      renderProducts();
    });
    el.categoryPills.appendChild(btn);
  });
}

function renderProducts() {
  const q = searchQuery.trim().toLowerCase();

  const filtered = allProducts.filter(item => {
    const matchCategory = selectedCategory === "ALL" || item.category === selectedCategory;
    const matchStock = selectedStock === "ALL" || item.availability.toLowerCase() === selectedStock.toLowerCase();
    const matchQuery =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.id.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q);

    return matchCategory && matchStock && matchQuery;
  });

  el.resultCount.textContent = `Showing ${filtered.length} of ${allProducts.length} toys`;

  if (filtered.length === 0) {
    showView("empty");
    return;
  }

  el.productGrid.innerHTML = "";

  filtered.forEach(item => {
    const card = document.createElement("article");
    card.className = "card";
    card.tabIndex = 0;

    const badgeClass = getStockBadgeClass(item.availability);
    const imgSrc = item.imageUrl || CONFIG.FALLBACK_IMAGE;

    card.innerHTML = `
      <div class="card-media">
        <span class="stock-badge ${badgeClass}">${escapeHtml(item.availability)}</span>
        <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(item.name)}" loading="lazy" />
      </div>
      <div class="card-body">
        <span class="card-category">${escapeHtml(item.category)}</span>
        <h2 class="card-title">${escapeHtml(item.name)}</h2>
        <p class="card-price">${formatRM(item.price)}</p>
      </div>
    `;

    const img = card.querySelector("img");
    img.addEventListener("error", () => {
      img.src = CONFIG.FALLBACK_IMAGE;
    });

    card.addEventListener("click", () => openModal(item));
    card.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openModal(item);
      }
    });

    el.productGrid.appendChild(card);
  });

  showView("grid");
}

function openModal(item) {
  el.modalImg.src = item.imageUrl || CONFIG.FALLBACK_IMAGE;
  el.modalImg.alt = item.name;
  el.modalImg.onerror = () => { el.modalImg.src = CONFIG.FALLBACK_IMAGE; };

  el.modalCategory.textContent = item.category;
  el.modalStock.textContent = item.availability;
  el.modalStock.className = `stock-badge ${getStockBadgeClass(item.availability)}`;
  el.modalName.textContent = item.name;
  el.modalCode.textContent = `Product Code: ${item.id}`;
  el.modalPrice.textContent = formatRM(item.price);
  el.modalDesc.textContent = item.description || "Ask our store staff for more details about this toy.";

  el.modal.showModal();
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Event Listeners
el.storeTitle.textContent = CONFIG.STORE_NAME;

el.searchInput.addEventListener("input", e => {
  searchQuery = e.target.value;
  el.clearSearch.classList.toggle("hidden", searchQuery.length === 0);
  renderProducts();
});

el.clearSearch.addEventListener("click", () => {
  searchQuery = "";
  el.searchInput.value = "";
  el.clearSearch.classList.add("hidden");
  renderProducts();
});

el.stockFilter.addEventListener("change", e => {
  selectedStock = e.target.value;
  renderProducts();
});

el.refreshBtn.addEventListener("click", fetchProducts);
el.retryBtn.addEventListener("click", fetchProducts);

el.resetFiltersBtn.addEventListener("click", () => {
  searchQuery = "";
  selectedCategory = "ALL";
  selectedStock = "ALL";
  el.searchInput.value = "";
  el.stockFilter.value = "ALL";
  el.clearSearch.classList.add("hidden");
  buildCategoryPills(allProducts);
  renderProducts();
});

el.closeModal.addEventListener("click", () => el.modal.close());
el.modal.addEventListener("click", e => {
  if (e.target === el.modal) el.modal.close();
});

// Initialize
fetchProducts();