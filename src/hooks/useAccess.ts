import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

// Free TRIAL limits — one of each, lifetime (NOT a recurring tier).
// Once exhausted, the user must redeem an access code to continue.
export const FREE_LIMITS = {
  researches: 1,
  chats: 1,             // conversation mode follow-up
  research_followups: 1, // research mode follow-up inside chat
  downloads: 1,
  shares: 1,
};

export interface UsageData {
  researches_used: number;
  chats_used: number;
  research_followups_used: number;
  downloads_used: number;
  shares_used: number;
}

export interface AccessState {
  loading: boolean;
  isSubscribed: boolean;
  subscriptionEnd: Date | null;
  subscriptionStart: Date | null;
  planType: "weekly" | "monthly" | null;
  usage: UsageData;
  canResearch: boolean;
  canChat: boolean;
  canResearchFollowup: boolean;
  canDownload: boolean;
  canShare: boolean;
  refresh: () => Promise<void>;
  trackUsage: (action: "research" | "chat" | "research_followup" | "download" | "share") => Promise<void>;
}

const DEFAULT_USAGE: UsageData = {
  researches_used: 0,
  chats_used: 0,
  research_followups_used: 0,
  downloads_used: 0,
  shares_used: 0,
};

const ADMIN_EMAILS = ["inioluwafrenzy@gmail.com", "inioluwasamuel.13pram@gmail.com"];
const isAdmin = (email?: string | null) =>
  ADMIN_EMAILS.some(e => e.toLowerCase() === (email ?? "").toLowerCase());

export function useAccess(): AccessState {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [subscriptionEnd, setSubscriptionEnd] = useState<Date | null>(null);
  const [subscriptionStart, setSubscriptionStart] = useState<Date | null>(null);
  const [usage, setUsage] = useState<UsageData>(DEFAULT_USAGE);

  const currentMonth = new Date().toISOString().slice(0, 7); // e.g. "2026-05"

  const fetchAccess = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    // Admins always have unlimited access — skip DB checks
    if (isAdmin(user.email)) { setLoading(false); return; }
    setLoading(true);
    try {
      // Fetch subscription
      const { data: sub } = await supabase
        .from("subscriptions")
        .select("*")
        .eq("user_id", user.id)
        .single();

      let active = false;
      let endDate: Date | null = null;
      let startDate: Date | null = null;

      if (sub) {
        const now = new Date();
        endDate = sub.end_date ? new Date(sub.end_date) : null;
        startDate = sub.start_date ? new Date(sub.start_date) : null;
        active = sub.status === "active" && !!endDate && endDate > now;

        // Auto-expire if past end date
        if (sub.status === "active" && endDate && endDate <= now) {
          const { error: expireErr } = await supabase
            .from("subscriptions")
            .update({ status: "free" })
            .eq("user_id", user.id);
          if (expireErr) console.error("Failed to auto-expire subscription:", expireErr);
        }
      }

      setIsSubscribed(active);
      setSubscriptionEnd(active ? endDate : null);
      setSubscriptionStart(active ? startDate : null);

      // Fetch usage for current month
      const { data: usageRow } = await supabase
        .from("usage_tracking")
        .select("*")
        .eq("user_id", user.id)
        .eq("month", currentMonth)
        .single();

      setUsage(usageRow ? {
        researches_used: usageRow.researches_used ?? 0,
        chats_used: usageRow.chats_used ?? 0,
        research_followups_used: usageRow.research_followups_used ?? 0,
        downloads_used: usageRow.downloads_used ?? 0,
        shares_used: usageRow.shares_used ?? 0,
      } : DEFAULT_USAGE);
    } catch (e) {
      console.error("useAccess fetch error:", e);
    } finally {
      setLoading(false);
    }
  }, [user, currentMonth]);

  useEffect(() => { fetchAccess(); }, [fetchAccess]);

  const trackUsage = useCallback(async (action: "research" | "chat" | "research_followup" | "download" | "share") => {
    if (!user || isSubscribed || isAdmin(user.email)) return;

    const columnMap: Record<string, keyof UsageData> = {
      research: "researches_used",
      chat: "chats_used",
      research_followup: "research_followups_used",
      download: "downloads_used",
      share: "shares_used",
    };
    const col = columnMap[action];

    const newUsage: UsageData & { user_id: string; month: string; updated_at: string } = {
      ...usage,
      user_id: user.id,
      month: currentMonth,
      updated_at: new Date().toISOString(),
      [col]: (usage[col] as number) + 1,
    };

    await supabase.from("usage_tracking").upsert(newUsage, { onConflict: "user_id,month" });
    setUsage({
      researches_used: newUsage.researches_used,
      chats_used: newUsage.chats_used,
      research_followups_used: newUsage.research_followups_used,
      downloads_used: newUsage.downloads_used,
      shares_used: newUsage.shares_used,
    });
  }, [user, isSubscribed, usage, currentMonth]);

  // Derive plan type from subscription duration
  const planType: "weekly" | "monthly" | null = (() => {
    if (!isSubscribed || !subscriptionStart || !subscriptionEnd) return null;
    const days = Math.round((subscriptionEnd.getTime() - subscriptionStart.getTime()) / (1000 * 60 * 60 * 24));
    return days <= 9 ? "weekly" : "monthly";
  })();

  // Admins always get full unlimited access
  const adminUser = isAdmin(user?.email);

  return {
    loading,
    isSubscribed: adminUser ? true : isSubscribed,
    subscriptionEnd: adminUser ? null : subscriptionEnd,
    subscriptionStart: adminUser ? null : subscriptionStart,
    planType: adminUser ? "monthly" : planType,
    usage,
    canResearch:         adminUser || isSubscribed || usage.researches_used < FREE_LIMITS.researches,
    canChat:             adminUser || isSubscribed || usage.chats_used < FREE_LIMITS.chats,
    canResearchFollowup: adminUser || isSubscribed || usage.research_followups_used < FREE_LIMITS.research_followups,
    canDownload:         adminUser || isSubscribed || usage.downloads_used < FREE_LIMITS.downloads,
    canShare:            adminUser || isSubscribed || usage.shares_used < FREE_LIMITS.shares,
    refresh: fetchAccess,
    trackUsage,
  };
}
