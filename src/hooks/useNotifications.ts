/**
 * useNotifications
 *
 * Wraps the Web Notifications API.
 * Works when the PWA is running in the background or on another tab.
 * On Android PWA, notifications appear in the system tray if the
 * service worker is still alive (which it is for installed PWAs).
 */

const PERM_KEY = "deepdive.notifications.requested";

export function useNotifications() {
  const supported = typeof window !== "undefined" && "Notification" in window;

  /** Ask for permission if not yet granted. Returns true if granted. */
  const requestPermission = async (): Promise<boolean> => {
    if (!supported) return false;
    if (Notification.permission === "granted") return true;
    if (Notification.permission === "denied") return false;

    const result = await Notification.requestPermission();
    localStorage.setItem(PERM_KEY, result);
    return result === "granted";
  };

  /**
   * Show a notification that research finished.
   * Silently no-ops if permission hasn't been granted.
   */
  const notifyResearchComplete = (topic: string, sessionId: string) => {
    if (!supported || Notification.permission !== "granted") return;

    try {
      // Try to show via the service worker (works even when app is backgrounded)
      if (navigator.serviceWorker?.controller) {
        navigator.serviceWorker.ready.then((reg) => {
          reg.showNotification("Research complete! 🎉", {
            body: topic,
            icon: "/pwa-192.png",
            badge: "/pwa-192.png",
            tag: `research-${sessionId}`,
            data: { url: `/results/${sessionId}` },
            // @ts-ignore — vibrate is valid on Android
            vibrate: [200, 100, 200],
          });
        }).catch(() => {
          // Fallback to basic Notification
          const n = new Notification("Research complete! 🎉", {
            body: topic,
            icon: "/pwa-192.png",
            tag: `research-${sessionId}`,
          });
          n.onclick = () => { window.focus(); window.location.href = `/results/${sessionId}`; };
        });
      } else {
        const n = new Notification("Research complete! 🎉", {
          body: topic,
          icon: "/pwa-192.png",
          tag: `research-${sessionId}`,
        });
        n.onclick = () => { window.focus(); window.location.href = `/results/${sessionId}`; };
      }
    } catch {
      /* ignore — notifications are best-effort */
    }
  };

  const hasPermission = supported && Notification.permission === "granted";
  const isDenied = supported && Notification.permission === "denied";

  return { supported, hasPermission, isDenied, requestPermission, notifyResearchComplete };
}
