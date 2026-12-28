import { getSupabaseClient, isSupabaseConfigured } from "./supabase-client.js?v=3";

export { isSupabaseConfigured };

export async function requireAccess({ adminOnly = false } = {}) {
  if (!isSupabaseConfigured) {
    throw new Error("Supabase is not configured. Follow the setup steps in README.md.");
  }

  const supabase = await getSupabaseClient();
  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  if (!session) {
    location.replace("login.html?v=4");
    return null;
  }

  const { data: roleRecord, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", session.user.id)
    .maybeSingle();
  if (roleError) throw roleError;
  if (!roleRecord || !["admin", "user"].includes(roleRecord.role)) {
    throw new Error("This account has no Tillora role yet. Ask an admin to invite you.");
  }

  if (adminOnly && roleRecord.role !== "admin") {
    location.replace("pos.html?v=9");
    return null;
  }

  return { supabase, user: session.user, role: roleRecord.role };
}
