/**
 * PWA install prompt — shown once after the user signs up (or first login on
 * a device that hasn't been prompted yet).  Uses the browser's native
 * beforeinstallprompt event so the OS handles the actual installation.
 *
 * Shown on Android Chrome and Chromium-based browsers.
 * Silently hidden on iOS (Safari does not support beforeinstallprompt) and on
 * desktop when the app is already installed.
 */
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DeepDiveLogoIcon } from "@/components/DeepDiveLogo";

const STORAGE_KEY = "deepdive.install.dismissed";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface InstallPromptProps {
  /** Pass true once the user has just signed up / logged in */
  trigger: boolean;
}

export default function InstallPrompt({ trigger }: InstallPromptProps) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [installing, setInstalling] = useState(false);

  // Capture the browser's install event
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  // Show the prompt once trigger fires and conditions are met
  useEffect(() => {
    if (!trigger) return;
    if (!deferredPrompt) return;
    if (localStorage.getItem(STORAGE_KEY)) return; // already dismissed once
    // Small delay so it doesn't fire immediately on page load
    const t = setTimeout(() => setVisible(true), 1200);
    return () => clearTimeout(t);
  }, [trigger, deferredPrompt]);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    setInstalling(true);
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setInstalling(false);
    if (outcome === "accepted") {
      localStorage.setItem(STORAGE_KEY, "1");
    }
    setVisible(false);
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    localStorage.setItem(STORAGE_KEY, "1");
    setVisible(false);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 80, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 80, scale: 0.95 }}
          transition={{ type: "spring", damping: 26, stiffness: 300 }}
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-sm"
        >
          <div className="glass rounded-2xl border border-neon-purple/30 p-4 shadow-2xl shadow-black/40">
            <button
              onClick={handleDismiss}
              className="absolute top-3 right-3 text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3 mb-3">
              <div className="w-11 h-11 rounded-xl gradient-primary flex items-center justify-center shrink-0 glow-purple">
                <DeepDiveLogoIcon size={22} />
              </div>
              <div>
                <p className="text-sm font-display font-bold text-foreground">Install DeepDive</p>
                <p className="text-xs text-muted-foreground">Add to your home screen for the best experience</p>
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleDismiss}
                className="flex-1 h-9 text-xs rounded-xl border-border/40 text-muted-foreground"
              >
                Not now
              </Button>
              <Button
                size="sm"
                onClick={handleInstall}
                disabled={installing}
                className="flex-1 h-9 text-xs rounded-xl gradient-primary text-primary-foreground glow-purple font-semibold gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                {installing ? "Installing…" : "Install app"}
              </Button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
