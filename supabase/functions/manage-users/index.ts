import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const siteUrl = (Deno.env.get("SITE_URL") ?? "").replace(/\/+$/, "");
const allowedOrigins = new Set(
  (Deno.env.get("ALLOWED_ORIGINS") ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
);

function jsonResponse(body: unknown, status: number, origin: string) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      Vary: "Origin",
    },
  });
}

Deno.serve(async (request) => {
  const origin = request.headers.get("origin") ?? "";
  if (!allowedOrigins.has(origin)) {
    return new Response("Origin is not allowed.", { status: 403 });
  }
  if (request.method === "OPTIONS") {
    return jsonResponse({}, 200, origin);
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed." }, 405, origin);
  }
  if (!supabaseUrl || !serviceRoleKey || !siteUrl) {
    return jsonResponse({ error: "The staff invitation service is not configured." }, 500, origin);
  }
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const accessToken = request.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) {
    return jsonResponse({ error: "Sign in as an admin to invite staff." }, 401, origin);
  }

  const { data: { user }, error: authenticationError } = await adminClient.auth.getUser(accessToken);
  if (authenticationError || !user) {
    return jsonResponse({ error: "Your session is invalid. Sign in again." }, 401, origin);
  }

  const { data: role, error: roleError } = await adminClient
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();
  if (roleError) {
    return jsonResponse({ error: "Could not verify admin access." }, 500, origin);
  }
  if (role?.role !== "admin") {
    return jsonResponse({ error: "Only admins can invite staff." }, 403, origin);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "Provide a valid email address." }, 400, origin);
  }
  if (!body || typeof body !== "object" || !("email" in body)) {
    return jsonResponse({ error: "Provide a valid email address." }, 400, origin);
  }
  const emailValue = Reflect.get(body, "email");
  const email = typeof emailValue === "string" ? emailValue.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonResponse({ error: "Enter a valid email address." }, 400, origin);
  }

  const { error: invitationError } = await adminClient.auth.admin.inviteUserByEmail(email, {
    redirectTo: `${siteUrl}/login.html`,
  });
  if (invitationError) {
    return jsonResponse({ error: invitationError.message }, 400, origin);
  }

  return jsonResponse({ invited: true }, 200, origin);
});
