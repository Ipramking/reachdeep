import { useState, useEffect, useCallback, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Loader2, Copy, Check, Plus, ShieldAlert, RefreshCw, Trash2,
  Users, TrendingUp, BookOpen, Tag, DollarSign, Search,
  ChevronDown, BarChart3, Settings as SettingsIcon, ArrowUpRight,
  CircleCheck, CircleDot, Sparkles, Activity, Cpu, TrendingDown,
} from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { invokeFn } from "@/lib/invokeFn";
import { useAuth } from "@/contexts/AuthContext";
import { notify } from "@/lib/notify";
import AppLayout from "@/components/AppLayout";

const ADMIN_EMAILS = ["inioluwafrenzy@gmail.com", "inioluwasamuel.13pram@gmail.com"];
const isAdminEmail = (email?: string | null) =>
  ADMIN_EMAILS.some((e) => e.toLowerCase() === (email ?? "").toLowerCase());

interface CouponCode {
  id: string;
  code: string;
  duration_days: number;
  note: string | null;
  is_used: boolean;
  is_paid: boolean;
  used_at: string | null;
  created_at: string;
  used_by: string | null;
}

type Tab = "overview" | "codes" | "settings";
type CodeFilter = "all" | "active" | "used" | "paid" | "free";

/* ── helpers ─────────────────────────────────────────────────────────── */
const fmtRelative = (dateStr: string) => {
  const d = new Date(dateStr);
  const diff = Date.now() - d.getTime();
  const m = Math.floor(diff / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const days = Math.floor(h / 24);
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

const fmtCurrency = (n: number) => `₦${n.toLocaleString()}`;

/* ────────────────────────────────────────────────────────────────────── */
const Admin = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = isAdminEmail(user?.email);

  const [tab, setTab] = useState<Tab>("overview");

  // Generate code form
  const [planType, setPlanType] = useState<"weekly" | "monthly">("monthly");
  const [note, setNote] = useState("");
  const [isPaid, setIsPaid] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [newCode, setNewCode] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [generateOpen, setGenerateOpen] = useState(true);

  // Codes
  const [codes, setCodes] = useState<CouponCode[]>([]);
  const [loadingCodes, setLoadingCodes] = useState(true);
  const [codeFilter, setCodeFilter] = useState<CodeFilter>("all");
  const [search, setSearch] = useState("");

  // Danger zone
  const [purgeOpen, setPurgeOpen] = useState(false);
  const [purging, setPurging] = useState(false);

  // Analytics
  const [analytics, setAnalytics] = useState<any>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(true);

  const fetchAnalytics = useCallback(async () => {
    setLoadingAnalytics(true);
    try {
      const data = await invokeFn<any>("get-analytics", {});
      setAnalytics(data);
    } catch (e: any) {
      notify.error("Couldn't load analytics", { description: e.message });
    } finally {
      setLoadingAnalytics(false);
    }
  }, []);

  const fetchCodes = useCallback(async () => {
    setLoadingCodes(true);
    const { data, error } = await supabase
      .from("coupon_codes")
      .select("*")
      .order("created_at", { ascending: false });
    if (!error && data) setCodes(data as CouponCode[]);
    setLoadingCodes(false);
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    fetchAnalytics();
    fetchCodes();
  }, [isAdmin, fetchAnalytics, fetchCodes]);

  const handleGenerate = async () => {
    setGenerating(true);
    setNewCode(null);
    try {
      const result = await invokeFn<{ code: string }>("generate-coupon", {
        duration_days: planType === "weekly" ? 7 : 30,
        note: note.trim() || null,
        is_paid: isPaid,
      });
      setNewCode(result.code);
      setNote("");
      notify.success("Code generated!", { description: result.code });
      await Promise.all([fetchCodes(), fetchAnalytics()]);
    } catch (e: any) {
      notify.error("Failed to generate code", { description: e.message });
    } finally {
      setGenerating(false);
    }
  };

  const handlePurgeUsers = async () => {
    setPurging(true);
    try {
      const result = await invokeFn<{ deleted: number; total: number }>("purge-users", {});
      notify.success(`Deleted ${result.deleted} user${result.deleted !== 1 ? "s" : ""}`, {
        description: `${result.total - result.deleted} account(s) kept.`,
      });
      setPurgeOpen(false);
      fetchAnalytics();
    } catch (e: any) {
      notify.error("Purge failed", { description: e.message });
    } finally {
      setPurging(false);
    }
  };

  const copyCode = async (code: string) => {
    await navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  /* ── Filtered codes ── */
  const filteredCodes = useMemo(() => {
    return codes.filter((c) => {
      if (codeFilter === "active" && c.is_used) return false;
      if (codeFilter === "used"   && !c.is_used) return false;
      if (codeFilter === "paid"   && !c.is_paid) return false;
      if (codeFilter === "free"   && c.is_paid)  return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return c.code.toLowerCase().includes(q) || (c.note ?? "").toLowerCase().includes(q);
      }
      return true;
    });
  }, [codes, codeFilter, search]);

  /* ── Derived stats ── */
  const usedCount       = codes.filter((c) => c.is_used).length;
  const activeCount     = codes.length - usedCount;
  const paidCount       = codes.filter((c) => c.is_paid).length;
  const paidUsedCount   = codes.filter((c) => c.is_paid && c.is_used).length;
  const redemptionRate  = codes.length ? Math.round((usedCount / codes.length) * 100) : 0;
  const conversionRate  = analytics?.users.total
    ? Math.round((analytics.subscriptions.active / analytics.users.total) * 100)
    : 0;

  /* ── Access guard ── */
  if (!isAdmin) {
    return (
      <AppLayout>
        <div className="flex flex-col items-center justify-center h-full min-h-[60vh] text-center px-6">
          <ShieldAlert className="w-12 h-12 text-destructive/60 mb-3" />
          <h2 className="text-lg font-display font-bold text-foreground mb-1">Access Denied</h2>
          <p className="text-sm text-muted-foreground mb-4">This page is for admins only.</p>
          <Button onClick={() => navigate("/research")} className="gradient-primary text-primary-foreground">
            Go back
          </Button>
        </div>
      </AppLayout>
    );
  }

  /* ── Tab metadata ── */
  const tabs: { id: Tab; label: string; icon: any }[] = [
    { id: "overview", label: "Overview", icon: BarChart3 },
    { id: "codes",    label: "Codes",    icon: Tag },
    { id: "settings", label: "Settings", icon: SettingsIcon },
  ];

  return (
    <AppLayout>
      {/* Purge confirmation dialog */}
      <AlertDialog open={purgeOpen} onOpenChange={setPurgeOpen}>
        <AlertDialogContent className="glass border border-border/40 max-w-sm rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-display flex items-center gap-2">
              <Trash2 className="w-4 h-4 text-destructive" /> Delete all other users?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-muted-foreground leading-relaxed">
              This will permanently delete every account <strong>except</strong>{" "}
              <span className="text-foreground font-medium">{user?.email}</span>.
              This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row gap-2 sm:justify-start">
            <AlertDialogCancel className="flex-1 rounded-xl border-border/40 bg-secondary/50 text-sm h-10">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handlePurgeUsers}
              disabled={purging}
              className="flex-1 rounded-xl bg-destructive text-destructive-foreground text-sm h-10 hover:bg-destructive/90"
            >
              {purging ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Trash2 className="w-4 h-4 mr-1" />}
              {purging ? "Deleting…" : "Yes, delete all"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="px-4 md:px-8 pt-5 pb-12 max-w-3xl mx-auto w-full">

        {/* ── Header ─────────────────────────────────────────────────── */}
        <div className="flex items-start justify-between mb-5">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h1 className="text-xl font-display font-bold text-foreground">Admin</h1>
              <Badge className="text-[9px] h-4 border-neon-purple/30 text-neon-purple bg-neon-purple/10 hover:bg-neon-purple/15">
                <Sparkles className="w-2.5 h-2.5 mr-0.5" /> ADMIN
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Signed in as <span className="text-foreground/70 font-medium">{user?.email}</span>
            </p>
          </div>
          <button
            onClick={() => { fetchAnalytics(); fetchCodes(); }}
            disabled={loadingAnalytics || loadingCodes}
            className="text-muted-foreground hover:text-foreground transition-colors p-2 rounded-xl hover:bg-accent/30"
            aria-label="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loadingAnalytics || loadingCodes ? "animate-spin" : ""}`} />
          </button>
        </div>

        {/* ── Tabs ───────────────────────────────────────────────────── */}
        <div className="relative flex gap-1 p-1 mb-5 rounded-2xl bg-background/40 border border-border/30">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`relative flex-1 flex items-center justify-center gap-1.5 h-9 rounded-xl text-xs font-semibold transition-colors ${
                tab === id ? "text-foreground" : "text-muted-foreground hover:text-foreground/80"
              }`}
            >
              {tab === id && (
                <motion.div
                  layoutId="admin-tab-pill"
                  className="absolute inset-0 rounded-xl gradient-primary glow-purple"
                  transition={{ type: "spring", stiffness: 400, damping: 32 }}
                />
              )}
              <span className="relative flex items-center gap-1.5">
                <Icon className="w-3.5 h-3.5" /> {label}
              </span>
            </button>
          ))}
        </div>

        {/* ── Tab content ────────────────────────────────────────────── */}
        <AnimatePresence mode="wait">

          {/* ════════ OVERVIEW ════════ */}
          {tab === "overview" && (
            <motion.div
              key="overview"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="space-y-4"
            >
              {loadingAnalytics ? (
                <div className="flex items-center justify-center py-20 glass rounded-2xl">
                  <Loader2 className="w-5 h-5 animate-spin text-neon-purple" />
                </div>
              ) : analytics ? (
                <>
                  {/* Hero KPI: Revenue */}
                  <div className="glass rounded-2xl p-5 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-400/8 blur-3xl rounded-full pointer-events-none" />
                    <div className="relative">
                      <div className="flex items-center gap-1.5 mb-1">
                        <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                          Estimated Revenue
                        </span>
                      </div>
                      <p className="text-3xl font-display font-bold text-foreground">
                        {fmtCurrency(analytics.subscriptions.estimatedRevenue)}
                      </p>
                      <div className="flex items-center gap-3 mt-2 text-[11px] text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <CircleCheck className="w-3 h-3 text-emerald-400" />
                          {paidUsedCount} paid {paidUsedCount === 1 ? "code" : "codes"} redeemed
                        </span>
                        <span>·</span>
                        <span>{paidCount} marked paid</span>
                      </div>
                    </div>
                  </div>

                  {/* AI cost / gross margin */}
                  {analytics.ai && (
                    <div className="glass rounded-2xl p-4 relative overflow-hidden">
                      <div className="absolute top-0 right-0 w-32 h-32 bg-amber-400/8 blur-3xl rounded-full pointer-events-none" />
                      <div className="relative">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-1.5">
                            <Cpu className="w-3.5 h-3.5 text-amber-400" />
                            <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                              AI cost &amp; margin
                            </span>
                          </div>
                          <span className="text-[10px] text-muted-foreground/70">
                            @ ₦{analytics.ai.ngn_per_usd}/USD
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-3 mb-3">
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-0.5">Total spend</p>
                            <p className="text-xl font-display font-bold text-foreground leading-none">
                              {fmtCurrency(analytics.ai.cost_ngn_total)}
                            </p>
                            <p className="text-[10px] text-muted-foreground/70 mt-0.5">
                              ${analytics.ai.all.cost_usd.toFixed(2)} · {(analytics.ai.all.input_tokens + analytics.ai.all.output_tokens).toLocaleString()} tokens
                            </p>
                          </div>
                          <div>
                            <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-0.5">Gross margin</p>
                            <p className={`text-xl font-display font-bold leading-none ${
                              analytics.ai.gross_margin_ngn >= 0 ? "text-emerald-400" : "text-destructive"
                            }`}>
                              {fmtCurrency(analytics.ai.gross_margin_ngn)}
                              {analytics.ai.gross_margin_pct !== null && (
                                <span className="text-xs font-normal text-muted-foreground ml-1">
                                  ({analytics.ai.gross_margin_pct}%)
                                </span>
                              )}
                            </p>
                            <p className="text-[10px] text-muted-foreground/70 mt-0.5">
                              Revenue − AI cost
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-[10px]">
                          {[
                            { label: "Today",  cost: 0, tokens: 0, rows: 0 },
                            { label: "Week",   cost: analytics.ai.week.cost_usd,  tokens: analytics.ai.week.input_tokens  + analytics.ai.week.output_tokens,  rows: analytics.ai.week.count  },
                            { label: "Month",  cost: analytics.ai.month.cost_usd, tokens: analytics.ai.month.input_tokens + analytics.ai.month.output_tokens, rows: analytics.ai.month.count },
                          ]
                            .filter((s) => s.label !== "Today")
                            .map((s) => (
                              <div key={s.label} className="rounded-xl bg-background/40 border border-border/30 p-2 text-center col-span-1">
                                <p className="uppercase tracking-wider text-muted-foreground mb-0.5">{s.label}</p>
                                <p className="text-foreground font-semibold">${s.cost.toFixed(2)}</p>
                                <p className="text-muted-foreground/70">{s.tokens.toLocaleString()} tok · {s.rows} runs</p>
                              </div>
                            ))}
                          <div className="rounded-xl bg-background/40 border border-border/30 p-2 text-center">
                            <p className="uppercase tracking-wider text-muted-foreground mb-0.5">Avg / run</p>
                            <p className="text-foreground font-semibold">
                              ${analytics.ai.all.count > 0
                                ? (analytics.ai.all.cost_usd / analytics.ai.all.count).toFixed(3)
                                : "0.000"}
                            </p>
                            <p className="text-muted-foreground/70">{analytics.ai.all.count} total runs</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Two hero stats: Users + Active subs */}
                  <div className="grid grid-cols-2 gap-3">
                    <KpiCard
                      icon={Users}
                      label="Total Users"
                      value={analytics.users.total}
                      sub={`+${analytics.users.signupsThisMonth} this month`}
                      tone="blue"
                    />
                    <KpiCard
                      icon={Activity}
                      label="Active Subscribers"
                      value={analytics.subscriptions.active}
                      sub={`${conversionRate}% conversion`}
                      tone="purple"
                    />
                  </div>

                  {/* Signup velocity */}
                  <SectionCard title="Signup velocity" icon={TrendingUp}>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { label: "Today",  value: analytics.users.signupsToday     },
                        { label: "Week",   value: analytics.users.signupsThisWeek  },
                        { label: "Month",  value: analytics.users.signupsThisMonth },
                      ].map(({ label, value }) => (
                        <div key={label} className="rounded-xl p-3 bg-background/40 border border-border/30 text-center">
                          <p className="text-2xl font-display font-bold text-foreground leading-none mb-1">{value}</p>
                          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
                        </div>
                      ))}
                    </div>
                  </SectionCard>

                  {/* Subscription breakdown */}
                  <SectionCard title="Subscriptions breakdown" icon={Tag}>
                    <div className="space-y-2.5">
                      <SubBar
                        label="Weekly plans"
                        value={analytics.subscriptions.weekly}
                        total={Math.max(analytics.subscriptions.active, 1)}
                        color="bg-neon-cyan"
                      />
                      <SubBar
                        label="Monthly plans"
                        value={analytics.subscriptions.monthly}
                        total={Math.max(analytics.subscriptions.active, 1)}
                        color="bg-neon-purple"
                      />
                    </div>
                    <div className="flex items-center justify-between mt-3 pt-3 border-t border-border/20 text-[11px]">
                      <span className="text-muted-foreground">New this month</span>
                      <span className="font-semibold text-foreground">+{analytics.subscriptions.newThisMonth}</span>
                    </div>
                  </SectionCard>

                  {/* Research */}
                  <SectionCard title="Research activity" icon={BookOpen}>
                    <div className="grid grid-cols-3 gap-2 mb-3">
                      <MiniStat label="Total"   value={analytics.research.total}     />
                      <MiniStat label="Week"    value={analytics.research.thisWeek}  />
                      <MiniStat label="Month"   value={analytics.research.thisMonth} />
                    </div>
                    {analytics.research.recent.length > 0 && (
                      <div className="space-y-1">
                        <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1.5">Recent topics</p>
                        {analytics.research.recent.slice(0, 5).map((r: any, i: number) => (
                          <div key={i} className="flex items-center justify-between gap-2 text-xs py-1.5 border-b border-border/10 last:border-0">
                            <span className="text-foreground/90 truncate flex-1">{r.topic}</span>
                            <span className="text-[10px] text-muted-foreground shrink-0">{fmtRelative(r.created_at)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </SectionCard>

                  {/* Recent signups */}
                  {analytics.users.recent.length > 0 && (
                    <SectionCard title="Recent signups" icon={Users}>
                      <div className="space-y-1.5">
                        {analytics.users.recent.slice(0, 8).map((u: any, i: number) => (
                          <div key={i} className="flex items-center justify-between gap-2 py-1.5 border-b border-border/10 last:border-0">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="w-7 h-7 rounded-full gradient-primary flex items-center justify-center shrink-0 text-[10px] font-bold text-primary-foreground">
                                {(u.email[0] || "?").toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs text-foreground truncate">{u.email}</p>
                                <p className="text-[10px] text-muted-foreground">{u.provider}</p>
                              </div>
                            </div>
                            <span className="text-[10px] text-muted-foreground shrink-0">{fmtRelative(u.created_at)}</span>
                          </div>
                        ))}
                      </div>
                    </SectionCard>
                  )}
                </>
              ) : (
                <div className="text-center py-12 glass rounded-2xl text-sm text-muted-foreground">
                  No analytics data yet
                </div>
              )}
            </motion.div>
          )}

          {/* ════════ CODES ════════ */}
          {tab === "codes" && (
            <motion.div
              key="codes"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="space-y-4"
            >
              {/* Stats strip */}
              <div className="grid grid-cols-4 gap-2">
                <MiniStat label="Total"  value={codes.length} />
                <MiniStat label="Active" value={activeCount}  tone="emerald" />
                <MiniStat label="Used"   value={usedCount}    tone="muted"   />
                <MiniStat label="Paid"   value={paidCount}    tone="amber"   />
              </div>

              {/* Redemption rate bar */}
              {codes.length > 0 && (
                <div className="glass rounded-2xl p-3.5">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
                      Redemption rate
                    </span>
                    <span className="text-xs font-semibold text-foreground">{redemptionRate}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-background/60 overflow-hidden">
                    <motion.div
                      className="h-full gradient-primary"
                      initial={{ width: 0 }}
                      animate={{ width: `${redemptionRate}%` }}
                      transition={{ duration: 0.6, ease: "easeOut" }}
                    />
                  </div>
                </div>
              )}

              {/* Generate code (collapsible) */}
              <div className="glass rounded-2xl overflow-hidden">
                <button
                  onClick={() => setGenerateOpen((o) => !o)}
                  className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-accent/10 transition-colors"
                >
                  <span className="text-sm font-display font-semibold text-foreground flex items-center gap-2">
                    <Plus className="w-4 h-4 text-neon-purple" /> Generate new code
                  </span>
                  <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${generateOpen ? "rotate-180" : ""}`} />
                </button>
                <AnimatePresence initial={false}>
                  {generateOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="px-4 pb-4 space-y-3.5 border-t border-border/20 pt-4">
                        <div className="space-y-1.5">
                          <Label className="text-xs text-muted-foreground">Plan type</Label>
                          <div className="flex gap-2">
                            {(["weekly", "monthly"] as const).map((p) => (
                              <button
                                key={p}
                                onClick={() => setPlanType(p)}
                                className={`flex-1 h-10 rounded-xl text-sm font-semibold border transition-all ${
                                  planType === p
                                    ? "gradient-primary text-primary-foreground border-transparent glow-purple"
                                    : "bg-background/50 border-border/50 text-muted-foreground hover:text-foreground"
                                }`}
                              >
                                {p === "weekly" ? "Weekly · 7 days" : "Monthly · 30 days"}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <Label className="text-xs text-muted-foreground">Note (optional)</Label>
                          <Input
                            placeholder="e.g. John Doe"
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            className="bg-background/50 border-border/50 focus:border-neon-purple/50 h-10 text-sm"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => setIsPaid((v) => !v)}
                          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border transition-all text-left ${
                            isPaid
                              ? "bg-emerald-500/8 border-emerald-500/30"
                              : "bg-background/40 border-border/40"
                          }`}
                        >
                          <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-colors ${
                            isPaid ? "bg-emerald-500 border-emerald-500" : "border-border/60 bg-background"
                          }`}>
                            {isPaid && <Check className="w-3 h-3 text-white" />}
                          </div>
                          <div>
                            <p className={`text-sm font-semibold ${isPaid ? "text-emerald-400" : "text-muted-foreground"}`}>
                              Count towards revenue
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {isPaid
                                ? "Paid code — appears in revenue estimate"
                                : "Free / gifted — excluded from revenue"}
                            </p>
                          </div>
                        </button>

                        <Button
                          onClick={handleGenerate}
                          disabled={generating}
                          className="w-full gradient-primary text-primary-foreground glow-purple h-10 text-sm font-semibold"
                        >
                          {generating ? (
                            <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Generating…</>
                          ) : (
                            <><Plus className="w-4 h-4 mr-2" /> Generate Code</>
                          )}
                        </Button>

                        {newCode && (
                          <motion.div
                            initial={{ opacity: 0, scale: 0.96 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="flex items-center justify-between gap-3 p-3 rounded-xl bg-neon-purple/10 border border-neon-purple/25"
                          >
                            <span className="font-mono text-sm font-bold text-neon-purple tracking-widest">{newCode}</span>
                            <button
                              onClick={() => copyCode(newCode)}
                              className="shrink-0 p-2 rounded-lg text-neon-purple hover:bg-neon-purple/20 transition-colors"
                            >
                              {copiedCode === newCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                            </button>
                          </motion.div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Search + filters */}
              <div className="space-y-2">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search by code or note…"
                    className="pl-9 bg-background/40 border-border/40 h-9 text-xs"
                  />
                </div>
                <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 [&::-webkit-scrollbar]:hidden">
                  {(["all", "active", "used", "paid", "free"] as CodeFilter[]).map((f) => (
                    <button
                      key={f}
                      onClick={() => setCodeFilter(f)}
                      className={`shrink-0 h-7 px-3 rounded-full text-[11px] font-semibold capitalize transition-colors ${
                        codeFilter === f
                          ? "gradient-primary text-primary-foreground"
                          : "bg-background/40 border border-border/30 text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {f} {f !== "all" && (
                        <span className="ml-1 opacity-70">
                          {f === "active" ? activeCount
                            : f === "used"   ? usedCount
                            : f === "paid"   ? paidCount
                            : codes.length - paidCount}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Code list */}
              <div className="glass rounded-2xl overflow-hidden">
                {loadingCodes ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="w-5 h-5 animate-spin text-neon-purple" />
                  </div>
                ) : filteredCodes.length === 0 ? (
                  <div className="text-center py-12 px-6 text-sm text-muted-foreground">
                    {search ? "No codes match your search." : "No codes yet."}
                  </div>
                ) : (
                  <div className="divide-y divide-border/20">
                    {filteredCodes.map((coupon) => (
                      <div key={coupon.id} className="flex items-center gap-3 px-4 py-3 hover:bg-accent/5 transition-colors">
                        <div className={`w-1.5 self-stretch rounded-full ${
                          coupon.is_used ? "bg-muted-foreground/30" : "bg-emerald-400"
                        }`} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                            <span className="font-mono text-xs font-bold text-foreground tracking-wider">{coupon.code}</span>
                            <Badge
                              variant="outline"
                              className={`text-[9px] h-4 ${
                                coupon.is_paid
                                  ? "border-emerald-500/40 text-emerald-400 bg-emerald-500/8"
                                  : "border-amber-500/30 text-amber-400 bg-amber-500/5"
                              }`}
                            >
                              {coupon.is_paid ? "paid" : "free"}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground flex-wrap">
                            <span>{coupon.duration_days <= 7 ? "Weekly" : "Monthly"}</span>
                            {coupon.note && <><span>·</span><span className="truncate max-w-[120px]">{coupon.note}</span></>}
                            <span>·</span>
                            <span>
                              {coupon.is_used
                                ? `used ${fmtRelative(coupon.used_at!)}`
                                : `created ${fmtRelative(coupon.created_at)}`}
                            </span>
                          </div>
                        </div>
                        {!coupon.is_used && (
                          <button
                            onClick={() => copyCode(coupon.code)}
                            className="shrink-0 p-1.5 rounded-lg text-muted-foreground hover:text-neon-purple hover:bg-neon-purple/10 transition-colors"
                          >
                            {copiedCode === coupon.code ? <Check className="w-3.5 h-3.5 text-neon-purple" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* ════════ SETTINGS ════════ */}
          {tab === "settings" && (
            <motion.div
              key="settings"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="space-y-4"
            >
              {/* About admin */}
              <div className="glass rounded-2xl p-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl gradient-primary flex items-center justify-center shrink-0 glow-purple">
                    <Sparkles className="w-5 h-5 text-primary-foreground" />
                  </div>
                  <div>
                    <p className="text-sm font-display font-semibold text-foreground mb-0.5">Admin privileges</p>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      Your account has unlimited research, chat, and access to this dashboard. Admin emails are configured in code.
                    </p>
                  </div>
                </div>
              </div>

              {/* Quick links */}
              <div className="glass rounded-2xl divide-y divide-border/20">
                <button
                  onClick={() => navigate("/research")}
                  className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-accent/10 transition-colors text-left"
                >
                  <span className="text-sm text-foreground">Open research</span>
                  <ArrowUpRight className="w-4 h-4 text-muted-foreground" />
                </button>
                <button
                  onClick={() => navigate("/settings")}
                  className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-accent/10 transition-colors text-left"
                >
                  <span className="text-sm text-foreground">User settings</span>
                  <ArrowUpRight className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>

              {/* Danger zone */}
              <div className="rounded-2xl p-4 bg-destructive/5 border border-destructive/20">
                <div className="flex items-center gap-2 mb-1">
                  <ShieldAlert className="w-4 h-4 text-destructive" />
                  <h2 className="text-sm font-display font-semibold text-destructive">Danger zone</h2>
                </div>
                <p className="text-xs text-muted-foreground mb-3 leading-relaxed">
                  Permanently delete every user account except yours. This cannot be undone.
                </p>
                <Button
                  onClick={() => setPurgeOpen(true)}
                  variant="outline"
                  className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive h-9 text-sm gap-2 rounded-xl w-full"
                >
                  <Trash2 className="w-4 h-4" /> Delete all other users
                </Button>
              </div>
            </motion.div>
          )}

        </AnimatePresence>
      </div>
    </AppLayout>
  );
};

/* ── Sub-components ──────────────────────────────────────────────────── */

interface KpiCardProps {
  icon: any;
  label: string;
  value: number | string;
  sub?: string;
  tone?: "blue" | "purple" | "emerald" | "cyan";
}
function KpiCard({ icon: Icon, label, value, sub, tone = "blue" }: KpiCardProps) {
  const tones: Record<string, { fg: string; bg: string; glow: string }> = {
    blue:    { fg: "text-neon-blue",   bg: "bg-neon-blue/10",   glow: "bg-neon-blue/8"   },
    purple:  { fg: "text-neon-purple", bg: "bg-neon-purple/10", glow: "bg-neon-purple/8" },
    emerald: { fg: "text-emerald-400", bg: "bg-emerald-400/10", glow: "bg-emerald-400/8" },
    cyan:    { fg: "text-neon-cyan",   bg: "bg-neon-cyan/10",   glow: "bg-neon-cyan/8"   },
  };
  const t = tones[tone];
  return (
    <div className="glass rounded-2xl p-4 relative overflow-hidden">
      <div className={`absolute -top-6 -right-6 w-24 h-24 ${t.glow} blur-3xl rounded-full pointer-events-none`} />
      <div className="relative">
        <div className={`w-9 h-9 rounded-xl ${t.bg} flex items-center justify-center mb-2.5`}>
          <Icon className={`w-4 h-4 ${t.fg}`} />
        </div>
        <p className="text-2xl font-display font-bold text-foreground leading-none">{value}</p>
        <p className="text-[10px] uppercase tracking-wider text-muted-foreground mt-1.5">{label}</p>
        {sub && <p className="text-[10px] text-muted-foreground/80 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

interface SectionCardProps {
  title: string;
  icon: any;
  children: React.ReactNode;
}
function SectionCard({ title, icon: Icon, children }: SectionCardProps) {
  return (
    <div className="glass rounded-2xl overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-border/20">
        <Icon className="w-3.5 h-3.5 text-neon-purple" />
        <h2 className="text-xs font-display font-semibold text-foreground">{title}</h2>
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

interface MiniStatProps {
  label: string;
  value: number | string;
  tone?: "default" | "emerald" | "amber" | "muted";
}
function MiniStat({ label, value, tone = "default" }: MiniStatProps) {
  const tones: Record<string, string> = {
    default: "text-foreground",
    emerald: "text-emerald-400",
    amber:   "text-amber-400",
    muted:   "text-muted-foreground",
  };
  return (
    <div className="rounded-xl p-2.5 bg-background/40 border border-border/30 text-center">
      <p className={`text-lg font-display font-bold leading-none ${tones[tone]}`}>{value}</p>
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground mt-1">{label}</p>
    </div>
  );
}

interface SubBarProps {
  label: string;
  value: number;
  total: number;
  color: string;
}
function SubBar({ label, value, total, color }: SubBarProps) {
  const pct = Math.round((value / total) * 100);
  return (
    <div>
      <div className="flex items-center justify-between mb-1 text-xs">
        <span className="text-muted-foreground flex items-center gap-1.5">
          <CircleDot className="w-2.5 h-2.5" /> {label}
        </span>
        <span className="text-foreground font-semibold">{value} <span className="text-muted-foreground font-normal">({pct}%)</span></span>
      </div>
      <div className="h-1.5 rounded-full bg-background/60 overflow-hidden">
        <motion.div
          className={`h-full ${color}`}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.5 }}
        />
      </div>
    </div>
  );
}

export default Admin;
