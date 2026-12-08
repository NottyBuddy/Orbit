import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) return json({ error: "Server configuration is incomplete" }, 500);

  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Authentication required" }, 401);

  const caller = createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await caller.auth.getUser(token);
  if (authError || !authData.user) return json({ error: "Invalid session" }, 401);
  const { data: role, error: roleError } = await caller.rpc("ctr_get_my_role");
  if (roleError || role !== "super_admin") return json({ error: "Only Super Admin can manage workspace members" }, 403);

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const body = await req.json();
    if (body.action === "invite") {
      const email = String(body.email || "").trim().toLowerCase();
      const displayName = String(body.display_name || "").trim();
      const memberRole = String(body.role || "agent");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !displayName) {
        return json({ error: "Enter a valid work email and full name" }, 400);
      }
      if (!["admin", "agent"].includes(memberRole)) return json({ error: "Role must be Admin or Agent" }, 400);
      if (email === "mahesh.s@hrhnext.com") return json({ error: "Super Admin identity is protected" }, 400);

      const { data: inviteData, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
        data: { full_name: displayName },
      });
      let member = inviteData?.user || null;
      let invited = !!member;
      if (inviteError) {
        const { data: listed, error: listError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
        if (listError) return json({ error: inviteError.message }, 400);
        member = listed.users.find((u) => (u.email || "").toLowerCase() === email) || null;
        if (!member) return json({ error: inviteError.message }, 400);
        invited = false;
      }

      const { error: directoryError } = await admin.from("ctr_team_directory").upsert({
        user_id: member.id,
        email,
        display_name: displayName,
      }, { onConflict: "user_id" });
      if (directoryError) return json({ error: directoryError.message }, 500);

      if (memberRole === "admin") {
        const { error } = await admin.from("ctr_user_roles").upsert({
          user_id: member.id, role: "admin", updated_at: new Date().toISOString(),
        }, { onConflict: "user_id" });
        if (error) return json({ error: error.message }, 500);
      } else {
        await admin.from("ctr_user_roles").delete().eq("user_id", member.id);
      }
      return json({ success: true, invited, user_id: member.id });
    }

    if (body.action === "remove") {
      const userId = String(body.user_id || "");
      if (!userId || userId === authData.user.id) return json({ error: "Invalid member selection" }, 400);
      const { data: target, error: targetError } = await admin.auth.admin.getUserById(userId);
      if (targetError || !target.user) return json({ error: "Member account not found" }, 404);
      if ((target.user.email || "").toLowerCase() === "mahesh.s@hrhnext.com") {
        return json({ error: "Super Admin identity cannot be removed" }, 400);
      }
      const { error: directoryError } = await admin.from("ctr_team_directory").delete().eq("user_id", userId);
      if (directoryError) return json({ error: directoryError.message }, 500);
      const { error: roleDeleteError } = await admin.from("ctr_user_roles").delete().eq("user_id", userId);
      if (roleDeleteError) return json({ error: roleDeleteError.message }, 500);
      return json({ success: true, records_retained: true });
    }

    return json({ error: "Unsupported action" }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Unexpected error" }, 500);
  }
});
