/**
 * ResearchGeneratingOverlay
 * Full-screen generating experience shown while research is being produced.
 * Combines progress steps + skeleton preview + error recovery.
 */
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DeepDiveLogoIcon } from "@/components/DeepDiveLogo";

const STEPS = [
  { label: "Searching the web",       detail: "Finding relevant sources and data…" },
  { label: "Analysing sources",        detail: "Reading and extracting key insights…" },
  { label: "Synthesising findings",    detail: "Connecting ideas across sources…" },
  { label: "Writing your report",      detail: "Composing your full research document…" },
];

// ms after generation starts at which each step becomes "active"
const STEP_TIMES = [0, 7_000, 16_000, 26_000];

interface Props {
  topic: string;
  visible: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export default function ResearchGeneratingOverlay({ topic, visible, error, onRetry }: Props) {
  const [step, setStep] = useState(0);
  const [elapsed, setElapsed] = useState(0);

  // Advance steps on a timer while visible and no error
  useEffect(() => {
    if (!visible || error) return;
    setStep(0);
    setElapsed(0);
    const start = Date.now();

    const tick = setInterval(() => {
      const ms = Date.now() - start;
      setElapsed(ms);
      const next = STEP_TIMES.findLastIndex((t) => ms >= t);
      setStep(next < 0 ? 0 : Math.min(next, STEPS.length - 1));
    }, 500);

    return () => clearInterval(tick);
  }, [visible, error]);

  if (!visible) return null;

  // Fake progress 0→95 over ~45s (never reaches 100 until done)
  const progress = Math.min(95, Math.round((elapsed / 45_000) * 100));

  return (
    <AnimatePresence>
      <motion.div
        key="overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-background flex flex-col items-center justify-start overflow-y-auto px-5 pt-12 pb-10"
      >
        {/* Logo */}
        <div className="flex items-center gap-2 mb-10">
          <DeepDiveLogoIcon size={26} />
          <span className="text-lg font-display font-bold gradient-text">DeepDive</span>
        </div>

        {error ? (
          /* ── Error state ── */
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-sm text-center"
          >
            <div className="w-14 h-14 rounded-2xl bg-destructive/10 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-7 h-7 text-destructive" />
            </div>
            <h2 className="text-base font-display font-bold text-foreground mb-2">Research failed</h2>
            <p className="text-sm text-muted-foreground mb-6 leading-relaxed">{error}</p>
            {onRetry && (
              <Button
                onClick={onRetry}
                className="gradient-primary text-primary-foreground glow-purple w-full h-11 text-sm font-semibold rounded-2xl gap-2"
              >
                <RefreshCw className="w-4 h-4" /> Try again
              </Button>
            )}
          </motion.div>
        ) : (
          /* ── Progress state ── */
          <div className="w-full max-w-sm">
            {/* Topic chip */}
            <p className="text-center text-xs text-muted-foreground mb-1 line-clamp-1 px-2">{topic}</p>
            <h2 className="text-center text-base font-display font-bold text-foreground mb-6">
              Generating your research…
            </h2>

            {/* Step list */}
            <div className="space-y-3 mb-8">
              {STEPS.map((s, i) => {
                const done    = i < step;
                const active  = i === step;
                const waiting = i > step;
                return (
                  <motion.div
                    key={s.label}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.08 }}
                    className={`flex items-start gap-3 p-3 rounded-xl transition-colors ${
                      active  ? "bg-neon-purple/10 border border-neon-purple/25" :
                      done    ? "bg-emerald-500/5 border border-emerald-500/15" :
                                "bg-secondary/30 border border-transparent"
                    }`}
                  >
                    {/* Icon / spinner */}
                    <div className="shrink-0 mt-0.5">
                      {done ? (
                        <div className="w-5 h-5 rounded-full bg-emerald-500/20 flex items-center justify-center">
                          <svg className="w-3 h-3 text-emerald-400" viewBox="0 0 12 12" fill="none">
                            <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                        </div>
                      ) : active ? (
                        <Loader2 className="w-5 h-5 text-neon-purple animate-spin" />
                      ) : (
                        <div className="w-5 h-5 rounded-full border border-border/40 flex items-center justify-center">
                          <span className="text-[9px] text-muted-foreground font-bold">{i + 1}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-semibold leading-tight ${
                        active ? "text-neon-purple" : done ? "text-emerald-400" : "text-muted-foreground"
                      }`}>
                        {s.label}
                      </p>
                      {active && (
                        <p className="text-xs text-muted-foreground mt-0.5">{s.detail}</p>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Progress bar */}
            <div className="mb-8">
              <div className="flex justify-between text-[10px] text-muted-foreground mb-1.5">
                <span>Progress</span>
                <span>{progress}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
                <motion.div
                  className="h-full rounded-full gradient-primary"
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                />
              </div>
            </div>

            {/* Skeleton preview */}
            <div className="glass rounded-2xl p-4 space-y-3">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide mb-2">Preview</p>
              {/* Summary skeleton */}
              <div className="space-y-1.5">
                <div className="h-2 rounded-full bg-neon-purple/20 w-1/3 animate-pulse" />
                <div className="h-2 rounded-full bg-foreground/8 w-full animate-pulse" style={{ animationDelay: "0.1s" }} />
                <div className="h-2 rounded-full bg-foreground/8 w-5/6 animate-pulse" style={{ animationDelay: "0.2s" }} />
                <div className="h-2 rounded-full bg-foreground/8 w-4/5 animate-pulse" style={{ animationDelay: "0.3s" }} />
              </div>
              {/* Findings skeletons */}
              {[0, 1, 2].map((j) => (
                <div key={j} className="space-y-1.5 pt-2">
                  <div className="h-2 rounded-full bg-neon-blue/15 w-2/5 animate-pulse" style={{ animationDelay: `${0.1 * j}s` }} />
                  <div className="h-2 rounded-full bg-foreground/6 w-full animate-pulse" style={{ animationDelay: `${0.15 * j}s` }} />
                  <div className="h-2 rounded-full bg-foreground/6 w-11/12 animate-pulse" style={{ animationDelay: `${0.2 * j}s` }} />
                </div>
              ))}
            </div>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
