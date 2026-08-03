/**
 * OnboardingOverlay
 * 3-step first-run walkthrough shown once per device.
 * Stored in localStorage("deepdive.onboarding.v1").
 */
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { ArrowRight, Search, FileText, MessageSquare } from "lucide-react";
import { DeepDiveLogoIcon } from "@/components/DeepDiveLogo";

const STORAGE_KEY = "deepdive.onboarding.v1";

const STEPS = [
  {
    icon: Search,
    color: "text-neon-purple",
    bg: "bg-neon-purple/10",
    title: "Ask anything",
    body: "Type or speak any research topic — broad or niche. DeepDive searches thousands of sources and builds a full report, not just a list of links.",
  },
  {
    icon: FileText,
    color: "text-neon-blue",
    bg: "bg-neon-blue/10",
    title: "Shape the outline",
    body: "Before writing begins, you see and can edit the outline. Add sections, reorder, or tell the AI to adjust the angle — then hit Generate.",
  },
  {
    icon: MessageSquare,
    color: "text-neon-cyan",
    bg: "bg-neon-cyan/10",
    title: "Go deeper",
    body: "After reading your report, follow up in Chat mode to ask questions, or trigger a fresh research drill-down on any sub-topic.",
  },
];

interface Props {
  /** Pass true once the user is confirmed logged-in so we only show it then */
  ready: boolean;
}

export default function OnboardingOverlay({ ready }: Props) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!ready) return;
    const done = localStorage.getItem(STORAGE_KEY);
    if (!done) setOpen(true);
  }, [ready]);

  const dismiss = () => {
    localStorage.setItem(STORAGE_KEY, "1");
    setOpen(false);
  };

  const next = () => {
    if (step < STEPS.length - 1) {
      setStep((s) => s + 1);
    } else {
      dismiss();
    }
  };

  if (!open) return null;

  const current = STEPS[step];
  const Icon = current.icon;
  const isLast = step === STEPS.length - 1;

  return (
    <AnimatePresence>
      <motion.div
        key="onboarding-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-background/90 backdrop-blur-sm flex items-end justify-center pb-10 px-5"
        onClick={dismiss}
      >
        <motion.div
          key={`step-${step}`}
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ type: "spring", stiffness: 300, damping: 28 }}
          className="w-full max-w-sm bg-background border border-border/40 rounded-3xl p-6 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Logo + step dots */}
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-1.5">
              <DeepDiveLogoIcon size={18} />
              <span className="text-sm font-display font-bold gradient-text">DeepDive</span>
            </div>
            <div className="flex gap-1.5">
              {STEPS.map((_, i) => (
                <div
                  key={i}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    i === step ? "w-5 bg-neon-purple" : i < step ? "w-1.5 bg-neon-purple/40" : "w-1.5 bg-border"
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Icon */}
          <div className={`w-14 h-14 rounded-2xl ${current.bg} flex items-center justify-center mb-5`}>
            <Icon className={`w-7 h-7 ${current.color}`} />
          </div>

          {/* Text */}
          <h2 className="text-xl font-display font-bold text-foreground mb-2">{current.title}</h2>
          <p className="text-sm text-muted-foreground leading-relaxed mb-7">{current.body}</p>

          {/* Buttons */}
          <div className="flex gap-2">
            {step > 0 && (
              <Button
                variant="ghost"
                onClick={() => setStep((s) => s - 1)}
                className="flex-1 h-11 rounded-2xl text-sm text-muted-foreground border border-border/40"
              >
                Back
              </Button>
            )}
            <Button
              onClick={next}
              className="flex-1 gradient-primary text-primary-foreground glow-purple h-11 text-sm font-display font-semibold rounded-2xl gap-2"
            >
              {isLast ? "Let's go" : "Next"}
              {!isLast && <ArrowRight className="w-4 h-4" />}
            </Button>
          </div>

          {/* Skip */}
          {!isLast && (
            <button
              onClick={dismiss}
              className="w-full text-center text-xs text-muted-foreground/50 hover:text-muted-foreground mt-3 transition-colors"
            >
              Skip
            </button>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
