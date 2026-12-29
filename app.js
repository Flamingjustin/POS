import {
  deleteProductRecord,
  finishSale,
  getNextOrderNumber,
  saveProductRecord,
  saveStoreSettings,
} from "./pos-data.js?v=5";
import { applyPosUiLayout } from "./ui-layout-runtime.js?v=2";

const initialState = window.POS_INITIAL_STATE;
let products = initialState.products;
let settings = initialState.settings;
let cart = new Map();
let activeCategory = "All";
let orderNumber = initialState.nextOrderNumber;
let orderCompleted = false;
let editingProductId = null;
let checkoutInProgress = false;
let completedSale = null;
let clientOrderId = crypto.randomUUID();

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
  settingsMessage: document.querySelector("#settingsMessage"),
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

  elements.subtotal.textContent = formatMoney(completedSale?.subtotal ?? subtotal);
  elements.taxAmount.textContent = formatMoney(completedSale?.tax ?? tax);
  elements.totalAmount.textContent = formatMoney(completedSale?.total ?? total);
  elements.checkoutAmount.textContent = formatMoney(completedSale?.total ?? total);
  elements.checkoutButton.disabled = checkoutInProgress || (cart.size === 0 && !orderCompleted);
  elements.checkoutButton.querySelector("span").textContent = orderCompleted ? "New order" : "Checkout";
  elements.checkoutAmount.hidden = orderCompleted;
  elements.clearCartButton.disabled = orderCompleted || checkoutInProgress;
  elements.discountInput.disabled = orderCompleted || checkoutInProgress;
}

function addToCart(productId) {
  if (checkoutInProgress || orderCompleted) return;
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
  if (checkoutInProgress || orderCompleted) return;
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

async function checkout() {
  if (!cart.size || checkoutInProgress) return;
  const discount = Math.min(100, Math.max(0, Number(elements.discountInput.value) || 0));
  checkoutInProgress = true;
  updateTotals();
  elements.checkoutMessage.hidden = true;
  try {
    const sale = await finishSale([...cart.values()], discount, clientOrderId);
    completedSale = sale;
    orderNumber = Number(sale.orderNumber);
    settings = {
      ...settings,
      storeName: sale.storeName,
      currency: sale.currency,
      taxRate: sale.taxRate,
    };
    sale.items.forEach((saleItem) => {
      const cartItem = cart.get(Number(saleItem.productId));
      if (cartItem) {
        cartItem.product = {
          ...cartItem.product,
          name: saleItem.name,
          category: saleItem.category,
          price: Number(saleItem.price),
        };
      }
    });
    orderCompleted = true;
    renderSettings();
    document.querySelector("#receiptTitle").textContent = `Receipt · Order #${sale.orderNumber}`;
    renderCart();
    elements.subtotal.textContent = formatMoney(sale.subtotal);
    elements.taxAmount.textContent = formatMoney(sale.tax);
    elements.totalAmount.textContent = formatMoney(sale.total);
    elements.checkoutAmount.textContent = formatMoney(sale.total);
    elements.checkoutMessage.textContent = "";
    elements.checkoutMessage.hidden = true;
    elements.receiptContent.innerHTML = `
      <div class="receipt-lines">
        ${sale.items.map((item) => `
          <div class="receipt-line">
            <span>${escapeHTML(item.quantity)} × ${escapeHTML(item.name)}</span>
            <strong>${formatMoney(Number(item.price) * Number(item.quantity))}</strong>
          </div>
        `).join("")}
      </div>
      ${sale.discountPercent > 0 ? `<div class="receipt-line"><span>Discount (${sale.discountPercent}%)</span><strong>-${formatMoney(sale.discountAmount)}</strong></div>` : ""}
      <div class="receipt-line"><span>Subtotal</span><strong>${formatMoney(sale.subtotal)}</strong></div>
      <div class="receipt-line"><span>Tax</span><strong>${formatMoney(sale.tax)}</strong></div>
      <div class="receipt-total"><span>Total paid</span><span>${formatMoney(sale.total)}</span></div>
    `;
    openModal(elements.receiptModal);
  } catch (error) {
    elements.checkoutMessage.textContent = `Sale not completed: ${error.message || "Could not reach the store database."}`;
    elements.checkoutMessage.hidden = false;
  } finally {
    checkoutInProgress = false;
    updateTotals();
  }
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
  if (checkoutInProgress || orderCompleted) return;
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

elements.productForm.addEventListener("submit", async (event) => {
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
    id: editingProductId,
    name,
    category,
    price: Math.round(price * 100) / 100,
    emoji,
    image: String(formData.get("image") || ""),
  };
  const previousProduct = editingProductId === null
    ? null
    : products.find((item) => item.id === editingProductId);
  elements.saveProductButton.disabled = true;
  elements.productFormMessage.textContent = "";
  try {
    const { product: savedProduct, warning } = await saveProductRecord(product, previousProduct);
    products = previousProduct
      ? products.map((item) => item.id === savedProduct.id ? savedProduct : item)
      : [...products, savedProduct];
    const cartItem = cart.get(savedProduct.id);
    if (cartItem) cartItem.product = savedProduct;
    renderCategories();
    renderProducts();
    renderCart();
    renderManagedProducts();
    resetProductForm();
    elements.productFormMessage.textContent = warning;
  } catch (error) {
    elements.productFormMessage.textContent = error.message || "Could not save the product.";
  } finally {
    elements.saveProductButton.disabled = false;
    if (editingProductId === null) elements.saveProductButton.textContent = "Add product";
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

elements.managedProducts.addEventListener("click", async (event) => {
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

  deleteButton.disabled = true;
  elements.productFormMessage.textContent = "";
  try {
    const warning = await deleteProductRecord(product);
    products = products.filter((item) => item.id !== productId);
    cart.delete(productId);
    renderCategories();
    renderProducts();
    renderCart();
    renderManagedProducts();
    if (editingProductId === productId) resetProductForm();
    elements.productFormMessage.textContent = warning;
  } catch (error) {
    elements.productFormMessage.textContent = error.message || "Could not delete the product.";
    deleteButton.disabled = false;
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

elements.settingsForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = elements.settingsForm.querySelector('button[type="submit"]');
  button.disabled = true;
  elements.settingsMessage.textContent = "";
  const formData = new FormData(elements.settingsForm);
  const nextSettings = {
    storeName: String(formData.get("storeName")).trim(),
    currency: String(formData.get("currency")).trim(),
    taxRate: Math.min(100, Math.max(0, Number(formData.get("taxRate")) || 0)),
  };
  try {
    await saveStoreSettings(nextSettings);
    settings = nextSettings;
    renderSettings();
    renderProducts();
    renderCart();
    closeModal(elements.settingsModal);
  } catch (error) {
    elements.settingsMessage.textContent = error.message || "Could not save store settings.";
  } finally {
    button.disabled = false;
  }
});

async function startNewOrder() {
  cart.clear();
  elements.discountInput.value = 0;
  try {
    orderNumber = await getNextOrderNumber();
  } catch (error) {
    orderNumber += 1;
    elements.checkoutMessage.textContent = `Could not refresh the next order number: ${error.message}`;
    elements.checkoutMessage.hidden = false;
  }
  completedSale = null;
  clientOrderId = crypto.randomUUID();
  orderCompleted = false;
  renderSettings();
  renderCart();
  closeModal(elements.receiptModal);
}

document.querySelector("#newOrderButton").addEventListener("click", startNewOrder);

export function applyStoreState(nextState) {
  products = nextState.products;
  settings = nextState.settings;
  document.querySelector("#catalogSetup").hidden = products.length > 0;
  if (!orderCompleted && !cart.size) orderNumber = nextState.nextOrderNumber;

  for (const [productId, item] of cart) {
    const updatedProduct = products.find((product) => product.id === productId);
    if (updatedProduct) item.product = updatedProduct;
    else cart.delete(productId);
  }

  renderSettings();
  renderCategories();
  renderProducts();
  renderManagedProducts();
  renderCart();
}

export function applyUiLayout(layout) {
  applyPosUiLayout(layout);
}

renderDate();
renderSettings();
renderCategories();
renderProducts();
renderManagedProducts();
renderCart();
