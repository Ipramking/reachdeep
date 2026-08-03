/**
 * DeepDive brand logo — three descending chevrons in the app gradient.
 * Works at any size on dark backgrounds. Use this everywhere the brand
 * mark is needed (sidebar, landing, favicon, etc.).
 */
interface DeepDiveLogoProps {
  /** Pixel size of the square icon (default 20) */
  size?: number;
  className?: string;
}

export function DeepDiveLogoIcon({ size = 20, className = "" }: DeepDiveLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="ddg" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8b5cf6" />
          <stop offset="60%" stopColor="#3b82f6" />
          <stop offset="100%" stopColor="#06b6d4" />
        </linearGradient>
      </defs>
      {/* Top chevron — full opacity */}
      <polyline
        points="3,4.5 12,10.5 21,4.5"
        stroke="url(#ddg)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Middle chevron — 70% opacity */}
      <polyline
        points="3,10.5 12,16.5 21,10.5"
        stroke="url(#ddg)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.7"
      />
      {/* Bottom chevron — 40% opacity */}
      <polyline
        points="3,16.5 12,22.5 21,16.5"
        stroke="url(#ddg)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.4"
      />
    </svg>
  );
}

/** Full wordmark: icon + "DeepDive" text */
interface DeepDiveWordmarkProps {
  iconSize?: number;
  className?: string;
}

export function DeepDiveWordmark({ iconSize = 20, className = "" }: DeepDiveWordmarkProps) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <DeepDiveLogoIcon size={iconSize} />
      <span className="font-display font-bold gradient-text">DeepDive</span>
    </span>
  );
}
