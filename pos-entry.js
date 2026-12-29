import { requireAccess } from "./auth.js?v=4";
import { clearCompletedLegacyImport, importLegacyData, inviteStaff, loadPosState } from "./pos-data.js?v=5";
import { loadSiteLayout, saveSiteLayout } from "./site-layout-data.js?v=1";
import { createDefaultUiLayout } from "./ui-layout-model.js?v=1";
import { UiLayoutEditor } from "./ui-layout-editor.js?v=3";

const startup = document.querySelector("#pageStartup");
const startupMessage = document.querySelector("#pageStartupMessage");
const startupDetails = document.querySelector("#pageStartupDetails");

function showStartupError(error) {
  startup.hidden = false;
  startupMessage.textContent = error.message || "Could not load the POS.";
  startupDetails.hidden = false;
}

try {
  const access = await requireAccess();
  if (!access) throw new Error("Redirecting to sign in.");

  const isAdmin = access.role === "admin";
  document.querySelector("#accountEmail").textContent = access.user.email || "Signed in";
  document.querySelector("#activityLogLink").hidden = !isAdmin;
  document.querySelector("#manageProductsButton").hidden = !isAdmin;
  document.querySelector("#settingsButton").hidden = !isAdmin;
  document.querySelector("#manageUsersButton").hidden = !isAdmin;
  document.querySelector("#customizeUIButton").hidden = !isAdmin;

  const state = await loadPosState(access.supabase);
  const localCleanupWarning = clearCompletedLegacyImport(state.legacyImportId);
  let uiLayout = createDefaultUiLayout();
  let layoutLoadError = "";
  try {
    uiLayout = await loadSiteLayout(access.supabase);
  } catch (error) {
    layoutLoadError = error.message || "The shared layout could not be loaded.";
    console.error("Could not load the shared UI layout.", error);
  }
  window.POS_UI_LAYOUT = uiLayout;
  const pageNotices = [localCleanupWarning];
  if (layoutLoadError) {
    pageNotices.push(`Customize UI is using defaults because its layout could not be loaded: ${layoutLoadError}`);
  }
  if (pageNotices.some(Boolean)) {
    const notice = document.querySelector("#pageNotice");
    notice.textContent = pageNotices.filter(Boolean).join(" ");
    notice.hidden = false;
  }
  let canImportLegacyData = false;
  if (!state.products.length) {
    if (isAdmin) {
      const [salesCount, changesCount] = await Promise.all([
        access.supabase.from("sales").select("id", { count: "exact", head: true }),
        access.supabase.from("product_changes").select("id", { count: "exact", head: true }),
      ]);
      if (salesCount.error) throw salesCount.error;
      if (changesCount.error) throw changesCount.error;
      canImportLegacyData = salesCount.count === 0 && changesCount.count === 0;
    }
  }

  window.POS_INITIAL_STATE = state;
  document.querySelector("#app-shell").hidden = false;
  startup.hidden = true;

  if (!state.products.length) {
    const setup = document.querySelector("#catalogSetup");
    setup.hidden = false;
    document.querySelector("#catalogSetupMessage").textContent = isAdmin
      ? canImportLegacyData
        ? "Import this browser’s saved catalog and activity (or sample products if none are saved), or add products to start fresh."
        : "Add products to finish setting up this store. Existing activity prevents importing this browser’s data."
      : "The product catalog has not been set up yet. Ask an admin to finish store setup.";
    document.querySelector("#importLegacyDataButton").hidden = !canImportLegacyData;
  }

  const app = await import("./app.js?v=10");
  app.applyUiLayout(uiLayout);
  if (isAdmin) {
    const layoutEditor = new UiLayoutEditor(document.querySelector("#layoutEditorModal"), {
      onSave: async (layout) => {
        const savedLayout = await saveSiteLayout(access.supabase, layout);
        window.POS_UI_LAYOUT = savedLayout;
        app.applyUiLayout(savedLayout);
        return savedLayout;
      },
    });
    document.querySelector("#customizeUIButton").addEventListener("click", () => {
      layoutEditor.open(
        window.POS_UI_LAYOUT,
        layoutLoadError
          ? "The saved layout could not be loaded. You can still export or edit defaults; saving requires the site_layouts migration."
          : "",
      );
    });
  }
  const importButton = document.querySelector("#importLegacyDataButton");
  importButton.addEventListener("click", async () => {
    importButton.disabled = true;
    importButton.textContent = "Importing…";
    const status = document.querySelector("#catalogSetupStatus");
    status.textContent = "";
    try {
      const cleanupWarning = await importLegacyData();
      if (cleanupWarning) window.alert(cleanupWarning);
      location.reload();
    } catch (error) {
      status.textContent = error.message || "Could not import this browser’s data.";
      importButton.disabled = false;
      importButton.textContent = "Import this browser’s data";
    }
  });

  document.querySelector("#signOutButton").addEventListener("click", async () => {
    const { error } = await access.supabase.auth.signOut();
    if (error) {
      document.querySelector("#catalogSetupStatus").textContent = error.message;
      return;
    }
    location.replace("login.html?v=4");
  });

  const staffModal = document.querySelector("#staffModal");
  document.querySelector("#manageUsersButton").addEventListener("click", () => {
    document.querySelector("#staffInviteMessage").textContent = "";
    staffModal.hidden = false;
  });
  document.querySelector("#staffInviteForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector("button[type=submit]");
    const status = document.querySelector("#staffInviteMessage");
    button.disabled = true;
    status.textContent = "";
    status.classList.remove("error");
    try {
      const formData = new FormData(form);
      await inviteStaff(String(formData.get("email")).trim());
      form.reset();
      status.textContent = "Invitation sent. Staff will have checkout access only.";
    } catch (error) {
      status.textContent = error.message || "Could not send the invitation.";
      status.classList.add("error");
    } finally {
      button.disabled = false;
    }
  });

  document.querySelectorAll("[data-close-modal]").forEach((button) => {
    button.addEventListener("click", () => {
      if (button.closest("#staffModal")) staffModal.hidden = true;
    });
  });

  access.supabase
    .auth.onAuthStateChange((_event, session) => {
      if (!session) location.replace("login.html?v=4");
    });

  access.supabase
    .channel("pos-store-updates")
    .on("postgres_changes", { event: "*", schema: "public", table: "products" }, async () => {
      try {
        app.applyStoreState(await loadPosState(access.supabase));
      } catch (error) {
        showStartupError(error);
      }
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "store_settings" }, async () => {
      try {
        app.applyStoreState(await loadPosState(access.supabase));
      } catch (error) {
        showStartupError(error);
      }
    })
    .on("postgres_changes", { event: "*", schema: "public", table: "site_layouts" }, async () => {
      try {
        uiLayout = await loadSiteLayout(access.supabase);
        window.POS_UI_LAYOUT = uiLayout;
        app.applyUiLayout(uiLayout);
      } catch (error) {
        const notice = document.querySelector("#pageNotice");
        notice.textContent = `Could not refresh the shared UI layout: ${error.message}`;
        notice.hidden = false;
      }
    })
    .subscribe();
} catch (error) {
  if (error.message !== "Redirecting to sign in.") showStartupError(error);
}
