import { ReactNode } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Search, Clock, Settings } from "lucide-react";
import { DeepDiveLogoIcon } from "@/components/DeepDiveLogo";
import { motion } from "framer-motion";

interface MobileLayoutProps {
  children: ReactNode;
  hideNav?: boolean;
  hideHeader?: boolean;
}

const tabs = [
  { icon: Search, label: "Research", path: "/research" },
  { icon: Clock, label: "History", path: "/history" },
  { icon: Settings, label: "Settings", path: "/settings" },
];

const MobileLayout = ({ children, hideNav = false, hideHeader = false }: MobileLayoutProps) => {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className="min-h-[100dvh] bg-background flex md:items-center md:justify-center">
      {/* Full-width on mobile, centered framed phone on desktop */}
      <div className="w-full md:max-w-[430px] min-h-[100dvh] md:min-h-0 md:h-[932px] relative flex flex-col bg-background md:rounded-[2.5rem] md:border md:border-border/30 md:shadow-2xl overflow-hidden">
        {/* Ambient glow */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-[-10%] left-[20%] w-[200px] h-[200px] rounded-full bg-foreground/5 blur-[80px]" />
          <div className="absolute bottom-[20%] right-[10%] w-[150px] h-[150px] rounded-full bg-foreground/5 blur-[80px]" />
        </div>

        {/* Header */}
        {!hideHeader && (
          <header className="relative z-10 flex items-center justify-center px-5 pt-3 pb-2 safe-top">
            <div className="flex items-center gap-1.5">
              <DeepDiveLogoIcon size={20} />
              <span className="text-lg font-display font-bold gradient-text">DeepDive</span>
            </div>
          </header>
        )}

        {/* Content area */}
        <main className="relative z-10 flex-1 overflow-y-auto overflow-x-hidden">
          {children}
        </main>

        {/* Bottom tab bar */}
        {!hideNav && (
          <nav className="relative z-10 border-t border-border/30 bg-background/80 backdrop-blur-xl safe-bottom">
            <div className="flex items-center justify-around py-2 px-4">
              {tabs.map((tab) => {
                const isActive = location.pathname === tab.path;
                return (
                  <button
                    key={tab.path}
                    onClick={() => navigate(tab.path)}
                    className={`flex flex-col items-center gap-0.5 py-1.5 px-4 rounded-xl transition-all ${
                      isActive
                        ? "text-neon-purple"
                        : "text-muted-foreground"
                    }`}
                  >
                    <tab.icon className={`w-5 h-5 ${isActive ? "drop-shadow-[0_0_6px_hsl(262,83%,58%)]" : ""}`} />
                    <span className="text-[10px] font-medium">{tab.label}</span>
                    {isActive && (
                      <motion.div
                        layoutId="activeTab"
                        className="absolute bottom-0 w-12 h-0.5 gradient-primary rounded-full"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </nav>
        )}
      </div>
    </div>
  );
};

export default MobileLayout;
