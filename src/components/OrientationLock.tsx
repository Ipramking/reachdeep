/**
 * OrientationLock — always portrait, no rotation tricks
 *
 * Layer 1  Native API (installed PWA on Android)
 *   screen.orientation.lock("portrait") — the OS simply never rotates the
 *   screen. Re-applied on orientationchange + visibilitychange.
 *
 * Layer 2  Letterbox fallback (browser tab)
 *   We cannot stop the OS rotating a browser tab, but we CAN keep the
 *   content pinned to portrait pixel dimensions. If the device goes
 *   landscape the content stays portrait-sized and centred; black bars
 *   fill the sides — exactly like a portrait video on a wide screen.
 *   No CSS rotation, no tilt, no jank.
 *
 * Custom pull-to-refresh
 *   body is position:fixed so the native gesture is disabled.
 *   We re-implement it on the inner scroll container.
 */
import { useEffect, useState, useLayoutEffect, useRef, ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { RefreshCw } from "lucide-react";

const PULL_THRESHOLD = 72;
const PULL_MAX       = 100;
const RESIST         = 0.45;

interface Props { children: ReactNode }

/** True when running on a real mobile/touch device. Desktop browsers with
 *  large viewports skip the portrait letterbox entirely. */
function isMobileDevice() {
  if (typeof window === "undefined") return false;
  const ua = navigator.userAgent || "";
  const mobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const touchPoints = (navigator as any).maxTouchPoints > 0;
  const smallScreen = window.innerWidth < 900;
  return mobileUA || (touchPoints && smallScreen);
}

export default function OrientationLock({ children }: Props) {
  const [vw, setVw] = useState(() => window.innerWidth);
  const [vh, setVh] = useState(() => window.innerHeight);
  const [mobile] = useState(() => isMobileDevice());

  // Pull-to-refresh
  const [pullY, setPullY]         = useState(0);
  const [releasing, setReleasing] = useState(false);
  const scrollRef  = useRef<HTMLDivElement>(null);
  const touchStart = useRef(0);
  const pulling    = useRef(false);

  /* ── Layer 1: native API (mobile only) ── */
  useEffect(() => {
    if (!mobile) return;
    const tryLock = () => {
      try { (screen.orientation as any).lock("portrait").catch(() => {}); } catch {}
    };
    tryLock();
    window.addEventListener("orientationchange", tryLock);
    document.addEventListener("visibilitychange", tryLock);
    return () => {
      window.removeEventListener("orientationchange", tryLock);
      document.removeEventListener("visibilitychange", tryLock);
    };
  }, [mobile]);

  /* ── Track viewport ── */
  useLayoutEffect(() => {
    const compute = () => { setVw(window.innerWidth); setVh(window.innerHeight); };
    compute();
    window.addEventListener("resize", compute);
    window.addEventListener("orientationchange", compute);
    return () => {
      window.removeEventListener("resize", compute);
      window.removeEventListener("orientationchange", compute);
    };
  }, []);

  /* ── Pin <html>/<body> so no outside scroll occurs (mobile only) ── */
  useLayoutEffect(() => {
    if (!mobile) return;
    const root = document.documentElement;
    const body = document.body;
    const css  = "width:100vw;height:100vh;overflow:hidden;margin:0;padding:0;";
    root.style.cssText = css;
    body.style.cssText = css + "position:fixed;top:0;left:0;";
    return () => { root.style.cssText = ""; body.style.cssText = ""; };
  }, [mobile]);

  /* ── Custom pull-to-refresh ── */
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const onTouchStart = (e: TouchEvent) => {
      if (el.scrollTop === 0) {
        touchStart.current = e.touches[0].clientY;
        pulling.current    = true;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!pulling.current) return;
      const dy = e.touches[0].clientY - touchStart.current;
      if (dy <= 0) { setPullY(0); return; }
      const clamped = Math.min(dy * RESIST, PULL_MAX);
      setPullY(clamped);
      if (clamped > 4) e.preventDefault();
    };

    const onTouchEnd = () => {
      if (!pulling.current) return;
      pulling.current = false;
      if (pullY >= PULL_THRESHOLD) {
        setReleasing(true);
        setTimeout(() => window.location.reload(), 600);
      } else {
        setPullY(0);
      }
    };

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove",  onTouchMove,  { passive: false });
    el.addEventListener("touchend",   onTouchEnd,   { passive: true });
    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove",  onTouchMove);
      el.removeEventListener("touchend",   onTouchEnd);
    };
  }, [pullY]);

  // Portrait dimensions — smaller axis × larger axis of the current viewport.
  // These stay consistent regardless of how the device is held.
  const pw = Math.min(vw, vh); // portrait width
  const ph = Math.max(vw, vh); // portrait height

  const contentShift = Math.min(pullY, PULL_MAX);
  const pullProgress  = Math.min(pullY / PULL_THRESHOLD, 1);

  // ── Desktop: render directly, no portrait letterbox ───────────────────────
  if (!mobile) {
    return <>{children}</>;
  }

  return (
    // Outer shell — fills the whole physical screen, clips everything
    <div style={{ position: "fixed", inset: 0, background: "#0d0f17", overflow: "hidden" }}>

      {/* Portrait box — always pw × ph, centred.
          When landscape: letterbox bars appear on left/right.
          No rotation transform — content is never tilted.
          id="deepdive-portrait-root" lets AppLayout portal overlays
          (sidebar, modals) here so they sit OUTSIDE the scroll container. */}
      <div
        id="deepdive-portrait-root"
        style={{
          position: "absolute",
          top: "50%", left: "50%",
          transform: "translate(-50%, -50%)",
          width:  pw,
          height: ph,
          overflow: "hidden",
        }}
      >
        {/* Pull indicator */}
        <AnimatePresence>
          {(pullY > 6 || releasing) && (
            <motion.div
              key="ptr"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              style={{
                position: "absolute", top: 0, left: 0, right: 0, zIndex: 100,
                display: "flex", alignItems: "center", justifyContent: "center",
                height: Math.max(contentShift, releasing ? 52 : 0),
                pointerEvents: "none",
              }}
            >
              <motion.div
                animate={{ rotate: releasing ? 360 : pullProgress * 180 }}
                transition={releasing
                  ? { repeat: Infinity, duration: 0.6, ease: "linear" }
                  : { duration: 0 }}
                style={{ opacity: 0.4 + pullProgress * 0.6 }}
              >
                <RefreshCw style={{ width: 22, height: 22, color: "hsl(270 60% 70%)" }} />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Scrollable content */}
        <div
          ref={scrollRef}
          style={{
            position: "absolute", inset: 0,
            transform: `translateY(${contentShift}px)`,
            transition: releasing
              ? "transform 0.15s ease"
              : pullY > 0 ? "none" : "transform 0.2s ease",
            overflowY: "auto",
            overflowX: "hidden",
            WebkitOverflowScrolling: "touch",
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
