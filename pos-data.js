import { defaultProducts, defaultSettings } from "./defaults.js?v=1";
import { getSupabaseClient } from "./supabase-client.js?v=3";

const IMAGE_BUCKET = "product-images";

export function fromProductRow(row) {
  return {
    id: Number(row.id),
    name: row.name,
    category: row.category,
    price: Number(row.price),
    emoji: row.emoji,
    image: row.image_url || "",
  };
}

export function fromSaleRow(row) {
  return {
    orderNumber: row.order_number,
    timestamp: row.created_at,
    storeName: row.store_name,
    currency: row.currency,
    items: row.items,
    subtotal: Number(row.subtotal),
    discountPercent: Number(row.discount_percent),
    discountAmount: Number(row.discount_amount),
    taxRate: Number(row.tax_rate),
    tax: Number(row.tax),
    total: Number(row.total),
  };
}

export function fromProductChangeRow(row) {
  return {
    action: row.action,
    timestamp: row.created_at,
    currency: row.currency,
    product: row.product,
    before: row.before_snapshot,
    photoChanged: row.photo_changed,
  };
}

export async function loadPosState(supabase) {
  const [productsResult, settingsResult, orderResult] = await Promise.all([
    supabase.from("products").select("*").order("id"),
    supabase.from("store_settings").select("*").eq("id", 1).single(),
    supabase.rpc("next_order_number"),
  ]);
  if (productsResult.error) throw productsResult.error;
  if (settingsResult.error) throw settingsResult.error;
  if (orderResult.error) throw orderResult.error;

  const settings = settingsResult.data;
  return {
    products: productsResult.data.map(fromProductRow),
    settings: {
      storeName: settings.store_name,
      currency: settings.currency,
      taxRate: Number(settings.tax_rate),
    },
    legacyImportId: settings.legacy_import_id,
    nextOrderNumber: Number(orderResult.data),
  };
}

async function uploadImage(supabase, image) {
  if (!image.startsWith("data:image/jpeg;base64,")) return { url: image || null, path: null };

  const response = await fetch(image);
  if (!response.ok) throw new Error("Could not prepare the product photo for upload.");
  const blob = await response.blob();
  const path = `${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from(IMAGE_BUCKET).upload(path, blob, {
    contentType: "image/jpeg",
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) throw error;

  const { data } = supabase.storage.from(IMAGE_BUCKET).getPublicUrl(path);
  return { url: data.publicUrl, path };
}

function imagePathFromUrl(imageUrl) {
  if (!imageUrl) return null;
  const marker = `/storage/v1/object/public/${IMAGE_BUCKET}/`;
  const index = imageUrl.indexOf(marker);
  return index < 0 ? null : decodeURIComponent(imageUrl.slice(index + marker.length));
}

async function removeImage(supabase, path) {
  if (!path || (Array.isArray(path) && path.length === 0)) return null;
  const paths = Array.isArray(path) ? path : [path];
  const { error } = await supabase.storage.from(IMAGE_BUCKET).remove(paths);
  return error;
}

export async function saveProductRecord(product, previousProduct) {
  const supabase = await getSupabaseClient();
  const uploaded = await uploadImage(supabase, product.image);
  const record = {
    name: product.name,
    category: product.category,
    price: product.price,
    emoji: product.emoji,
    image_url: uploaded.url,
  };

  let result;
  try {
    result = previousProduct
      ? await supabase.from("products").update(record).eq("id", product.id).select().single()
      : await supabase.from("products").insert(record).select().single();
    if (result.error) throw result.error;
  } catch (error) {
    const cleanupError = await removeImage(supabase, uploaded.path);
    if (cleanupError) {
      throw new Error(`${error.message} The uploaded photo could not be cleaned up: ${cleanupError.message}`);
    }
    throw error;
  }

  const oldImagePath = imagePathFromUrl(previousProduct?.image);
  const photoChanged = previousProduct && previousProduct.image !== uploaded.url;
  const cleanupError = photoChanged ? await removeImage(supabase, oldImagePath) : null;
  return {
    product: fromProductRow(result.data),
    warning: cleanupError ? `Product saved, but its previous photo could not be removed: ${cleanupError.message}` : "",
  };
}

export async function deleteProductRecord(product) {
  const supabase = await getSupabaseClient();
  const { error } = await supabase.from("products").delete().eq("id", product.id).select("id").single();
  if (error) throw error;

  const cleanupError = await removeImage(supabase, imagePathFromUrl(product.image));
  return cleanupError
    ? `Product deleted, but its photo could not be removed: ${cleanupError.message}`
    : "";
}

export async function saveStoreSettings(settings) {
  const supabase = await getSupabaseClient();
  const { error } = await supabase
    .from("store_settings")
    .update({
      store_name: settings.storeName,
      currency: settings.currency,
      tax_rate: settings.taxRate,
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1)
    .select("id")
    .single();
  if (error) throw error;
}

export async function finishSale(items, discountPercent, clientOrderId) {
  const supabase = await getSupabaseClient();
  const { data, error } = await supabase.rpc("complete_sale", {
    p_items: items.map(({ product, quantity }) => ({
      productId: product.id,
      quantity,
    })),
    p_discount_percent: discountPercent,
    p_client_order_id: clientOrderId,
  });
  if (error) throw error;
  return fromSaleRow(data);
}

export async function getNextOrderNumber() {
  const supabase = await getSupabaseClient();
  const { data, error } = await supabase.rpc("next_order_number");
  if (error) throw error;
  return Number(data);
}

function readLegacyValue(key, fallback) {
  const raw = localStorage.getItem(key);
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(`Could not import this browser's ${key} data because it is invalid JSON.`);
  }
}

function clearLegacyCopies() {
  const failures = [];
  for (const key of ["posProducts", "posSettings", "posSales", "posProductChanges"]) {
    try {
      localStorage.removeItem(key);
    } catch (error) {
      failures.push(`${key}: ${error.message}`);
    }
  }
  if (!failures.length) {
    try {
      localStorage.removeItem("posLegacyImportId");
    } catch (error) {
      failures.push(`posLegacyImportId: ${error.message}`);
    }
  }
  return failures.length
    ? `Import succeeded, but cleanup needs attention: ${failures.join("; ")}. Remove any local copies before staff share this browser profile.`
    : "";
}

export function clearCompletedLegacyImport(importId) {
  if (!importId) return "";
  try {
    if (readLegacyValue("posLegacyImportId", "") !== importId) return "";
  } catch (error) {
    return `Could not verify the local import status: ${error.message}`;
  }
  return clearLegacyCopies();
}

export async function importLegacyData() {
  const supabase = await getSupabaseClient();
  const storedProducts = readLegacyValue("posProducts", null);
  const products = Array.isArray(storedProducts) && storedProducts.length
    ? storedProducts
    : defaultProducts;
  const settings = { ...defaultSettings, ...readLegacyValue("posSettings", {}) };
  const sales = readLegacyValue("posSales", []);
  const changes = readLegacyValue("posProductChanges", []);

  if (!Array.isArray(sales) || !Array.isArray(changes)) {
    throw new Error("This browser's activity history is not in the expected format.");
  }
  if (products.some((product) =>
    !product ||
    !Number.isInteger(Number(product.id)) ||
    !product.name ||
    !product.category ||
    !Number.isFinite(Number(product.price)) ||
    !product.emoji
  )) {
    throw new Error("A saved product is invalid. Fix or remove it in the old POS before importing.");
  }

  let importId = readLegacyValue("posLegacyImportId", "");
  if (typeof importId !== "string" || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(importId)) {
    importId = crypto.randomUUID();
  }
  try {
    localStorage.setItem("posLegacyImportId", JSON.stringify(importId));
  } catch (error) {
    throw new Error(`Could not prepare the one-time import safely: ${error.message}`);
  }

  const uploadedPaths = [];
  let cloudProducts;
  try {
    cloudProducts = [];
    for (const product of products) {
      const image = product.image || "";
      const uploaded = await uploadImage(supabase, image);
      if (uploaded.path) uploadedPaths.push(uploaded.path);
      cloudProducts.push({
        id: Number(product.id),
        name: String(product.name),
        category: String(product.category),
        price: Number(product.price),
        emoji: String(product.emoji),
        image_url: uploaded.url,
      });
    }
  } catch (error) {
    const cleanupError = await removeImage(supabase, uploadedPaths);
    if (cleanupError) {
      throw new Error(`${error.message} Uploaded photos could not all be cleaned up: ${cleanupError.message}`);
    }
    throw error;
  }

  let importResult;
  try {
    importResult = await supabase.rpc("import_legacy_pos_data", {
      p_products: cloudProducts,
      p_settings: settings,
      p_sales: sales,
      p_product_changes: changes,
      p_import_id: importId,
    });
  } catch (error) {
    throw new Error(`Could not confirm the import. Retry it safely; the same import id will prevent duplicates. ${error.message}`);
  }
  if (importResult.error) {
    const cleanupError = await removeImage(supabase, uploadedPaths);
    if (cleanupError) {
      throw new Error(`${importResult.error.message} Uploaded photos could not all be cleaned up: ${cleanupError.message}`);
    }
    throw importResult.error;
  }
  if (typeof importResult.data !== "boolean") {
    throw new Error("Could not confirm the import result. Retry it using the same browser.");
  }

  const cleanupFailures = [];
  if (!importResult.data) {
    const cleanupError = await removeImage(supabase, uploadedPaths);
    if (cleanupError) cleanupFailures.push(`temporary photos: ${cleanupError.message}`);
  }
  const localCleanupWarning = clearLegacyCopies();
  if (localCleanupWarning) cleanupFailures.push(localCleanupWarning);
  return cleanupFailures.join(" ");
}

export async function inviteStaff(email) {
  const supabase = await getSupabaseClient();
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  if (!session) throw new Error("Your session expired. Sign in again.");

  const { SUPABASE_URL, SUPABASE_ANON_KEY } = await import("./supabase-config.js?v=3");
  const response = await fetch(`${SUPABASE_URL}/functions/v1/manage-users`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      apikey: SUPABASE_ANON_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result.error || "Could not invite this staff member.");
  }
}
