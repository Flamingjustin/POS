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
let orderNumber = loadNextOrderNumber();
let orderCompleted = false;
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
  checkoutMessage: document.querySelector("#checkoutMessage"),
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
  productImagePreviewImage: document.querySelector("#productImagePreviewImage"),
  productImageFallback: document.querySelector("#productImageFallback"),
  removeProductImageButton: document.querySelector("#removeProductImageButton"),
  managedProducts: document.querySelector("#managedProducts"),
  productCount: document.querySelector("#productCount"),
  receiptContent: document.querySelector("#receiptContent"),
};

function loadProducts() {
  try {
    const storedProducts = JSON.parse(localStorage.getItem("posProducts"));
    if (!Array.isArray(storedProducts)) return [...defaultProducts];

    return storedProducts
      .filter(
        (product) =>
          product &&
          Number.isInteger(product.id) &&
          typeof product.name === "string" &&
          typeof product.category === "string" &&
          Number.isFinite(product.price) &&
          product.price >= 0 &&
          typeof product.emoji === "string",
      )
      .map((product) => ({
        ...product,
        image:
          typeof product.image === "string" && /^data:image\/jpeg;base64,/i.test(product.image)
            ? product.image
            : "",
      }));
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

function loadNextOrderNumber() {
  try {
    const sales = JSON.parse(localStorage.getItem("posSales") || "[]");
    if (!Array.isArray(sales)) return 1001;
    return Math.max(1000, ...sales.map((sale) => Number(sale.orderNumber) || 0)) + 1;
  } catch {
    return 1001;
  }
}

function saveActivityEntry(key, entry) {
  try {
    const entries = JSON.parse(localStorage.getItem(key) || "[]");
    if (!Array.isArray(entries)) throw new Error("Activity history is not a list.");
    entries.unshift(entry);
    localStorage.setItem(key, JSON.stringify(entries));
    return true;
  } catch {
    return false;
  }
}

function productLogSnapshot(product) {
  return {
    name: product.name,
    category: product.category,
    price: product.price,
    emoji: product.emoji,
    hasPhoto: Boolean(product.image),
  };
}

function createProductChangeEntry(action, product, previousProduct) {
  return {
    action,
    timestamp: new Date().toISOString(),
    currency: settings.currency,
    product: productLogSnapshot(product),
    before: previousProduct ? productLogSnapshot(previousProduct) : null,
    photoChanged: Boolean(previousProduct) && previousProduct.image !== product.image,
  };
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    return entities[character];
  });
}

function renderProductVisual(product, className) {
  if (product.image) {
    return `<img class="${className} product-photo" src="${escapeHTML(product.image)}" alt="" loading="lazy" />`;
  }
  return `<span class="${className}">${escapeHTML(product.emoji)}</span>`;
}

async function compressProductImage(file) {
  if (!file.type.startsWith("image/")) {
    throw new Error("Choose an image file.");
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Choose an image smaller than 10 MB.");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const source = new Image();
      source.onload = () => resolve(source);
      source.onerror = () => reject(new Error("This image could not be opened. Try another file."));
      source.src = objectUrl;
    });
    const scale = Math.min(1, 512 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image processing is unavailable in this browser.");

    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function updateProductImagePreview(image, emoji) {
  elements.productForm.elements.image.value = image;
  elements.productImageFallback.textContent = emoji || "🛍️";
  elements.productImagePreviewImage.hidden = !image;
  elements.productImageFallback.hidden = Boolean(image);
  elements.removeProductImageButton.hidden = !image;
  if (image) {
    elements.productImagePreviewImage.src = image;
  } else {
    elements.productImagePreviewImage.removeAttribute("src");
  }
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
            ${renderProductVisual(product, "product-icon")}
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
          ${renderProductVisual(product, "managed-product-icon")}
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
  elements.productForm.elements.imageFile.value = "";
  updateProductImagePreview("", elements.productForm.elements.emoji.value);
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
  elements.productForm.elements.imageFile.value = "";
  updateProductImagePreview(product.image, product.emoji);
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
            ${renderProductVisual(item.product, "cart-item-icon")}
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
  elements.checkoutButton.disabled = cart.size === 0 && !orderCompleted;
  elements.checkoutButton.querySelector("span").textContent = orderCompleted ? "New order" : "Checkout";
  elements.checkoutAmount.hidden = orderCompleted;
  elements.clearCartButton.disabled = orderCompleted;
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
  const sale = {
    orderNumber,
    timestamp: new Date().toISOString(),
    storeName: settings.storeName,
    currency: settings.currency,
    items: [...cart.values()].map((item) => ({
      productId: item.product.id,
      name: item.product.name,
      category: item.product.category,
      price: item.product.price,
      quantity: item.quantity,
    })),
    subtotal,
    discountPercent: discount,
    discountAmount: subtotal - discountedSubtotal,
    taxRate: Number(settings.taxRate),
    tax,
    total,
  };

  if (!saveActivityEntry("posSales", sale)) {
    elements.checkoutMessage.textContent =
      "Sale not completed: this browser could not save the sales log. Check available storage and try again.";
    elements.checkoutMessage.hidden = false;
    return;
  }
  orderCompleted = true;
  updateTotals();
  elements.checkoutMessage.textContent = "";
  elements.checkoutMessage.hidden = true;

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

elements.checkoutButton.addEventListener("click", () => {
  if (orderCompleted) {
    startNewOrder();
  } else {
    checkout();
  }
});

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
    image: String(formData.get("image") || ""),
  };
  const previousProduct = editingProductId === null
    ? null
    : products.find((item) => item.id === editingProductId);
  const nextProducts = editingProductId === null
    ? [...products, product]
    : products.map((item) => item.id === editingProductId ? product : item);

  if (!saveProducts(nextProducts)) return;
  const changeLogged = saveActivityEntry(
    "posProductChanges",
    createProductChangeEntry(previousProduct ? "updated" : "created", product, previousProduct),
  );
  const cartItem = cart.get(product.id);
  if (cartItem) cartItem.product = product;
  renderCategories();
  renderProducts();
  renderCart();
  renderManagedProducts();
  resetProductForm();
  if (!changeLogged) {
    elements.productFormMessage.textContent =
      "Product saved, but its activity entry could not be saved in this browser.";
  }
});

elements.productForm.elements.imageFile.addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;

  elements.productFormMessage.textContent = "";
  elements.saveProductButton.disabled = true;
  elements.saveProductButton.textContent = "Preparing photo…";
  try {
    const image = await compressProductImage(file);
    updateProductImagePreview(image, elements.productForm.elements.emoji.value);
  } catch (error) {
    elements.productFormMessage.textContent = error.message;
  } finally {
    elements.saveProductButton.disabled = false;
    elements.saveProductButton.textContent = editingProductId === null ? "Add product" : "Save changes";
  }
});

elements.productForm.elements.emoji.addEventListener("input", () => {
  updateProductImagePreview(
    elements.productForm.elements.image.value,
    elements.productForm.elements.emoji.value,
  );
});

elements.removeProductImageButton.addEventListener("click", () => {
  elements.productForm.elements.imageFile.value = "";
  updateProductImagePreview("", elements.productForm.elements.emoji.value);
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
  const changeLogged = saveActivityEntry(
    "posProductChanges",
    createProductChangeEntry("deleted", product, null),
  );
  cart.delete(productId);
  renderCategories();
  renderProducts();
  renderCart();
  renderManagedProducts();
  if (editingProductId === productId) resetProductForm();
  if (!changeLogged) {
    elements.productFormMessage.textContent =
      "Product deleted, but its activity entry could not be saved in this browser.";
  }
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

function startNewOrder() {
  cart.clear();
  elements.discountInput.value = 0;
  orderNumber += 1;
  orderCompleted = false;
  elements.checkoutMessage.textContent = "";
  elements.checkoutMessage.hidden = true;
  renderSettings();
  renderCart();
  closeModal(elements.receiptModal);
}

document.querySelector("#newOrderButton").addEventListener("click", startNewOrder);

renderDate();
renderSettings();
renderCategories();
renderProducts();
renderManagedProducts();
renderCart();
