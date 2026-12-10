export function FarmScene({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 640 900"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="farm-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b1220" />
          <stop offset="0.62" stopColor="#150f14" />
          <stop offset="1" stopColor="#2b1609" />
        </linearGradient>
        <radialGradient id="farm-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffb13d" stopOpacity="0.6" />
          <stop offset="0.5" stopColor="#ff9d45" stopOpacity="0.22" />
          <stop offset="1" stopColor="#ff9d45" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* trời đêm */}
      <rect width="640" height="900" fill="url(#farm-sky)" />

      {/* sao */}
      <g fill="#e8eef4">
        <circle cx="86" cy="120" r="1.5" opacity="0.55" />
        <circle cx="210" cy="72" r="1.1" opacity="0.4" />
        <circle cx="382" cy="148" r="1.7" opacity="0.6" />
        <circle cx="528" cy="88" r="1.2" opacity="0.4" />
        <circle cx="150" cy="240" r="1" opacity="0.35" />
        <circle cx="486" cy="210" r="1.3" opacity="0.45" />
        <circle cx="592" cy="170" r="1.1" opacity="0.4" />
        <circle cx="48" cy="330" r="1.2" opacity="0.35" />
      </g>

      {/* quầng sáng đèn úm (sau đèn + gà) */}
      <circle cx="320" cy="430" r="235" fill="url(#farm-glow)" />

      {/* mặt đất */}
      <rect y="640" width="640" height="260" fill="#090c11" />

      {/* đèn úm */}
      <line x1="320" y1="0" x2="320" y2="300" stroke="#e8edf2" strokeWidth="5" strokeOpacity="0.7" />
      <path d="M284 320 h72 a36 22 0 0 1 -72 0 Z" fill="#f5a524" />
      <circle cx="320" cy="330" r="11" fill="#ffc56b" />

      {/* gà con túm tụm dưới đèn */}
      <g fill="#fff1d6">
        <circle cx="238" cy="578" r="24" />
        <ellipse cx="238" cy="614" rx="30" ry="18" />
        <circle cx="404" cy="574" r="20" />
        <ellipse cx="404" cy="608" rx="26" ry="15" />
        <circle cx="322" cy="598" r="16" />
        <ellipse cx="322" cy="628" rx="22" ry="13" />
      </g>
    </svg>
  );
}
