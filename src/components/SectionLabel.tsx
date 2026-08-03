import { ReactNode } from "react";

interface SectionLabelProps {
  children: ReactNode;
  className?: string;
}

/**
 * Consistent uppercase section group label.
 * text-xs · font-semibold · uppercase · tracking-wider · muted-foreground
 */
export default function SectionLabel({ children, className = "" }: SectionLabelProps) {
  return (
    <p className={`text-[10px] font-semibold uppercase tracking-wider text-muted-foreground px-0.5 mb-2.5 ${className}`}>
      {children}
    </p>
  );
}
