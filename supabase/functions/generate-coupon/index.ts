import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const ADMIN_EMAILS = ["inioluwafrenzy@gmail.com", "inioluwasamuel.13pram@gmail.com"];

function generateCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const seg = () => Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  return `DEEP-${seg()}-${seg()}`;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user } } = await userClient.auth.getUser();

    if (!user || !ADMIN_EMAILS.map(e => e.toLowerCase()).includes((user.email || "").toLowerCase())) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: corsHeaders });
    }

    const body = await req.json().catch(() => ({}));
    const duration_days = Number(body.duration_days) || 30;
    const note    = body.note?.trim() || null;
    const is_paid = body.is_paid === true;   // must be explicitly true; defaults to false
    const plan_type = duration_days <= 7 ? "weekly" : "monthly";

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    let code = "";
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = generateCode();
      const { data } = await admin.from("coupon_codes").select("id").eq("code", candidate).single();
      if (!data) { code = candidate; break; }
    }
    if (!code) throw new Error("Could not generate unique code. Please try again.");

    const { data, error } = await admin.from("coupon_codes").insert({
      code,
      created_by: user.id,
      note,
      duration_days,
      plan_type,
      is_paid,
    }).select().single();

    if (error) throw error;

    return new Response(JSON.stringify({
      code: data.code,
      id: data.id,
      duration_days: data.duration_days,
      plan_type: data.plan_type,
      note: data.note,
      created_at: data.created_at,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (e: any) {
    console.error("generate-coupon error:", e);
    return new Response(JSON.stringify({ error: e.message || "Unknown error" }), { status: 500, headers: corsHeaders });
  }
});
