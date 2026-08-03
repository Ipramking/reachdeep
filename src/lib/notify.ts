/**
 * Typed notification helpers for DeepDive.
 *
 * Usage:
 *   notify.success("Done!")
 *   notify.error("Research failed", { description: err.message })
 *   notify.warning("Limit reached", { description: "..." })
 *   notify.trialEnded()
 *   notify.planExpired("weekly", sub.end_date)
 *
 * Colour semantics:
 *   success  → green  — action completed
 *   error    → red    — genuine failure (network, server, code bug)
 *   warning  → amber  — access limits, plan expiry, soft blocks
 *   info     → blue   — neutral info / tips
 */
import { toast } from "sonner";

type NotifyOpts = {
  description?: string;
  duration?: number;
};

export const notify = {
  // ── Generic ──────────────────────────────────────────────────────────────

  success(title: string, opts?: NotifyOpts) {
    toast.success(title, {
      description: opts?.description,
      duration: opts?.duration ?? 4000,
    });
  },

  error(title: string, opts?: NotifyOpts) {
    toast.error(title, {
      description: opts?.description,
      duration: opts?.duration ?? 5000,
    });
  },

  warning(title: string, opts?: NotifyOpts) {
    toast.warning(title, {
      description: opts?.description,
      duration: opts?.duration ?? 5500,
    });
  },

  info(title: string, opts?: NotifyOpts) {
    toast.info(title, {
      description: opts?.description,
      duration: opts?.duration ?? 4000,
    });
  },

  // ── App-specific ──────────────────────────────────────────────────────────

  /** Free trial limit hit for any action. */
  trialEnded(action?: string) {
    const what = action ? `${action} limit reached` : "Free trial ended";
    toast.warning(what, {
      description: "Go to Settings → Plan to get an access code and continue.",
      duration: 7000,
    });
  },

  /** Paid plan has expired. */
  planExpired(planType: "weekly" | "monthly", endDate?: string) {
    const plan = planType === "weekly" ? "Weekly" : "Monthly";
    const dateStr = endDate
      ? ` on ${new Date(endDate).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`
      : "";
    toast.warning(`${plan} plan expired`, {
      description: `Your plan expired${dateStr}. Go to Settings → Plan to renew or choose another plan.`,
      duration: 8000,
    });
  },

  /** Research edge-function failed (network / server error). */
  researchFailed(reason?: string) {
    toast.error("Research failed", {
      description: reason || "Could not connect to the research engine. Please check your connection and try again.",
      duration: 6000,
    });
  },

  /** Chat/follow-up edge-function failed. */
  chatFailed(reason?: string) {
    toast.error("Message failed to send", {
      description: reason || "Something went wrong. Please try again in a moment.",
      duration: 5000,
    });
  },

  /** Voice/microphone error. */
  micError(reason?: string) {
    if (reason === "not-allowed") {
      toast.error("Microphone access denied", {
        description: "Please allow microphone access in your browser settings and try again.",
        duration: 5000,
      });
    } else {
      toast.error("Voice input failed", {
        description: reason || "Could not recognise speech. Please try again.",
        duration: 4000,
      });
    }
  },

  /** Clipboard copy succeeded. */
  copied(what = "Copied to clipboard") {
    toast.success(what, { duration: 2500 });
  },

  /** Share link generated. */
  shared(url: string) {
    toast.success("Share link copied", {
      description: url,
      duration: 5000,
    });
  },
};
