import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  action?: ReactNode;
}

/**
 * Consistent desktop page header — back button, title/subtitle, optional
 * trailing action. Use on every page that isn't a root tab-nav page.
 * The mobile equivalent lives in AppLayout's mobileHeader prop.
 */
export default function PageHeader({ title, subtitle, onBack, action }: PageHeaderProps) {
  const navigate = useNavigate();
  const handleBack = onBack ?? (() => navigate(-1));

  return (
    <div className="hidden md:flex items-center gap-3 mb-6">
      <button
        onClick={handleBack}
        aria-label="Go back"
        className="min-w-[36px] min-h-[36px] flex items-center justify-center text-muted-foreground hover:text-foreground rounded-xl hover:bg-accent/40 transition-colors shrink-0"
      >
        <ArrowLeft className="w-5 h-5" />
      </button>

      <div className="min-w-0 flex-1">
        <h1 className="text-base font-display font-bold text-foreground truncate leading-tight">
          {title}
        </h1>
        {subtitle && (
          <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>
        )}
      </div>

      {action && <div className="shrink-0 flex items-center gap-1">{action}</div>}
    </div>
  );
}
