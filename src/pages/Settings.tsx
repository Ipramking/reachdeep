import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  LogOut, Save, Loader2, User, Mail, Zap, Lock,
  Trash2, AlertTriangle, Check, MessageCircle, ChevronDown, ChevronUp, Bell,
  CalendarDays, BarChart2, Clock, TrendingUp,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { useNotifications } from "@/hooks/useNotifications";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { notify } from "@/lib/notify";
import AppLayout from "@/components/AppLayout";
import { useAccess, FREE_LIMITS } from "@/hooks/useAccess";
import { invokeFn } from "@/lib/invokeFn";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const WHATSAPP_NUMBER = "2348145997956";

const PLAN_CONFIG = {
  weekly: { label: "Weekly", price: "₦500", days: 7, priceNum: 500 },
  monthly: { label: "Monthly", price: "₦1,500", days: 30, priceNum: 1500 },
} as const;

const PLAN_BENEFITS = [
  "Unlimited research reports",
  "Unlimited chat follow-ups",
  "Unlimited research follow-ups",
  "Unlimited downloads & exports",
  "Unlimited share links",
];

const Settings = () => {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  // Profile
  const [displayName, setDisplayName] = useState("");
  const [savedDisplayName, setSavedDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);

  // Plan section
  const [planExpanded, setPlanExpanded] = useState(false);
  const [weeklyCode, setWeeklyCode] = useState("");
  const [monthlyCode, setMonthlyCode] = useState("");
  const [redeemingWeekly, setRedeemingWeekly] = useState(false);
  const [redeemingMonthly, setRedeemingMonthly] = useState(false);
  const [weeklySuccess, setWeeklySuccess] = useState(false);
  const [monthlySuccess, setMonthlySuccess] = useState(false);

  // Delete
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const { isSubscribed, subscriptionEnd, planType, usage, loading: accessLoading, refresh: refreshAccess } = useAccess();
  const [totalSessions, setTotalSessions] = useState<number | null>(null);
  const [monthSessions, setMonthSessions] = useState<number | null>(null);
  const { supported: notifSupported, hasPermission: notifGranted, isDenied: notifDenied, requestPermission } = useNotifications();

  // ── Fetch session counts ──────────────────────────────────────────────────
  useEffect(() => {
    if (!user) return;
    // Total sessions
    supabase
      .from("research_sessions")
      .select("*", { count: "exact", head: true })
      .eq("user_id", user.id)
      .then(({ count }) => setTotalSessions(count ?? 0));
    // Sessions this month
    const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
    supabase
      .from("research_sessions")
      .select("*", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("created_at", startOfMonth)
      .then(({ count }) => setMonthSessions(count ?? 0));
  }, [user]);

  useEffect(() => {
    if (!user) return;
    setEmail(user.email ?? "");
    const metaName = user.user_metadata?.display_name;
    if (metaName) {
      setDisplayName(metaName);
      setSavedDisplayName(metaName);
      return;
    }
    supabase
      .from("profiles")
      .select("display_name")
      .eq("user_id", user.id)
      .single()
      .then(({ data }) => {
        if (data?.display_name) {
          setDisplayName(data.display_name);
          setSavedDisplayName(data.display_name);
        }
      });
  }, [user]);

  const isDirty = displayName !== savedDisplayName;

  const handleSave = async () => {
    if (!user || !isDirty) return;
    setSaving(true);
    try {
      // Update profiles table
      await supabase.from("profiles").update({ display_name: displayName }).eq("user_id", user.id);
      // Also update auth metadata so sidebar reflects the change instantly
      await supabase.auth.updateUser({ data: { display_name: displayName } });
      setSavedDisplayName(displayName);
      notify.success("Username updated");
    } catch (e: any) {
      notify.error("Couldn't save username", { description: e.message });
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await signOut();
    navigate("/login");
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      await invokeFn("delete-account");
      await signOut();
      navigate("/");
      notify.info("Account deleted", { description: "Your account has been permanently deleted." });
    } catch (e: any) {
      notify.error("Failed to delete account", { description: e.message });
    } finally {
      setDeleting(false);
      setDeleteDialogOpen(false);
    }
  };

  const handleRedeem = async (planKey: "weekly" | "monthly") => {
    const code = planKey === "weekly" ? weeklyCode : monthlyCode;
    if (!code.trim()) return;
    const setRedeeming = planKey === "weekly" ? setRedeemingWeekly : setRedeemingMonthly;
    const setSuccess = planKey === "weekly" ? setWeeklySuccess : setMonthlySuccess;
    const setCode = planKey === "weekly" ? setWeeklyCode : setMonthlyCode;

    setRedeeming(true);
    try {
      const data = await invokeFn<{ end_date: string; plan_type: string }>("redeem-coupon", {
        code: code.trim(),
        expected_plan_type: planKey,
      });
      setSuccess(true);
      notify.success("Access unlocked!", {
        description: `${PLAN_CONFIG[planKey].label} plan active until ${new Date(data.end_date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.`,
      });
      setTimeout(async () => {
        setSuccess(false);
        setCode("");
        await refreshAccess();
        setPlanExpanded(false);
      }, 1500);
    } catch (e: any) {
      notify.warning("Code not accepted", { description: e.message });
    } finally {
      setRedeeming(false);
    }
  };

  const whatsappLink = (planKey: "weekly" | "monthly") => {
    const cfg = PLAN_CONFIG[planKey];
    const msg = encodeURIComponent(
      `Hi! I'd like to purchase a ${cfg.label} DeepDive access code for ${cfg.price}. My email is ${user?.email ?? ""}. Please send me an access code.`
    );
    return `https://wa.me/${WHATSAPP_NUMBER}?text=${msg}`;
  };

  return (
    <AppLayout>
      <div className="px-5 md:px-8 pt-6 pb-8 max-w-2xl mx-auto w-full">
        <h1 className="text-xl font-display font-bold text-foreground mb-1">Settings</h1>
        <p className="text-xs text-muted-foreground mb-5">Manage your account</p>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">

          {/* ── My Plan card ── */}
          {!accessLoading && (
            <div className="glass rounded-2xl overflow-hidden relative">
              {/* Glow blob */}
              <div className="absolute top-0 right-0 w-40 h-40 bg-neon-purple/8 blur-3xl rounded-full pointer-events-none" />
              <div className="relative p-4">
                {/* Header row */}
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <div className="flex items-center gap-2 mb-0.5">
                      {isSubscribed
                        ? <Zap className="w-4 h-4 text-neon-purple" />
                        : <Lock className="w-4 h-4 text-muted-foreground" />}
                      <span className="text-sm font-display font-bold text-foreground">
                        {isSubscribed
                          ? planType === "weekly" ? "Weekly Plan" : "Monthly Plan"
                          : "Free Trial"}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">{user?.email}</p>
                  </div>
                  {isSubscribed && subscriptionEnd && (
                    <div className="text-right">
                      <p className="text-2xl font-display font-bold text-neon-purple leading-none">
                        {Math.max(0, Math.ceil((subscriptionEnd.getTime() - Date.now()) / 86_400_000))}
                      </p>
                      <p className="text-[10px] text-muted-foreground">days left</p>
                    </div>
                  )}
                </div>

                {/* Stats row */}
                <div className="grid grid-cols-3 gap-2 mb-4">
                  <div className="rounded-xl bg-background/40 border border-border/30 p-2.5 text-center">
                    <p className="text-lg font-display font-bold text-foreground leading-none">
                      {totalSessions ?? "—"}
                    </p>
                    <p className="text-[10px] text-muted-foreground mt-1 flex items-center justify-center gap-0.5">
                      <BarChart2 className="w-2.5 h-2.5" /> Total
                    </p>
                  </div>
                  <div className="rounded-xl bg-background/40 border border-border/30 p-2.5 text-center">
                    <p className="text-lg font-display font-bold text-foreground leading-none">
                      {monthSessions ?? "—"}
                    </p>
                    <p className="text-[10px] text-muted-foreground mt-1 flex items-center justify-center gap-0.5">
                      <TrendingUp className="w-2.5 h-2.5" /> Month
                    </p>
                  </div>
                  <div className="rounded-xl bg-background/40 border border-border/30 p-2.5 text-center">
                    <p className="text-lg font-display font-bold text-foreground leading-none">
                      {isSubscribed ? "∞" : usage.researches_used}
                    </p>
                    <p className="text-[10px] text-muted-foreground mt-1 flex items-center justify-center gap-0.5">
                      <Clock className="w-2.5 h-2.5" /> Used
                    </p>
                  </div>
                </div>

                {/* Expiry / renewal row */}
                {isSubscribed && subscriptionEnd && (
                  <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-neon-purple/8 border border-neon-purple/20">
                    <CalendarDays className="w-3.5 h-3.5 text-neon-purple shrink-0" />
                    <p className="text-xs text-muted-foreground flex-1">
                      Plan expires{" "}
                      <span className="text-foreground font-semibold">
                        {subscriptionEnd.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
                      </span>
                    </p>
                  </div>
                )}

                {!isSubscribed && (
                  <button
                    onClick={() => setPlanExpanded(true)}
                    className="w-full h-9 rounded-xl gradient-primary text-primary-foreground text-xs font-semibold glow-purple"
                  >
                    Upgrade to unlock unlimited access
                  </button>
                )}
              </div>
            </div>
          )}

          {/* ── Notifications card ── */}
          {notifSupported && (
            <div className="glass rounded-2xl p-4">
              <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3 flex items-center gap-1.5">
                <Bell className="w-3 h-3" /> Notifications
              </h2>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-foreground">
                    Research complete alerts
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {notifDenied
                      ? "Blocked — enable in browser settings"
                      : notifGranted
                      ? "You'll be notified when research finishes"
                      : "Get notified when your report is ready"}
                  </p>
                </div>
                {notifDenied ? (
                  <Bell className="w-4 h-4 text-muted-foreground/40" />
                ) : (
                  <Switch
                    checked={notifGranted}
                    onCheckedChange={async (on) => {
                      if (on) {
                        const granted = await requestPermission();
                        if (!granted) notify.warning("Notifications blocked", { description: "Check your browser or phone settings." });
                      }
                    }}
                    disabled={notifDenied}
                    aria-label="Toggle research notifications"
                  />
                )}
              </div>
            </div>
          )}

          {/* ── Profile card ── */}
          <div className="glass rounded-2xl p-4 space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <User className="w-3 h-3" /> Username
                </Label>
                <AnimatePresence>
                  {isDirty && (
                    <motion.span
                      initial={{ opacity: 0, x: 6 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 6 }}
                      className="text-[10px] text-amber-500 font-medium flex items-center gap-1"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block" />
                      Unsaved
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
              <Input
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Enter a username"
                className="bg-background/50 border-border/50 focus:border-neon-purple/50 h-10 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Mail className="w-3 h-3" /> Email
              </Label>
              <Input type="email" value={email} disabled className="bg-background/50 border-border/50 text-muted-foreground h-10 text-sm" />
            </div>

            <Button
              onClick={handleSave}
              disabled={saving || !isDirty}
              className="w-full gradient-primary text-primary-foreground glow-purple h-10 text-sm font-display font-semibold disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Save className="w-4 h-4 mr-1.5" />}
              {isDirty ? "Save changes" : "Saved"}
            </Button>
          </div>

          {/* ── Plan card ── */}
          {!accessLoading && (
            <div className="glass rounded-2xl overflow-hidden">
              {/* Current plan header — always visible */}
              <button
                onClick={() => setPlanExpanded((p) => !p)}
                className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-accent/10 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  {isSubscribed ? <Zap className="w-4 h-4 text-neon-purple" /> : <Lock className="w-4 h-4 text-muted-foreground" />}
                  <div className="text-left">
                    <p className="text-sm font-semibold text-foreground leading-tight">
                      {isSubscribed
                        ? planType === "weekly" ? "Weekly Plan" : "Monthly Plan"
                        : "Free Trial"}
                    </p>
                    {isSubscribed && subscriptionEnd ? (
                      <p className="text-[11px] text-muted-foreground">
                        Expires {subscriptionEnd.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                      </p>
                    ) : (
                      <p className="text-[11px] text-muted-foreground">Tap to upgrade</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className={isSubscribed
                    ? "border-neon-purple/30 text-neon-purple bg-neon-purple/5 text-[10px]"
                    : "border-muted/30 text-muted-foreground text-[10px]"}>
                    {isSubscribed ? (planType === "weekly" ? "Weekly" : "Monthly") : "Trial"}
                  </Badge>
                  {planExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
                </div>
              </button>

              {/* Free usage bars */}
              {!isSubscribed && (
                <div className="px-4 pb-3 space-y-1.5 border-t border-border/20">
                  <p className="text-[10px] text-muted-foreground uppercase tracking-wider pt-3 mb-1">Trial usage</p>
                  <p className="text-[10px] text-muted-foreground/70 mb-2">One free run of each — unlock a plan for unlimited.</p>
                  {[
                    { label: "Research reports", used: usage.researches_used, max: FREE_LIMITS.researches },
                    { label: "Chat follow-ups", used: usage.chats_used, max: FREE_LIMITS.chats },
                    { label: "Research follow-ups", used: usage.research_followups_used, max: FREE_LIMITS.research_followups },
                    { label: "Downloads", used: usage.downloads_used, max: FREE_LIMITS.downloads },
                    { label: "Shares", used: usage.shares_used, max: FREE_LIMITS.shares },
                  ].map(({ label, used, max }) => (
                    <div key={label} className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">{label}</span>
                      <span className={used >= max ? "text-destructive font-medium" : "text-foreground"}>{used} / {max}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Expanded plan cards */}
              <AnimatePresence>
                {planExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden border-t border-border/20"
                  >
                    <div className="p-4 space-y-3">
                      <p className="text-xs text-muted-foreground">
                        Message us on WhatsApp to get your access code, then enter it below. Both plans include the same benefits.
                      </p>

                      {(["weekly", "monthly"] as const).map((planKey) => {
                        const cfg = PLAN_CONFIG[planKey];
                        const code = planKey === "weekly" ? weeklyCode : monthlyCode;
                        const setCode = planKey === "weekly" ? setWeeklyCode : setMonthlyCode;
                        const redeeming = planKey === "weekly" ? redeemingWeekly : redeemingMonthly;
                        const success = planKey === "weekly" ? weeklySuccess : monthlySuccess;
                        const isCurrentPlan = isSubscribed && planType === planKey;

                        return (
                          <div key={planKey} className={`rounded-xl border p-4 space-y-3 ${isCurrentPlan ? "border-neon-purple/30 bg-neon-purple/5" : "border-border/30 bg-background/30"}`}>
                            <div className="flex items-center justify-between">
                              <div>
                                <p className="text-sm font-display font-bold text-foreground">{cfg.label}</p>
                                <p className="text-xl font-display font-bold gradient-text">{cfg.price}<span className="text-xs text-muted-foreground font-normal">/{planKey === "weekly" ? "week" : "month"}</span></p>
                              </div>
                              {isCurrentPlan && (
                                <Badge className="bg-neon-purple/15 text-neon-purple border-neon-purple/30 text-[10px]">Current plan</Badge>
                              )}
                            </div>

                            <ul className="space-y-1">
                              {PLAN_BENEFITS.map((b) => (
                                <li key={b} className="flex items-center gap-2 text-xs text-muted-foreground">
                                  <Check className="w-3 h-3 text-neon-purple shrink-0" /> {b}
                                </li>
                              ))}
                            </ul>

                            {/* Step 1 — WhatsApp */}
                            <a
                              href={whatsappLink(planKey)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center justify-center gap-2 w-full h-9 rounded-lg bg-[#25D366]/10 hover:bg-[#25D366]/20 border border-[#25D366]/30 text-[#25D366] text-xs font-semibold transition-colors"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              Get {cfg.label} code on WhatsApp
                            </a>

                            {/* Step 2 — Enter code */}
                            <div className="flex gap-2">
                              <Input
                                placeholder="DEEP-XXXX-XXXX"
                                value={code}
                                onChange={(e) => setCode(e.target.value.toUpperCase())}
                                onKeyDown={(e) => e.key === "Enter" && handleRedeem(planKey)}
                                disabled={redeeming || success}
                                className="font-mono tracking-widest bg-background/50 border-border/50 focus:border-neon-purple/50 h-9 text-xs flex-1"
                              />
                              <Button
                                onClick={() => handleRedeem(planKey)}
                                disabled={!code.trim() || redeeming || success}
                                className="h-9 px-3 gradient-primary text-primary-foreground font-semibold text-xs shrink-0"
                              >
                                {success ? <Check className="w-3.5 h-3.5" /> : redeeming ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Unlock"}
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* ── Logout / Delete ── */}
          <div className="glass rounded-2xl p-4 space-y-2">
            <Button
              variant="outline"
              className="w-full border-destructive/30 text-destructive hover:bg-destructive/10 h-10 text-sm"
              onClick={handleLogout}
            >
              <LogOut className="w-4 h-4 mr-1.5" /> Log out
            </Button>
            <Button
              variant="ghost"
              className="w-full text-muted-foreground hover:text-destructive hover:bg-destructive/5 h-9 text-xs"
              onClick={() => setDeleteDialogOpen(true)}
            >
              <Trash2 className="w-3.5 h-3.5 mr-1.5" /> Delete account
            </Button>
          </div>

          <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
            <AlertDialogContent className="glass border border-border/40 max-w-[340px] rounded-2xl">
              <AlertDialogHeader>
                <div className="flex items-center gap-2 mb-1">
                  <AlertTriangle className="w-5 h-5 text-destructive" />
                  <AlertDialogTitle className="text-base font-display">Delete account?</AlertDialogTitle>
                </div>
                <AlertDialogDescription className="text-sm text-muted-foreground">
                  This permanently deletes your account, all research sessions, and your subscription. This cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter className="flex-row gap-2">
                <AlertDialogCancel className="flex-1 rounded-xl border-border/40 bg-secondary/50 text-sm h-10">Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleDeleteAccount}
                  disabled={deleting}
                  className="flex-1 rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90 text-sm h-10"
                >
                  {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Delete forever"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

        </motion.div>
      </div>
    </AppLayout>
  );
};

export default Settings;
