import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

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
    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });

    const { code, expected_plan_type } = await req.json();
    if (!code?.trim()) return new Response(JSON.stringify({ error: "Coupon code is required" }), { status: 400, headers: corsHeaders });

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const { data: coupon, error: couponError } = await admin
      .from("coupon_codes")
      .select("*")
      .eq("code", code.toUpperCase().trim())
      .single();

    if (couponError || !coupon) {
      return new Response(JSON.stringify({ error: "Invalid coupon code. Please check and try again." }), { status: 400, headers: corsHeaders });
    }
    if (coupon.is_used) {
      return new Response(JSON.stringify({ error: "This coupon has already been used." }), { status: 400, headers: corsHeaders });
    }

    // Validate plan type match if caller specified an expected plan
    if (expected_plan_type && coupon.plan_type && coupon.plan_type !== expected_plan_type) {
      const got = coupon.plan_type === "weekly" ? "weekly" : "monthly";
      const wanted = expected_plan_type === "weekly" ? "weekly" : "monthly";
      return new Response(JSON.stringify({
        error: `This is a ${got} code. Please enter it in the ${got} plan section, not the ${wanted} plan section.`,
      }), { status: 400, headers: corsHeaders });
    }

    // Atomically claim the coupon — only succeeds if it's still unused, so two
    // concurrent redemptions of the same code can't both go through.
    const { data: claimed, error: claimError } = await admin
      .from("coupon_codes")
      .update({
        is_used: true,
        used_by: user.id,
        used_at: new Date().toISOString(),
      })
      .eq("id", coupon.id)
      .eq("is_used", false)
      .select("id");

    if (claimError) throw claimError;
    if (!claimed || claimed.length === 0) {
      return new Response(JSON.stringify({ error: "This coupon has already been used." }), { status: 400, headers: corsHeaders });
    }

    const startDate = new Date();
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + (coupon.duration_days || 30));

    await admin.from("subscriptions").upsert({
      user_id: user.id,
      status: "active",
      start_date: startDate.toISOString(),
      end_date: endDate.toISOString(),
      coupon_code: coupon.code,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });

    return new Response(JSON.stringify({
      success: true,
      end_date: endDate.toISOString(),
      duration_days: coupon.duration_days || 30,
      plan_type: coupon.plan_type || "monthly",
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (e: any) {
    console.error("redeem-coupon error:", e);
    return new Response(JSON.stringify({ error: e.message || "Unknown error" }), { status: 500, headers: corsHeaders });
  }
});
