import { cloneUiLayout, createDefaultUiLayout, validateUiLayout } from "./ui-layout-model.js?v=1";

export async function loadSiteLayout(supabase) {
  const { data, error } = await supabase
    .from("site_layouts")
    .select("layout")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw error;
  return data ? validateUiLayout(data.layout) : createDefaultUiLayout();
}

export async function saveSiteLayout(supabase, layout) {
  const safeLayout = validateUiLayout(layout);
  const { error } = await supabase
    .from("site_layouts")
    .upsert({ id: 1, layout: safeLayout, updated_at: new Date().toISOString() });
  if (error) throw error;
  return cloneUiLayout(safeLayout);
}
