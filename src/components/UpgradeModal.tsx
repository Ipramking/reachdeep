import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, MessageCircle, Loader2, Check, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { notify } from "@/lib/notify";
import { useAuth } from "@/contexts/AuthContext";

const WHATSAPP_NUMBER = "2348145997956";

interface UpgradeModalProps {
  open: boolean;
  onClose: () => void;
  onUnlocked: () => void;
  reason?: "research" | "chat" | "chat_followup" | "research_followup" | "download" | "share";
}

const REASON_LABELS: Record<string, string> = {
  research: "research",
  chat: "follow-up",
  chat_followup: "chat follow-up",
  research_followup: "research follow-up",
  download: "download",
  share: "share",
};

export default function UpgradeModal({ open, onClose, onUnlocked, reason = "research" }: UpgradeModalProps) {
  const { user } = useAuth();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const whatsappMsg = encodeURIComponent(
    `Hi! I'd like to unlock DeepDive for this month. My email is ${user?.email ?? ""}. Please send me an access code.`
  );

  const handleRedeem = async () => {
    if (!code.trim()) return;
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("redeem-coupon", { body: { code: code.trim() } });
      if (error || data?.error) throw new Error(data?.error || error?.message || "Invalid code");

      setSuccess(true);
      notify.success("Access unlocked!", {
        description: `Your plan is active until ${new Date(data.end_date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.`,
      });
      setTimeout(() => {
        setSuccess(false);
        setCode("");
        onUnlocked();
        onClose();
      }, 1500);
    } catch (e: any) {
      notify.warning("Code not accepted", { description: e.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50"
            onClick={onClose}
          />

          {/* Modal */}
          <motion.div
            key="modal"
            initial={{ opacity: 0, scale: 0.92, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 20 }}
            transition={{ type: "spring", damping: 26, stiffness: 300 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none"
          >
            <div className="w-full max-w-sm bg-card border border-border/40 rounded-2xl shadow-2xl pointer-events-auto overflow-hidden">
              {/* Header */}
              <div className="relative p-6 pb-4 text-center">
                <button
                  onClick={onClose}
                  className="absolute right-4 top-4 text-muted-foreground hover:text-foreground transition-colors p-1 rounded-lg hover:bg-accent/30"
                >
                  <X className="w-4 h-4" />
                </button>

                <div className="w-12 h-12 rounded-2xl bg-neon-purple/10 border border-neon-purple/20 flex items-center justify-center mx-auto mb-3">
                  <Lock className="w-5 h-5 text-neon-purple" />
                </div>

                <h2 className="text-lg font-display font-bold text-foreground">Free trial used</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  You've used your free trial {REASON_LABELS[reason]}. Unlock a plan for unlimited access.
                </p>
              </div>

              <div className="px-6 pb-6 space-y-4">
                {/* Step 1 — WhatsApp */}
                <div className="space-y-2">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Step 1 — Contact us</p>
                  <a
                    href={`https://wa.me/${WHATSAPP_NUMBER}?text=${whatsappMsg}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-center gap-2.5 bg-[#25D366]/10 hover:bg-[#25D366]/20 border border-[#25D366]/30 text-[#25D366] font-semibold text-sm h-11 rounded-xl transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Message us on WhatsApp
                  </a>
                </div>

                {/* Divider */}
                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-border/30" />
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="bg-card px-3 text-muted-foreground">then</span>
                  </div>
                </div>

                {/* Step 2 — Coupon */}
                <div className="space-y-2">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Step 2 — Enter your access code</p>
                  <div className="flex gap-2">
                    <Input
                      placeholder="DEEP-XXXX-XXXX"
                      value={code}
                      onChange={(e) => setCode(e.target.value.toUpperCase())}
                      onKeyDown={(e) => e.key === "Enter" && handleRedeem()}
                      className="font-mono tracking-widest bg-background/50 border-border/50 focus:border-neon-purple/50 h-11 text-sm flex-1"
                      disabled={loading || success}
                    />
                    <Button
                      onClick={handleRedeem}
                      disabled={!code.trim() || loading || success}
                      className="h-11 px-4 gradient-primary text-primary-foreground glow-purple font-semibold shrink-0"
                    >
                      {success ? <Check className="w-4 h-4" /> : loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Unlock"}
                    </Button>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Our team will send you a one-time code after you message us.
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
