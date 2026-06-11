import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const ADMIN_EMAILS = ["inioluwafrenzy@gmail.com", "inioluwasamuel.13pram@gmail.com"];
const KEEP_EMAILS  = ["inioluwafrenzy@gmail.com"]; // accounts that must NOT be deleted

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });

    const SUPABASE_URL            = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY       = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Verify caller is an admin
    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    if (!ADMIN_EMAILS.map(e => e.toLowerCase()).includes((user.email || "").toLowerCase())) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: corsHeaders });
    }

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // List all users (up to 1000)
    const { data: list, error: listErr } = await admin.auth.admin.listUsers({ perPage: 1000 });
    if (listErr) throw listErr;

    // Always keep the calling admin's own account, plus the configured list.
    const keepEmails = [...KEEP_EMAILS, user.email || ""].map(e => e.toLowerCase());

    const toDelete = list.users.filter(
      u => !keepEmails.includes((u.email || "").toLowerCase())
    );

    const results: { email: string; deleted: boolean; error?: string }[] = [];

    for (const u of toDelete) {
      const { error: delErr } = await admin.auth.admin.deleteUser(u.id);
      results.push({ email: u.email || u.id, deleted: !delErr, error: delErr?.message });
    }

    return new Response(JSON.stringify({
      total: list.users.length,
      deleted: results.filter(r => r.deleted).length,
      kept: keepEmails,
      results,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (e: any) {
    console.error("purge-users error:", e);
    return new Response(JSON.stringify({ error: e.message || "Unknown error" }), { status: 500, headers: corsHeaders });
  }
});
