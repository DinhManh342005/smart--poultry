export function Logo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 256 256"
      className={className}
      role="img"
      aria-label="Smart Poultry"
      focusable="false"
    >
      <title>Smart Poultry</title>
      <rect
        width="256"
        height="256"
        rx="56"
        fill="var(--brand-tile)"
        stroke="var(--brand-frame)"
        strokeWidth="6"
      />
      <rect x="120" y="34" width="16" height="16" rx="4" fill="var(--brand-lamp)" />
      <path d="M72 100A56 56 0 0 1 184 100Z" fill="var(--brand-lamp)" />
      <path d="M86 100h84l30 114H56Z" fill="var(--brand-amber)" />
      <ellipse cx="118" cy="170" rx="36" ry="26" fill="var(--brand-cream)" />
      <path
        d="M158 143.5Q158 140 161.3 141.3L174.4 146.6Q178 148 174.4 149.4L161.3 154.7Q158 156 158 152.5Z"
        fill="var(--brand-deep)"
      />
      <circle cx="142" cy="144" r="21" fill="var(--brand-cream)" />
      <circle cx="149" cy="138" r="3.6" fill="var(--brand-eye)" />
      <rect x="104" y="194" width="8" height="11" rx="3.5" fill="var(--brand-deep)" />
      <rect x="127" y="194" width="8" height="11" rx="3.5" fill="var(--brand-deep)" />
    </svg>
  );
}
