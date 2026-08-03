interface SkeletonCardProps {
  lines?: number;
  className?: string;
}

/**
 * Consistent loading placeholder — glass card with animated shimmer lines.
 * Drop in wherever a page is loading data.
 */
export default function SkeletonCard({ lines = 3, className = "" }: SkeletonCardProps) {
  return (
    <div className={`glass rounded-2xl p-4 space-y-3 ${className}`}>
      {/* Header bar — wider, representing a title */}
      <div className="h-4 bg-muted/60 rounded-lg animate-pulse w-2/3" />
      {/* Content lines */}
      {Array.from({ length: lines - 1 }).map((_, i) => (
        <div
          key={i}
          className="h-3 bg-muted/40 rounded-md animate-pulse"
          style={{ width: `${85 - i * 12}%`, animationDelay: `${i * 80}ms` }}
        />
      ))}
    </div>
  );
}

/**
 * Full-page centered loader — single spinner with consistent sizing.
 */
export function PageLoader() {
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-neon-purple/30 border-t-neon-purple animate-spin" />
        <p className="text-xs text-muted-foreground">Loading…</p>
      </div>
    </div>
  );
}
