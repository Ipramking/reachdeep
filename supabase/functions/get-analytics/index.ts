import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const ADMIN_EMAILS = ["inioluwafrenzy@gmail.com", "inioluwasamuel.13pram@gmail.com"];

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });

    const SUPABASE_URL             = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY        = Deno.env.get("SUPABASE_ANON_KEY")!;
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

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const startOfWeek  = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();

    // ── Users (via auth admin API) ──────────────────────────────────────────
    const { data: userList, error: userListErr } = await admin.auth.admin.listUsers({ perPage: 1000 });
    if (userListErr) throw userListErr;

    const allUsers = userList.users;
    const totalUsers        = allUsers.length;
    const signupsToday      = allUsers.filter(u => u.created_at >= startOfToday).length;
    const signupsThisWeek   = allUsers.filter(u => u.created_at >= startOfWeek).length;
    const signupsThisMonth  = allUsers.filter(u => u.created_at >= startOfMonth).length;

    // Recent signups (last 10, newest first)
    const recentSignups = allUsers
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 10)
      .map(u => ({
        email: u.email || "—",
        created_at: u.created_at,
        provider: u.app_metadata?.provider || "email",
      }));

    // ── Subscriptions ───────────────────────────────────────────────────────
    const { data: subs } = await admin.from("subscriptions").select("*");
    const activeSubs   = (subs || []).filter(s => s.status === "active" && s.end_date && new Date(s.end_date) > now);
    const weeklySubs   = activeSubs.filter(s => {
      const days = Math.round((new Date(s.end_date).getTime() - new Date(s.start_date).getTime()) / 86_400_000);
      return days <= 9;
    });
    const monthlySubs  = activeSubs.filter(s => {
      const days = Math.round((new Date(s.end_date).getTime() - new Date(s.start_date).getTime()) / 86_400_000);
      return days > 9;
    });
    const newSubsThisMonth = (subs || []).filter(s => s.created_at >= startOfMonth).length;

    // ── Coupons ─────────────────────────────────────────────────────────────
    const { data: coupons } = await admin
      .from("coupon_codes")
      .select("is_used, duration_days, is_paid");
    const totalCoupons    = (coupons || []).length;
    const usedCoupons     = (coupons || []).filter(c => c.is_used).length;
    const paidUsedCoupons = (coupons || []).filter(c => c.is_used && c.is_paid);

    // Revenue = only codes explicitly marked is_paid=true that were redeemed
    // (free/gifted codes with is_paid=false are excluded)
    const estimatedRevenue = paidUsedCoupons.reduce((sum: number, c: any) => {
      return sum + (c.duration_days <= 9 ? 500 : 1500);
    }, 0);

    // ── Research Sessions ───────────────────────────────────────────────────
    const { count: totalSessions } = await admin
      .from("research_sessions")
      .select("*", { count: "exact", head: true });

    const { count: sessionsThisWeek } = await admin
      .from("research_sessions")
      .select("*", { count: "exact", head: true })
      .gte("created_at", startOfWeek);

    const { count: sessionsThisMonth } = await admin
      .from("research_sessions")
      .select("*", { count: "exact", head: true })
      .gte("created_at", startOfMonth);

    // Recent research (last 8)
    const { data: recentResearch } = await admin
      .from("research_sessions")
      .select("topic, created_at, user_id")
      .order("created_at", { ascending: false })
      .limit(8);

    // ── Token usage / AI cost ───────────────────────────────────────────────
    // Sum across all sessions; use head=false to receive rows.
    const sumWindow = async (since?: string) => {
      let q = admin.from("research_sessions").select("input_tokens, output_tokens, cost_usd");
      if (since) q = q.gte("created_at", since);
      const { data, error } = await q;
      if (error) return { input_tokens: 0, output_tokens: 0, cost_usd: 0, count: 0 };
      const rows = data || [];
      return {
        input_tokens:  rows.reduce((s, r: any) => s + (r.input_tokens  ?? 0), 0),
        output_tokens: rows.reduce((s, r: any) => s + (r.output_tokens ?? 0), 0),
        cost_usd:      rows.reduce((s, r: any) => s + Number(r.cost_usd ?? 0), 0),
        count: rows.length,
      };
    };
    const aiAll   = await sumWindow();
    const aiMonth = await sumWindow(startOfMonth);
    const aiWeek  = await sumWindow(startOfWeek);

    // Gross-margin estimate (revenue minus AI cost) — assumes ₦/USD ≈ 1500 unless overridden.
    const NGN_PER_USD = Number(Deno.env.get("NGN_PER_USD") || "1500");
    const aiCostNgn = Math.round(aiAll.cost_usd * NGN_PER_USD);
    const grossMargin = estimatedRevenue - aiCostNgn;
    const grossMarginPct = estimatedRevenue > 0
      ? Math.round((grossMargin / estimatedRevenue) * 100)
      : null;

    return new Response(JSON.stringify({
      users: {
        total: totalUsers,
        signupsToday,
        signupsThisWeek,
        signupsThisMonth,
        recent: recentSignups,
      },
      subscriptions: {
        active: activeSubs.length,
        weekly: weeklySubs.length,
        monthly: monthlySubs.length,
        newThisMonth: newSubsThisMonth,
        estimatedRevenue,
      },
      research: {
        total: totalSessions ?? 0,
        thisWeek: sessionsThisWeek ?? 0,
        thisMonth: sessionsThisMonth ?? 0,
        recent: recentResearch || [],
      },
      coupons: {
        total: totalCoupons,
        used: usedCoupons,
        available: totalCoupons - usedCoupons,
        paidRedeemed: paidUsedCoupons.length,
      },
      ai: {
        all:   aiAll,
        month: aiMonth,
        week:  aiWeek,
        cost_ngn_total: aiCostNgn,
        ngn_per_usd: NGN_PER_USD,
        gross_margin_ngn: grossMargin,
        gross_margin_pct: grossMarginPct,
      },
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (e: any) {
    console.error("get-analytics error:", e);
    return new Response(JSON.stringify({ error: e.message || "Unknown error" }), { status: 500, headers: corsHeaders });
  }
});
