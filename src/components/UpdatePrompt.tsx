import { useRegisterSW } from "virtual:pwa-register/react";
import { useRef } from "react";
import { toast } from "sonner";

/**
 * PWA update handler — completely passive, zero reloads.
 *
 * registerType = "prompt"  →  vite-plugin-pwa does NOT add the
 * controllerchange → reload() listener, so the app never auto-reloads.
 *
 * When a new build is available the user sees one toast with an optional
 * "Update" action. The new SW only activates on their NEXT natural app open.
 * No loops, no forced reloads, no banners that keep reappearing.
 */
export default function UpdatePrompt() {
  const notified = useRef(false);

  useRegisterSW({
    onNeedRefresh() {
      if (notified.current) return;
      notified.current = true;
      toast("Update available", {
        description: "Refresh to get the latest version.",
        duration: 8000,
        position: "bottom-center",
        action: {
          label: "Refresh",
          onClick: () => window.location.reload(),
        },
      });
    },
  });

  return null;
}
