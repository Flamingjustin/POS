const salesLog = document.querySelector("#salesLog");
const productsLog = document.querySelector("#productsLog");
const salesCount = document.querySelector("#salesCount");
const salesRevenue = document.querySelector("#salesRevenue");
const productChangeCount = document.querySelector("#productChangeCount");
const tabs = [...document.querySelectorAll("[data-log-view]")];

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => {
    const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    return entities[character];
  });
}

function readEntries(key) {
  const stored = localStorage.getItem(key);
  if (!stored) return [];

  const entries = JSON.parse(stored);
  if (!Array.isArray(entries)) {
    throw new Error(`Stored activity for ${key} is not a list.`);
  }
  return entries;
}

function formatMoney(value, currency) {
  const amount = Number(value);
  return `${escapeHTML(currency || "$")}${Number.isFinite(amount) ? amount.toFixed(2) : "0.00"}`;
}

function formatDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function sortNewest(entries) {
  return [...entries].sort(
    (left, right) => new Date(right.timestamp).getTime() - new Date(left.timestamp).getTime(),
  );
}

function renderStats(sales, changes) {
  const totalsByCurrency = new Map();
  sales.forEach((sale) => {
    const currency = sale.currency || "$";
    totalsByCurrency.set(currency, (totalsByCurrency.get(currency) || 0) + (Number(sale.total) || 0));
  });

  salesCount.textContent = String(sales.length);
  salesRevenue.textContent = totalsByCurrency.size
    ? [...totalsByCurrency.entries()].map(([currency, total]) => formatMoney(total, currency)).join(" · ")
    : "$0.00";
  productChangeCount.textContent = String(changes.length);
}

function renderSales(sales) {
  if (!sales.length) {
    salesLog.innerHTML = '<p class="log-empty">No sales recorded yet. Completed checkouts will appear here.</p>';
    return;
  }

  salesLog.innerHTML = sortNewest(sales)
    .map((sale) => {
      const items = Array.isArray(sale.items) ? sale.items : [];
      return `
        <article class="log-card">
          <header class="log-card-header">
            <div class="log-card-title">
              <span class="log-event-label">Sale</span>
              <h2>${escapeHTML(sale.storeName || "Sale")} · Order #${escapeHTML(sale.orderNumber)}</h2>
              <time>${escapeHTML(formatDateTime(sale.timestamp))}</time>
            </div>
            <strong class="log-total">${formatMoney(sale.total, sale.currency)}</strong>
          </header>
          <div class="log-items">
            ${items.map((item) => `
              <div class="log-item">
                <span>${escapeHTML(item.name)} × ${escapeHTML(item.quantity)}</span>
                <strong>${formatMoney(Number(item.price) * Number(item.quantity), sale.currency)}</strong>
              </div>
            `).join("")}
          </div>
          <div class="log-summary">
            <span>Subtotal <strong>${formatMoney(sale.subtotal, sale.currency)}</strong></span>
            <span>Discount <strong>-${formatMoney(sale.discountAmount, sale.currency)}</strong></span>
            <span>Tax (${escapeHTML(sale.taxRate)}%) <strong>${formatMoney(sale.tax, sale.currency)}</strong></span>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderProductChanges(changes) {
  if (!changes.length) {
    productsLog.innerHTML = '<p class="log-empty">No product changes recorded yet. Future additions, edits, and deletions will appear here.</p>';
    return;
  }

  productsLog.innerHTML = sortNewest(changes)
    .map((entry) => {
      const product = entry.product || {};
      const before = entry.before || {};
      const action = ["created", "updated", "deleted"].includes(entry.action) ? entry.action : "updated";
      const actionLabel = {
        created: "Product added",
        updated: "Product edited",
        deleted: "Product deleted",
      }[action];
      const details = [];

      if (action === "updated") {
        if (before.name !== product.name) {
          details.push(`<div class="log-detail"><span>Name</span><strong>${escapeHTML(before.name)} → ${escapeHTML(product.name)}</strong></div>`);
        }
        if (before.category !== product.category) {
          details.push(`<div class="log-detail"><span>Category</span><strong>${escapeHTML(before.category)} → ${escapeHTML(product.category)}</strong></div>`);
        }
        if (Number(before.price) !== Number(product.price)) {
          details.push(`<div class="log-detail"><span>Price</span><strong>${formatMoney(before.price, entry.currency)} → ${formatMoney(product.price, entry.currency)}</strong></div>`);
        }
        if (before.emoji !== product.emoji) {
          details.push(`<div class="log-detail"><span>Icon</span><strong>${escapeHTML(before.emoji)} → ${escapeHTML(product.emoji)}</strong></div>`);
        }
        if (entry.photoChanged) {
          details.push('<div class="log-detail"><span>Photo</span><strong>Updated</strong></div>');
        }
        if (!details.length) details.push('<div class="log-detail"><span>Details</span><strong>Product updated</strong></div>');
      } else {
        details.push(`<div class="log-detail"><span>Category</span><strong>${escapeHTML(product.category)}</strong></div>`);
        details.push(`<div class="log-detail"><span>Price</span><strong>${formatMoney(product.price, entry.currency)}</strong></div>`);
        if (product.hasPhoto) details.push('<div class="log-detail"><span>Photo</span><strong>Included</strong></div>');
      }

      return `
        <article class="log-card">
          <header class="log-card-header">
            <div class="log-card-title">
              <span class="log-event-label ${action}">${actionLabel}</span>
              <h2>${escapeHTML(product.name || "Unnamed product")}</h2>
              <time>${escapeHTML(formatDateTime(entry.timestamp))}</time>
            </div>
          </header>
          <div class="log-details">${details.join("")}</div>
        </article>
      `;
    })
    .join("");
}

function renderLogs() {
  try {
    const sales = readEntries("posSales");
    const changes = readEntries("posProductChanges");
    renderStats(sales, changes);
    renderSales(sales);
    renderProductChanges(changes);
  } catch {
    const errorMessage = '<p class="log-error">Could not read the activity history from this browser.</p>';
    salesLog.innerHTML = errorMessage;
    productsLog.innerHTML = errorMessage;
    salesCount.textContent = "—";
    salesRevenue.textContent = "—";
    productChangeCount.textContent = "—";
  }
}

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    const showSales = tab.dataset.logView === "sales";
    tabs.forEach((item) => {
      const selected = item === tab;
      item.classList.toggle("active", selected);
      item.setAttribute("aria-selected", String(selected));
    });
    salesLog.hidden = !showSales;
    productsLog.hidden = showSales;
  });
});

window.addEventListener("storage", (event) => {
  if (event.key === "posSales" || event.key === "posProductChanges") renderLogs();
});

renderLogs();
