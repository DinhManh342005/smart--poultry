/**
 * Cảnh trang trại đêm — mở đầu màn hình đăng nhập.
 *
 * Khung vẽ vuông 900×900, preserveAspectRatio="slice" để phủ mọi tỉ lệ:
 * - Desktop 16:9/16:10 cắt trên–dưới → chi tiết cần thấy nằm trong dải y≈180–720.
 * - Mobile dọc cắt hai bên → chi tiết cần thấy nằm trong dải x≈240–660.
 * Đèn úm và ba chú gà nằm trong vùng an toàn của cả hai.
 */
export function FarmScene({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 900 900"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        {/* Bầu trời: xanh đêm → tím than → hổ phách ấm ở chân trời */}
        <linearGradient id="sp-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#05080e" />
          <stop offset="0.42" stopColor="#0a101a" />
          <stop offset="0.66" stopColor="#16121c" />
          <stop offset="0.82" stopColor="#2e1d15" />
          <stop offset="1" stopColor="#4a2c16" />
        </linearGradient>

        {/* Mặt đất: trong suốt ở chân trời rồi đậm dần — không có đường ranh sắc */}
        <linearGradient id="sp-ground" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4a2c16" stopOpacity="0" />
          <stop offset="0.18" stopColor="#2a1b13" stopOpacity="0.85" />
          <stop offset="0.55" stopColor="#120f0e" />
          <stop offset="1" stopColor="#07080b" />
        </linearGradient>

        {/* Quầng sáng đèn úm */}
        <radialGradient id="sp-halo" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffcf8a" stopOpacity="0.5" />
          <stop offset="0.45" stopColor="#ffb13d" stopOpacity="0.17" />
          <stop offset="1" stopColor="#ffb13d" stopOpacity="0" />
        </radialGradient>

        {/* Chùm sáng hình nón dưới chao đèn */}
        <linearGradient id="sp-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffcf8a" stopOpacity="0.16" />
          <stop offset="0.55" stopColor="#ffcf8a" stopOpacity="0.05" />
          <stop offset="1" stopColor="#ffcf8a" stopOpacity="0" />
        </linearGradient>

        <radialGradient id="sp-lamp" cx="0.5" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#fff4dc" />
          <stop offset="1" stopColor="#f5a524" />
        </radialGradient>

        <radialGradient id="sp-fog" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#3a4658" stopOpacity="0.3" />
          <stop offset="1" stopColor="#3a4658" stopOpacity="0" />
        </radialGradient>

        {/* Thân gà con: sáng ở đỉnh đầu, ấm dần xuống bụng */}
        <linearGradient id="sp-chick" x1="0.2" y1="0" x2="0.5" y2="1">
          <stop offset="0" stopColor="#fffaf0" />
          <stop offset="0.55" stopColor="#ffedc8" />
          <stop offset="1" stopColor="#e8c48d" />
        </linearGradient>

        <radialGradient id="sp-vignette" cx="0.5" cy="0.42" r="0.75">
          <stop offset="0.4" stopColor="#02040a" stopOpacity="0" />
          <stop offset="1" stopColor="#02040a" stopOpacity="0.66" />
        </radialGradient>

        <filter id="sp-soft" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="18" />
        </filter>

        <filter id="sp-blur-2" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3" />
        </filter>

        <filter id="sp-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="11" />
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncA type="linear" slope="0.04" />
          </feComponentTransfer>
        </filter>
      </defs>

      {/* 1. Trời + quầng sáng */}
      <rect width="900" height="900" fill="url(#sp-sky)" />
      <g className="scene-halo">
        <circle cx="450" cy="430" r="340" fill="url(#sp-halo)" />
      </g>

      {/* 2. Sao */}
      <g fill="#e8eef4">
        <circle cx="120" cy="150" r="1.8" opacity="0.55" />
        <circle cx="250" cy="96" r="1.2" opacity="0.38" />
        <circle cx="360" cy="180" r="1.4" opacity="0.3" />
        <circle cx="700" cy="120" r="1.7" opacity="0.5" />
        <circle cx="812" cy="212" r="1.2" opacity="0.35" />
        <circle cx="600" cy="70" r="1" opacity="0.3" />
        <circle cx="86" cy="330" r="1.3" opacity="0.28" />
        <circle cx="790" cy="356" r="1.1" opacity="0.26" />
        <circle cx="196" cy="250" r="1" opacity="0.22" />
        <circle cx="660" cy="256" r="1" opacity="0.24" />
      </g>
      <g fill="#cfe4ff" filter="url(#sp-blur-2)">
        <circle cx="300" cy="120" r="2.8" opacity="0.45" />
        <circle cx="760" cy="80" r="2.4" opacity="0.32" />
      </g>

      {/* 3. Chuồng gà ở đường chân trời (silhouette) */}
      <g fill="#070a10">
        <path d="M-30 604 V500 L120 418 L270 500 V604 Z" />
        <path d="M300 604 V534 L368 490 L436 534 V604 Z" />
        <path d="M620 604 V516 L724 454 L828 516 V604 Z" />
      </g>
      <g>
        <rect x="36" y="524" width="22" height="26" rx="2" fill="#ffb85c" opacity="0.4" />
        <rect x="152" y="524" width="22" height="26" rx="2" fill="#ffb85c" opacity="0.24" />
        <rect x="348" y="548" width="16" height="20" rx="2" fill="#ffb85c" opacity="0.3" />
        <rect x="700" y="536" width="18" height="22" rx="2" fill="#ffb85c" opacity="0.28" />
        <g stroke="#ffb85c" strokeOpacity="0.16" strokeWidth="1.4" fill="none">
          <path d="M-30 500 L120 418 L270 500" />
          <path d="M300 534 L368 490 L436 534" />
          <path d="M620 516 L724 454 L828 516" />
        </g>
      </g>

      {/* 4. Hàng rào bên phải */}
      <g stroke="#080b11" strokeWidth="6" strokeLinecap="round">
        <path d="M600 640 V596" />
        <path d="M660 640 V590" />
        <path d="M720 640 V596" />
        <path d="M780 640 V590" />
        <path d="M840 640 V596" />
        <path d="M594 606 H846" strokeWidth="4" />
        <path d="M594 624 H846" strokeWidth="3.5" />
      </g>

      {/* 5. Mặt đất + sương + cỏ */}
      <rect y="500" width="900" height="400" fill="url(#sp-ground)" />
      <ellipse cx="450" cy="614" rx="430" ry="60" fill="url(#sp-fog)" filter="url(#sp-soft)" />
      <g stroke="#0a0d12" strokeLinecap="round" fill="none">
        <path d="M70 812 q8 -30 -4 -46" strokeWidth="2.4" />
        <path d="M86 818 q4 -24 12 -34" strokeWidth="2" />
        <path d="M820 790 q-10 -32 2 -48" strokeWidth="2.4" />
        <path d="M838 800 q-4 -26 10 -36" strokeWidth="2" />
        <path d="M528 842 q5 -22 -2 -32" strokeWidth="1.8" />
      </g>
      <g stroke="#ffb85c" strokeOpacity="0.13" strokeLinecap="round" strokeWidth="1.2" fill="none">
        <path d="M74 810 q6 -26 -3 -40" />
        <path d="M824 792 q-8 -28 1 -42" />
      </g>

      {/* 6. Đèn úm */}
      <g>
        <line
          x1="450"
          y1="-10"
          x2="450"
          y2="296"
          stroke="#c9d3de"
          strokeWidth="3.2"
          strokeOpacity="0.6"
        />
        <path
          d="M450 296 q-5 10 2 16"
          stroke="#c9d3de"
          strokeWidth="2.2"
          strokeOpacity="0.5"
          fill="none"
        />
        <path d="M392 352 L226 900 L674 900 L508 352 Z" fill="url(#sp-beam)" />
        <path d="M386 348 h128 a64 40 0 0 1 -128 0 Z" fill="#f5a524" />
        <path d="M386 348 h128 a64 40 0 0 1 -128 0 Z" fill="url(#sp-lamp)" opacity="0.55" />
        <circle cx="450" cy="344" r="13" fill="#fff4dc" />
        <circle cx="450" cy="344" r="26" fill="#fff4dc" opacity="0.16" filter="url(#sp-blur-2)" />
      </g>

      {/* 7. Ba gà con */}
      <Chick x={382} y={628} scale={1} pose="left" delay={0} />
      <Chick x={470} y={660} scale={1.06} pose="right" delay={1.4} />
      <Chick x={552} y={606} scale={0.78} pose="away" delay={2.8} />

      {/* 8. Vignette + grain */}
      <rect width="900" height="900" fill="url(#sp-vignette)" />
      <rect width="900" height="900" filter="url(#sp-grain)" opacity="0.5" />
    </svg>
  );
}

function Chick({
  x,
  y,
  scale,
  pose,
  delay,
}: {
  x: number;
  y: number;
  scale: number;
  pose: "left" | "right" | "away";
  delay: number;
}) {
  const away = pose === "away";
  return (
    // Lớp ngoài chỉ để CSS nhấp nhô; transform vẽ nằm ở lớp trong để không bị animation ghi đè.
    <g className="scene-chick" style={{ animationDelay: `${delay}s` }}>
      <g transform={`translate(${x} ${y}) scale(${scale})`}>
        {/* bóng đổ trên nền */}
        <ellipse
          cx="-2"
          cy="46"
          rx="34"
          ry="7"
          fill="#000"
          opacity="0.42"
          filter="url(#sp-blur-2)"
        />

        {/* pose "right"/"away" lật ngang; "away" không vẽ mặt */}
        <g transform={pose === "left" ? undefined : "scale(-1 1)"}>
          {/* đuôi */}
          <path
            d="M24 18 q20 -4 18 -21 q-6 15 -18 19 Z"
            fill="#ffe9c6"
            stroke="#e8c48d"
            strokeWidth="0.8"
          />

          {/* đầu — vẽ TRƯỚC thân để thân che phần dưới, tạo silhouette liền mạch */}
          <circle cx="-18" cy="-24" r="15.5" fill="url(#sp-chick)" />
          <path
            d="M-26 -37 q2 -9 9 -10 q-3 4 -2 9 Z"
            fill="#f0c88a"
            stroke="#e8c48d"
            strokeWidth="0.7"
          />
          {!away && (
            <>
              <circle cx="-23" cy="-28" r="2.7" fill="#241708" />
              <circle cx="-23.9" cy="-29" r="1" fill="#fff8ea" />
              <circle cx="-14" cy="-28" r="2" fill="#241708" opacity="0.85" />
              <path d="M-33 -25 l-13 3 l12 6 Z" fill="#f2a13c" stroke="#d98a2b" strokeWidth="0.6" />
              <ellipse cx="-27" cy="-20" rx="3.4" ry="2" fill="#f6b26b" opacity="0.26" />
            </>
          )}

          {/* thân (đè lên chân đầu, không còn đường nối) */}
          <path
            d="M-30 26 C-34 6 -24 -10 -2 -14 C20 -18 32 -6 32 12 C32 32 16 44 -2 44 C-18 44 -28 38 -30 26 Z"
            fill="url(#sp-chick)"
            stroke="#e8c48d"
            strokeWidth="1"
            strokeOpacity="0.45"
          />
          {/* bụng ấm */}
          <ellipse cx="-2" cy="30" rx="22" ry="10" fill="#eec893" opacity="0.18" />
          {/* cánh */}
          <path
            d="M-2 12 q16 -4 18 10 q-12 10 -26 2 q-1 -9 8 -12 Z"
            fill="#f6dca8"
            stroke="#e8c48d"
            strokeWidth="0.8"
            strokeOpacity="0.4"
            fillOpacity="0.55"
          />

          {/* chân 3 ngón */}
          <g stroke="#e8a04b" strokeWidth="2.6" strokeLinecap="round" fill="none">
            <path d="M-11 43 v7 M-11 50 l-5 3 M-11 50 l5 3" />
            <path d="M7 43 v7 M7 50 l-5 3 M7 50 l5 3" />
          </g>
        </g>
      </g>
    </g>
  );
}
