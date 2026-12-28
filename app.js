const defaultProducts = [
  { id: 1, name: "Fresh Milk", category: "Dairy", price: 3.49, emoji: "🥛" },
  { id: 2, name: "Eggs, 12 Pack", category: "Dairy", price: 4.99, emoji: "🥚" },
  { id: 3, name: "Cheddar Cheese", category: "Dairy", price: 5.29, emoji: "🧀" },
  { id: 4, name: "Plain Yogurt", category: "Dairy", price: 2.89, emoji: "🥣" },
  { id: 5, name: "Fresh Apples", category: "Produce", price: 1.99, emoji: "🍎" },
  { id: 6, name: "Bananas", category: "Produce", price: 1.49, emoji: "🍌" },
  { id: 7, name: "Avocado", category: "Produce", price: 2.25, emoji: "🥑" },
  { id: 8, name: "Tomatoes", category: "Produce", price: 2.79, emoji: "🍅" },
  { id: 9, name: "Whole Wheat Bread", category: "Bakery", price: 3.59, emoji: "🍞" },
  { id: 10, name: "Croissant", category: "Bakery", price: 2.49, emoji: "🥐" },
  { id: 11, name: "Bagels", category: "Bakery", price: 4.29, emoji: "🥯" },
  { id: 12, name: "Chicken Breast", category: "Meat", price: 8.99, emoji: "🍗" },
  { id: 13, name: "Beef Steak", category: "Meat", price: 12.49, emoji: "🥩" },
  { id: 14, name: "Orange Juice", category: "Drinks", price: 4.19, emoji: "🧃" },
  { id: 15, name: "Sparkling Water", category: "Drinks", price: 1.79, emoji: "🥤" },
  { id: 16, name: "Coffee Beans", category: "Drinks", price: 9.49, emoji: "🫘" },
];

let products = loadProducts();

const defaultSettings = {
  storeName: "Corner Store",
  currency: "$",
  taxRate: 8,
};

let settings = loadSettings();
let cart = new Map();
let activeCategory = "All";
let orderNumber = 1001;
let editingProductId = null;

const elements = {
  storeName: document.querySelector("#storeName"),
  storeDate: document.querySelector("#storeDate"),
  categoryList: document.querySelector("#categoryList"),
  productGrid: document.querySelector("#productGrid"),
  searchInput: document.querySelector("#searchInput"),
  cartItems: document.querySelector("#cartItems"),
  subtotal: document.querySelector("#subtotal"),
  discountInput: document.querySelector("#discountInput"),
  taxRateLabel: document.querySelector("#taxRateLabel"),
  taxAmount: document.querySelector("#taxAmount"),
  totalAmount: document.querySelector("#totalAmount"),
  checkoutAmount: document.querySelector("#checkoutAmount"),
  checkoutButton: document.querySelector("#checkoutButton"),
  clearCartButton: document.querySelector("#clearCartButton"),
  orderNumber: document.querySelector("#orderNumber"),
  settingsModal: document.querySelector("#settingsModal"),
  productsModal: document.querySelector("#productsModal"),
  receiptModal: document.querySelector("#receiptModal"),
  settingsForm: document.querySelector("#settingsForm"),
  productForm: document.querySelector("#productForm"),
  productFormTitle: document.querySelector("#productFormTitle"),
  productFormMessage: document.querySelector("#productFormMessage"),
  saveProductButton: document.querySelector("#saveProductButton"),
  cancelEditButton: document.querySelector("#cancelEditButton"),
  managedProducts: document.querySelector("#managedProducts"),
  productCount: document.querySelector("#productCount"),
  receiptContent: document.querySelector("#receiptContent"),
};

function loadProducts() {
  try {
    const storedProducts = JSON.parse(localStorage.getItem("posProducts"));
    if (!Array.isArray(storedProducts)) return [...defaultProducts];

    return storedProducts.filter(
      (product) =>
        product &&
        Number.isInteger(product.id) &&
        typeof product.name === "string" &&
        typeof product.category === "string" &&
        Number.isFinite(product.price) &&
        product.price >= 0 &&
        typeof product.emoji === "string",
    );
  } catch {
    return [...defaultProducts];
  }
}

function saveProducts(nextProducts) {
  try {
    localStorage.setItem("posProducts", JSON.stringify(nextProducts));
    products = nextProducts;
    return true;
  } catch {
    elements.productFormMessage.textContent =
      "Could not save products in this browser. Check available storage and try again.";
    return false;
  }
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    return entities[character];
  });
}

function loadSettings() {
  try {
    return { ...defaultSettings, ...JSON.parse(localStorage.getItem("posSettings")) };
  } catch {
    return { ...defaultSettings };
  }
}

function formatMoney(value) {
  return `${settings.currency}${value.toFixed(2)}`;
}

function renderDate() {
  elements.storeDate.textContent = new Intl.DateTimeFormat("en", {
    weekday: "long",
    month: "short",
    day: "numeric",
  }).format(new Date());
}

function renderSettings() {
  elements.storeName.textContent = settings.storeName;
  elements.taxRateLabel.textContent = `(${settings.taxRate}%)`;
  elements.settingsForm.elements.storeName.value = settings.storeName;
  elements.settingsForm.elements.currency.value = settings.currency;
  elements.settingsForm.elements.taxRate.value = settings.taxRate;
  elements.orderNumber.textContent = `Order #${orderNumber}`;
}

function renderCategories() {
  const categories = ["All", ...new Set(products.map((product) => product.category))];
  if (!categories.includes(activeCategory)) activeCategory = "All";
  elements.categoryList.innerHTML = categories
    .map(
      (category) =>
        `<button class="category-button ${category === activeCategory ? "active" : ""}" type="button" data-category="${escapeHTML(category)}">
          ${escapeHTML(category)}
        </button>`,
    )
    .join("");
}

function renderProducts() {
  const search = elements.searchInput.value.trim().toLowerCase();
  const visibleProducts = products.filter((product) => {
    const matchesCategory = activeCategory === "All" || product.category === activeCategory;
    const matchesSearch = product.name.toLowerCase().includes(search);
    return matchesCategory && matchesSearch;
  });

  elements.productGrid.innerHTML = visibleProducts
    .map(
      (product) => `
        <article class="product-card">
          <button class="product-card-inner" type="button" data-product-id="${product.id}" aria-label="Add ${escapeHTML(product.name)}">
            <span class="product-icon">${escapeHTML(product.emoji)}</span>
            <span class="product-name">${escapeHTML(product.name)}</span>
            <span class="product-price">${formatMoney(product.price)}</span>
          </button>
        </article>
      `,
    )
    .join("");

  if (!visibleProducts.length) {
    elements.productGrid.innerHTML = '<p style="color: var(--muted)">No products found.</p>';
  }
}

function renderManagedProducts() {
  elements.productCount.textContent = `${products.length} ${products.length === 1 ? "product" : "products"}`;
  if (!products.length) {
    elements.managedProducts.innerHTML = '<p class="manager-empty">No products yet. Add your first product.</p>';
    return;
  }

  elements.managedProducts.innerHTML = products
    .map(
      (product) => `
        <article class="managed-product">
          <span class="managed-product-icon">${escapeHTML(product.emoji)}</span>
          <div class="managed-product-info">
            <strong>${escapeHTML(product.name)}</strong>
            <span>${escapeHTML(product.category)} · ${formatMoney(product.price)}</span>
          </div>
          <button class="manager-action" type="button" data-edit-product="${product.id}">Edit</button>
          <button class="manager-action delete-action" type="button" data-delete-product="${product.id}" aria-label="Delete ${escapeHTML(product.name)}">×</button>
        </article>
      `,
    )
    .join("");
}

function resetProductForm() {
  editingProductId = null;
  elements.productForm.reset();
  elements.productForm.elements.emoji.value = "🛍️";
  elements.productFormTitle.textContent = "Add a product";
  elements.saveProductButton.textContent = "Add product";
  elements.cancelEditButton.hidden = true;
  elements.productFormMessage.textContent = "";
}

function editProduct(productId) {
  const product = products.find((item) => item.id === productId);
  if (!product) return;

  editingProductId = product.id;
  elements.productForm.elements.name.value = product.name;
  elements.productForm.elements.category.value = product.category;
  elements.productForm.elements.price.value = product.price;
  elements.productForm.elements.emoji.value = product.emoji;
  elements.productFormTitle.textContent = "Edit product";
  elements.saveProductButton.textContent = "Save changes";
  elements.cancelEditButton.hidden = false;
  elements.productFormMessage.textContent = "";
  elements.productForm.elements.name.focus();
}

function renderCart() {
  if (!cart.size) {
    elements.cartItems.innerHTML = `
      <div class="empty-cart">
        <div>
          <div class="empty-cart-icon">🛒</div>
          <span>Your cart is empty</span>
        </div>
      </div>
    `;
  } else {
    elements.cartItems.innerHTML = [...cart.values()]
      .map(
        (item) => `
          <article class="cart-item">
            <div class="cart-item-icon">${escapeHTML(item.product.emoji)}</div>
            <div>
              <span class="cart-item-name">${escapeHTML(item.product.name)}</span>
              <div class="quantity-control">
                <button type="button" data-action="decrease" data-product-id="${item.product.id}" aria-label="Decrease quantity">−</button>
                <span>${item.quantity}</span>
                <button type="button" data-action="increase" data-product-id="${item.product.id}" aria-label="Increase quantity">+</button>
              </div>
            </div>
            <strong class="cart-item-price">${formatMoney(item.product.price * item.quantity)}</strong>
          </article>
        `,
      )
      .join("");
  }

  updateTotals();
}

function updateTotals() {
  const subtotal = [...cart.values()].reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0,
  );
  const discount = Math.min(100, Math.max(0, Number(elements.discountInput.value) || 0));
  const discountedSubtotal = subtotal * (1 - discount / 100);
  const tax = discountedSubtotal * (Number(settings.taxRate) / 100);
  const total = discountedSubtotal + tax;

  elements.subtotal.textContent = formatMoney(subtotal);
  elements.taxAmount.textContent = formatMoney(tax);
  elements.totalAmount.textContent = formatMoney(total);
  elements.checkoutAmount.textContent = formatMoney(total);
  elements.checkoutButton.disabled = cart.size === 0;
}

function addToCart(productId) {
  const product = products.find((item) => item.id === productId);
  if (!product) return;

  const existing = cart.get(productId);
  cart.set(productId, {
    product,
    quantity: existing ? existing.quantity + 1 : 1,
  });
  renderCart();
}

function changeQuantity(productId, delta) {
  const item = cart.get(productId);
  if (!item) return;

  const nextQuantity = item.quantity + delta;
  if (nextQuantity <= 0) {
    cart.delete(productId);
  } else {
    item.quantity = nextQuantity;
  }
  renderCart();
}

function openModal(modal) {
  modal.hidden = false;
}

function closeModal(modal) {
  modal.hidden = true;
}

function checkout() {
  if (!cart.size) return;

  const subtotal = [...cart.values()].reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0,
  );
  const discount = Math.min(100, Math.max(0, Number(elements.discountInput.value) || 0));
  const discountedSubtotal = subtotal * (1 - discount / 100);
  const tax = discountedSubtotal * (Number(settings.taxRate) / 100);
  const total = discountedSubtotal + tax;

  elements.receiptContent.innerHTML = `
    <div class="receipt-lines">
      ${[...cart.values()]
        .map(
          (item) =>
            `<div class="receipt-line"><span>${item.quantity} × ${escapeHTML(item.product.name)}</span><strong>${formatMoney(item.product.price * item.quantity)}</strong></div>`,
        )
        .join("")}
    </div>
    ${discount > 0 ? `<div class="receipt-line"><span>Discount (${discount}%)</span><strong>-${formatMoney(subtotal - discountedSubtotal)}</strong></div>` : ""}
    <div class="receipt-line"><span>Subtotal</span><strong>${formatMoney(subtotal)}</strong></div>
    <div class="receipt-line"><span>Tax</span><strong>${formatMoney(tax)}</strong></div>
    <div class="receipt-total"><span>Total paid</span><span>${formatMoney(total)}</span></div>
  `;
  openModal(elements.receiptModal);
}

elements.categoryList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-category]");
  if (!button) return;
  activeCategory = button.dataset.category;
  renderCategories();
  renderProducts();
});

elements.productGrid.addEventListener("click", (event) => {
  const button = event.target.closest("[data-product-id]");
  if (button) addToCart(Number(button.dataset.productId));
});

elements.cartItems.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const delta = button.dataset.action === "increase" ? 1 : -1;
  changeQuantity(Number(button.dataset.productId), delta);
});

elements.searchInput.addEventListener("input", renderProducts);
elements.discountInput.addEventListener("input", updateTotals);

elements.clearCartButton.addEventListener("click", () => {
  cart.clear();
  elements.discountInput.value = 0;
  renderCart();
});

elements.checkoutButton.addEventListener("click", checkout);

document.querySelector("#manageProductsButton").addEventListener("click", () => {
  resetProductForm();
  renderManagedProducts();
  openModal(elements.productsModal);
});

elements.productForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const formData = new FormData(elements.productForm);
  const name = String(formData.get("name")).trim();
  const category = String(formData.get("category")).trim();
  const emoji = String(formData.get("emoji")).trim();
  const price = Number(formData.get("price"));

  if (!name || !category || !emoji || !Number.isFinite(price) || price < 0) {
    elements.productFormMessage.textContent = "Enter a name, category, icon, and valid non-negative price.";
    return;
  }

  const product = {
    id: editingProductId ?? Math.max(0, ...products.map((item) => item.id)) + 1,
    name,
    category,
    price: Math.round(price * 100) / 100,
    emoji,
  };
  const nextProducts = editingProductId === null
    ? [...products, product]
    : products.map((item) => item.id === editingProductId ? product : item);

  if (!saveProducts(nextProducts)) return;
  const cartItem = cart.get(product.id);
  if (cartItem) cartItem.product = product;
  renderCategories();
  renderProducts();
  renderCart();
  renderManagedProducts();
  resetProductForm();
});

elements.cancelEditButton.addEventListener("click", resetProductForm);

elements.managedProducts.addEventListener("click", (event) => {
  const editButton = event.target.closest("[data-edit-product]");
  if (editButton) {
    editProduct(Number(editButton.dataset.editProduct));
    return;
  }

  const deleteButton = event.target.closest("[data-delete-product]");
  if (!deleteButton) return;

  const productId = Number(deleteButton.dataset.deleteProduct);
  const product = products.find((item) => item.id === productId);
  if (!product || !window.confirm(`Delete "${product.name}"?`)) return;

  const nextProducts = products.filter((item) => item.id !== productId);
  if (!saveProducts(nextProducts)) return;
  cart.delete(productId);
  renderCategories();
  renderProducts();
  renderCart();
  renderManagedProducts();
  if (editingProductId === productId) resetProductForm();
});

document.querySelector("#settingsButton").addEventListener("click", () => openModal(elements.settingsModal));

document.querySelectorAll("[data-close-modal]").forEach((button) => {
  button.addEventListener("click", () => closeModal(button.closest(".modal-backdrop")));
});

document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) closeModal(backdrop);
  });
});

elements.settingsForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const formData = new FormData(elements.settingsForm);
  settings = {
    storeName: String(formData.get("storeName")).trim(),
    currency: String(formData.get("currency")).trim(),
    taxRate: Math.min(100, Math.max(0, Number(formData.get("taxRate")) || 0)),
  };
  localStorage.setItem("posSettings", JSON.stringify(settings));
  renderSettings();
  renderProducts();
  renderCart();
  closeModal(elements.settingsModal);
});

document.querySelector("#newOrderButton").addEventListener("click", () => {
  cart.clear();
  elements.discountInput.value = 0;
  orderNumber += 1;
  renderSettings();
  renderCart();
  closeModal(elements.receiptModal);
});

renderDate();
renderSettings();
renderCategories();
renderProducts();
renderManagedProducts();
renderCart();
