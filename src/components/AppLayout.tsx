import { useState, useEffect, ReactNode } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Search, Clock, Settings, Menu, X,
  PenLine, LogOut, User, ChevronRight,
  PanelLeftClose, PanelLeftOpen, Zap, ShieldAlert,
} from "lucide-react";
import { DeepDiveLogoIcon } from "@/components/DeepDiveLogo";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { useAccess } from "@/hooks/useAccess";
import { Button } from "@/components/ui/button";

interface AppLayoutProps {
  children: ReactNode;
  /** Custom content for the mobile top bar (e.g. back-button + title) */
  mobileHeader?: ReactNode;
}

const ADMIN_EMAILS = ["inioluwafrenzy@gmail.com", "inioluwasamuel.13pram@gmail.com"];
const isAdminEmail = (email?: string | null) =>
  ADMIN_EMAILS.some((e) => e.toLowerCase() === (email ?? "").toLowerCase());

const navItems = [
  { icon: Search,      label: "Research", path: "/research" },
  { icon: Clock,       label: "History",  path: "/history"  },
  { icon: Settings,    label: "Settings", path: "/settings" },
];

const COLLAPSE_KEY = "deepdive.sidebar.collapsed";

export default function AppLayout({ children, mobileHeader }: AppLayoutProps) {
  const navigate    = useNavigate();
  const location    = useLocation();
  const { user, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const { isSubscribed, planType } = useAccess();

  // Desktop sidebar collapse — persisted
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem(COLLAPSE_KEY) === "1";
  });
  useEffect(() => {
    try { window.localStorage.setItem(COLLAPSE_KEY, collapsed ? "1" : "0"); } catch {}
  }, [collapsed]);

  const handleLogout = async () => { await signOut(); navigate("/login"); };
  const go = (path: string) => { navigate(path); setOpen(false); };

  /* ── Sidebar body ── */
  const SidebarBody = ({ isCollapsed, isMobile }: { isCollapsed: boolean; isMobile: boolean }) => (
    <div className="flex flex-col h-full">
      {/* Logo / collapse row */}
      <div className={`flex items-center ${isCollapsed ? "justify-center" : "justify-between"} px-3 pt-4 pb-3`}>
        {!isCollapsed && (
          <button
            type="button"
            className="flex items-center gap-2 cursor-pointer outline-none"
            onClick={() => go("/research")}
          >
            <DeepDiveLogoIcon size={20} className="shrink-0" />
            <span className="text-lg font-display font-bold gradient-text">DeepDive</span>
          </button>
        )}
        {isMobile ? (
          <button
            onClick={() => setOpen(false)}
            aria-label="Close menu"
            className="text-muted-foreground hover:text-foreground transition-colors p-1.5 rounded-md hover:bg-accent/40"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            onClick={() => setCollapsed((c) => !c)}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="text-muted-foreground hover:text-foreground transition-colors p-1.5 rounded-md hover:bg-accent/40"
          >
            {isCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        )}
      </div>

      {/* New Research */}
      <div className={`${isCollapsed ? "px-2" : "px-3"} mb-3`}>
        {isCollapsed ? (
          <button
            onClick={() => go("/research")}
            title="New Research"
            aria-label="New Research"
            className="w-full h-10 flex items-center justify-center rounded-xl gradient-primary text-primary-foreground glow-purple"
          >
            <PenLine className="w-4 h-4" />
          </button>
        ) : (
          <Button
            onClick={() => go("/research")}
            className="w-full gradient-primary text-primary-foreground glow-purple h-10 text-sm font-semibold rounded-xl gap-2"
          >
            <PenLine className="w-4 h-4" /> New Research
          </Button>
        )}
      </div>

      <div className={`${isCollapsed ? "mx-2" : "mx-3"} h-px bg-border/30 mb-3`} />

      {/* Nav */}
      <nav className={`flex-1 ${isCollapsed ? "px-2" : "px-2"} space-y-0.5`}>
        {navItems.map(({ icon: Icon, label, path }) => {
          const active = location.pathname === path;
          return (
            <button
              key={path}
              onClick={() => go(path)}
              title={isCollapsed ? label : undefined}
              aria-label={label}
              className={`w-full flex items-center ${isCollapsed ? "justify-center" : "gap-3"} px-3 py-2.5 rounded-xl text-sm font-medium transition-all group ${
                active
                  ? "bg-neon-purple/15 text-neon-purple"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent/40"
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? "drop-shadow-[0_0_5px_hsl(262,83%,58%)]" : ""}`} />
              {!isCollapsed && (
                <>
                  <span className="flex-1 text-left">{label}</span>
                  {active && (
                    <motion.div layoutId="sidebarActive" className="w-1.5 h-1.5 rounded-full bg-neon-purple" />
                  )}
                  {!active && <ChevronRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-40 transition-opacity" />}
                </>
              )}
            </button>
          );
        })}

        {/* Admin — only visible to admin accounts */}
        {isAdminEmail(user?.email) && (() => {
          const active = location.pathname === "/admin";
          return (
            <button
              onClick={() => go("/admin")}
              title={isCollapsed ? "Admin" : undefined}
              aria-label="Admin"
              className={`w-full flex items-center ${isCollapsed ? "justify-center" : "gap-3"} px-3 py-2.5 rounded-xl text-sm font-medium transition-all group ${
                active
                  ? "bg-neon-purple/15 text-neon-purple"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent/40"
              }`}
            >
              <ShieldAlert className={`w-4 h-4 shrink-0 ${active ? "drop-shadow-[0_0_5px_hsl(262,83%,58%)]" : ""}`} />
              {!isCollapsed && (
                <>
                  <span className="flex-1 text-left">Admin</span>
                  {active && (
                    <motion.div layoutId="sidebarActive" className="w-1.5 h-1.5 rounded-full bg-neon-purple" />
                  )}
                  {!active && <ChevronRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-40 transition-opacity" />}
                </>
              )}
            </button>
          );
        })()}
      </nav>

      {/* User footer */}
      <div className={`${isCollapsed ? "px-2" : "px-3"} pb-4 pt-3 border-t border-border/30 space-y-0.5`}>
        {!isCollapsed && (
          <button
            onClick={() => go("/settings")}
            title="Go to Settings"
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-accent/40 transition-colors text-left group"
          >
            <div className="w-7 h-7 rounded-full gradient-primary flex items-center justify-center shrink-0">
              <User className="w-3.5 h-3.5 text-primary-foreground" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-foreground truncate group-hover:text-neon-purple transition-colors">
                {user?.user_metadata?.display_name || user?.email?.split("@")[0] || "User"}
              </p>
              <div className="flex items-center gap-1 mt-0.5">
                {isSubscribed ? (
                  <>
                    <Zap className="w-2.5 h-2.5 text-neon-purple shrink-0" />
                    <span className="text-[10px] text-neon-purple font-medium">
                      {planType === "weekly" ? "Weekly" : "Monthly"} Plan
                    </span>
                  </>
                ) : (
                  <span className="text-[10px] text-muted-foreground">Free Trial</span>
                )}
              </div>
            </div>
          </button>
        )}
        <button
          onClick={handleLogout}
          title={isCollapsed ? "Log out" : undefined}
          className={`w-full flex items-center ${isCollapsed ? "justify-center" : "gap-3"} px-3 py-2 rounded-xl text-sm text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all`}
        >
          <LogOut className="w-4 h-4" />
          {!isCollapsed && <span>Log out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-[100dvh] bg-background flex" style={{ overflowX: "clip" }}>

      {/* ── Desktop sidebar (fixed, collapsible) ── */}
      <aside
        className={`hidden md:flex shrink-0 flex-col fixed inset-y-0 left-0 z-20 border-r border-border/30 bg-background/95 backdrop-blur-xl transition-[width] duration-200 ease-out ${
          collapsed ? "w-16" : "w-64"
        }`}
      >
        <SidebarBody isCollapsed={collapsed} isMobile={false} />
      </aside>

      {/* Floating expand button when collapsed (extra discoverability) */}
      {collapsed && (
        <button
          onClick={() => setCollapsed(false)}
          aria-label="Expand sidebar"
          className="hidden md:flex fixed left-[68px] top-3 z-30 w-7 h-7 items-center justify-center rounded-full bg-background border border-border/40 text-muted-foreground hover:text-foreground hover:border-border transition-colors shadow-sm"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      )}

      {/* ── Mobile drawer — portalled outside the scroll container ── */}
      {typeof document !== "undefined" && createPortal(
        <AnimatePresence>
          {open && (
            <>
              {/* Full-screen blurred backdrop */}
              <motion.div
                key="overlay"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                onClick={() => setOpen(false)}
                style={{
                  position: "absolute",
                  inset: 0,
                  zIndex: 30,
                  background: "rgba(0,0,0,0.55)",
                  backdropFilter: "blur(6px)",
                  WebkitBackdropFilter: "blur(6px)",
                }}
              />

              {/* Drawer panel */}
              <motion.aside
                key="drawer"
                initial={{ x: -300 }}
                animate={{ x: 0 }}
                exit={{ x: -300 }}
                transition={{ type: "spring", damping: 30, stiffness: 300 }}
                style={{
                  position: "absolute",
                  top: 0, bottom: 0, left: 0,
                  width: 280,
                  zIndex: 40,
                  background: "hsl(0 0% 5%)",
                  borderRight: "1px solid hsl(0 0% 16% / 0.5)",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                <SidebarBody isCollapsed={false} isMobile={true} />
              </motion.aside>
            </>
          )}
        </AnimatePresence>,
        document.getElementById("deepdive-portrait-root") ?? document.body
      )}

      {/* ── Main area ── */}
      <div
        className={`flex-1 flex flex-col min-w-0 md:h-screen md:overflow-y-auto transition-[margin] duration-200 ease-out ${
          collapsed ? "md:ml-16" : "md:ml-64"
        }`}
      >
        {/* Mobile top bar — hamburger ALWAYS visible on mobile */}
        <header className="md:hidden sticky top-0 z-10 flex items-center gap-3 px-4 py-3 border-b border-border/30 bg-background/90 backdrop-blur-xl safe-top">
          <button
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors shrink-0 rounded-xl hover:bg-accent/30 -ml-2"
          >
            <Menu className="w-5 h-5" />
          </button>
          {mobileHeader ?? (
            <div className="flex items-center gap-1.5">
              <DeepDiveLogoIcon size={18} />
              <span className="text-base font-display font-bold gradient-text">DeepDive</span>
            </div>
          )}
        </header>

        {/* Page content */}
        <main className="flex-1 flex flex-col min-w-0 h-full">
          {children}
        </main>
      </div>
    </div>
  );
}
