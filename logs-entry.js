import { requireAccess } from "./auth.js?v=4";
import { fromProductChangeRow, fromSaleRow } from "./pos-data.js?v=5";

const startup = document.querySelector("#logStartup");
const startupMessage = document.querySelector("#logStartupMessage");
const logMain = document.querySelector("#logMain");

function showLogError(error) {
  logMain.hidden = true;
  startup.hidden = false;
  startupMessage.textContent = error.message || "Could not load the activity log.";
}

try {
  const access = await requireAccess({ adminOnly: true });
  if (!access) throw new Error("Redirecting to the POS.");

  document.querySelector("#logTopbar").hidden = false;
  document.querySelector("#logAccountEmail").textContent = access.user.email || "Signed in";

  async function loadLogs() {
    async function loadAll(table) {
      const pageSize = 1000;
      const rows = [];
      for (let offset = 0; ; offset += pageSize) {
        const { data, error } = await access.supabase
          .from(table)
          .select("*")
          .order("created_at", { ascending: false })
          .order("id", { ascending: true })
          .range(offset, offset + pageSize - 1);
        if (error) throw error;
        rows.push(...data);
        if (data.length < pageSize) return rows;
      }
    }
    const [sales, changes] = await Promise.all([
      loadAll("sales"),
      loadAll("product_changes"),
    ]);
    return {
      sales: sales.map(fromSaleRow),
      changes: changes.map(fromProductChangeRow),
    };
  }

  const logModule = await import("./logs.js?v=3");
  const render = async () => {
    try {
      const data = await loadLogs();
      logModule.renderLogs(data.sales, data.changes);
    } catch (error) {
      showLogError(error);
    }
  };
  await render();
  logMain.hidden = false;
  startup.hidden = true;
  logModule.setupLogTabs();

  document.querySelector("#logSignOutButton").addEventListener("click", async () => {
    const { error } = await access.supabase.auth.signOut();
    if (error) {
      showLogError(error);
      return;
    }
    location.replace("login.html?v=4");
  });

  access.supabase.auth.onAuthStateChange((_event, session) => {
    if (!session) location.replace("login.html?v=4");
  });

  let refreshTimer;
  const queueRefresh = () => {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(render, 150);
  };
  access.supabase
    .channel("activity-log-updates")
    .on("postgres_changes", { event: "*", schema: "public", table: "sales" }, queueRefresh)
    .on("postgres_changes", { event: "*", schema: "public", table: "product_changes" }, queueRefresh)
    .subscribe();
} catch (error) {
  if (error.message !== "Redirecting to the POS.") showLogError(error);
}
