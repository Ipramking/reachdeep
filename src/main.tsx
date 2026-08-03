import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

// Lock to portrait on every launch (installed PWA context)
try {
  (screen.orientation as any).lock("portrait").catch(() => {});
} catch { /* not available outside PWA / unsupported browser */ }

// Register push notification service worker (handles notification clicks)
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/push-sw.js", { scope: "/" }).catch(() => {
    // Non-fatal — notifications still work via basic Notification API
  });
}

createRoot(document.getElementById("root")!).render(<App />);
