/**
 * Cảnh chuồng úm ban đêm — màn hình đăng nhập.
 *
 * Khung 900×900, preserveAspectRatio="slice". Vùng an toàn:
 * - desktop rộng (16:9, 21:9) cắt trên–dưới → nội dung chính nằm trong y≈220–680;
 * - mobile dọc cắt hai bên → nội dung chính nằm trong x≈250–650.
 * Đèn, máng ăn, cửa sổ và ba chú gà đều nằm trong giao của hai vùng.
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
        {/* Bầu trời đêm ngoài cửa sổ */}
        <linearGradient id="sp-night" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#071120" />
          <stop offset="0.7" stopColor="#0e2036" />
          <stop offset="1" stopColor="#1b3450" />
        </linearGradient>

        {/* Vách ván trong chuồng: tối, ấm dần về phía đèn */}
        <linearGradient id="sp-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a0e15" />
          <stop offset="0.55" stopColor="#0d1119" />
          <stop offset="1" stopColor="#12100d" />
        </linearGradient>

        {/* Nền rơm */}
        <linearGradient id="sp-floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#171208" />
          <stop offset="0.4" stopColor="#120f0a" />
          <stop offset="1" stopColor="#08090b" />
        </linearGradient>

        {/* Vệt sáng đèn đọng trên nền */}
        <radialGradient id="sp-pool" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffcf8a" stopOpacity="0.28" />
          <stop offset="1" stopColor="#ffcf8a" stopOpacity="0" />
        </radialGradient>

        <radialGradient id="sp-halo" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffcf8a" stopOpacity="0.42" />
          <stop offset="0.45" stopColor="#ffb13d" stopOpacity="0.14" />
          <stop offset="1" stopColor="#ffb13d" stopOpacity="0" />
        </radialGradient>

        <linearGradient id="sp-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffcf8a" stopOpacity="0.18" />
          <stop offset="0.6" stopColor="#ffcf8a" stopOpacity="0.06" />
          <stop offset="1" stopColor="#ffcf8a" stopOpacity="0" />
        </linearGradient>

        <radialGradient id="sp-lamp" cx="0.5" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#fff4dc" />
          <stop offset="1" stopColor="#f5a524" />
        </radialGradient>

        <linearGradient id="sp-chick" gradientUnits="userSpaceOnUse" x1="0" y1="-40" x2="0" y2="44">
          <stop offset="0" stopColor="#fffaf0" />
          <stop offset="0.55" stopColor="#ffedc8" />
          <stop offset="1" stopColor="#e8c48d" />
        </linearGradient>

        <radialGradient id="sp-vignette" cx="0.5" cy="0.45" r="0.75">
          <stop offset="0.42" stopColor="#02040a" stopOpacity="0" />
          <stop offset="1" stopColor="#02040a" stopOpacity="0.6" />
        </radialGradient>

        <filter id="sp-soft" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="16" />
        </filter>
        <filter id="sp-blur-2" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
        <filter id="sp-blur-6" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="6" />
        </filter>

        <filter id="sp-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="11" />
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncA type="linear" slope="0.045" />
          </feComponentTransfer>
        </filter>
      </defs>

      {/* 1. Vách ván dọc */}
      <rect width="900" height="900" fill="url(#sp-wall)" />

      {/* ván dọc */}
      <g stroke="#0e141d" strokeWidth="2" opacity="0.9">
        <path d="M70 140 V614" />
        <path d="M150 140 V614" />
        <path d="M230 140 V614" />
        <path d="M310 140 V614" />
        <path d="M390 140 V614" />
        <path d="M470 140 V614" />
        <path d="M550 140 V614" />
        <path d="M630 140 V614" />
        <path d="M710 140 V614" />
        <path d="M790 140 V614" />
      </g>
      {/* thanh giằng ngang */}
      <rect y="512" width="900" height="9" fill="#0b0f16" />
      <rect y="512" width="900" height="1.5" fill="#1b2532" opacity="0.5" />

      {/* 2. Cửa sổ nhìn ra sân ban đêm — bên trái để mobile không bị cắt mất */}
      <g>
        <rect x="246" y="268" width="188" height="204" rx="3" fill="#0a0f17" />
        <rect x="260" y="282" width="160" height="176" fill="url(#sp-night)" />
        <g fill="#dfe8f2">
          <circle cx="290" cy="306" r="1.4" opacity="0.7" />
          <circle cx="340" cy="296" r="1" opacity="0.5" />
          <circle cx="388" cy="318" r="1.2" opacity="0.6" />
          <circle cx="312" cy="336" r="0.9" opacity="0.45" />
          <circle cx="362" cy="350" r="1.1" opacity="0.55" />
        </g>
        {/* chuồng phía xa + hàng rào ngoài sân */}
        <g fill="#060a11">
          <path d="M264 458 V418 L304 392 L344 418 V458 Z" />
          <path d="M362 458 V430 L392 410 L422 430 V458 Z" />
          <path d="M250 446 h180" stroke="#060a11" strokeWidth="3" />
          <path
            d="M262 458 v-14 M300 458 v-14 M338 458 v-14 M376 458 v-14 M410 458 v-14"
            stroke="#060a11"
            strokeWidth="2.5"
          />
        </g>
        {/* khung chữ thập + ánh trăng viền */}
        <g stroke="#0a0f17" strokeWidth="5">
          <path d="M340 282 V458" />
          <path d="M260 370 H420" />
        </g>
        <rect
          x="260"
          y="282"
          width="160"
          height="176"
          fill="none"
          stroke="#22303f"
          strokeWidth="2"
          opacity="0.55"
        />
      </g>

      {/* 2b. Đồ nghề treo tường cho vách bớt trống */}
      {/* bảng ghi chú treo vách */}
      <g>
        <path d="M600 300 v14" stroke="#33414f" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="562" y="318" width="76" height="94" rx="5" fill="#141d28" />
        <rect
          x="562"
          y="318"
          width="76"
          height="94"
          rx="5"
          fill="none"
          stroke="#33414f"
          strokeWidth="2"
        />
        <rect
          x="586"
          y="310"
          width="28"
          height="15"
          rx="3"
          fill="#3d4c5b"
          stroke="#5a6a7a"
          strokeWidth="1.2"
        />
        <g stroke="#425364" strokeWidth="1.6" strokeLinecap="round" opacity="0.8">
          <path d="M574 348 h52" />
          <path d="M574 362 h44" />
          <path d="M574 376 h48" />
          <path d="M574 390 h34" />
        </g>
        <path
          d="M566 322 a8 8 0 0 1 8 -6"
          stroke="#ffcf8a"
          strokeWidth="1.8"
          fill="none"
          opacity="0.22"
        />
      </g>

      {/* đồng hồ treo tường, phải đèn */}
      <g>
        <circle cx="716" cy="392" r="27" fill="#0d141d" />
        <circle cx="716" cy="392" r="27" fill="none" stroke="#2b3a4a" strokeWidth="2" />
        <circle cx="716" cy="392" r="22" fill="#101a24" stroke="#26343f" strokeWidth="1" />
        <g stroke="#5c6f82" strokeWidth="1.3" strokeLinecap="round">
          <path d="M716 373 v4" />
          <path d="M716 407 v4" />
          <path d="M697 392 h4" />
          <path d="M731 392 h4" />
          <path d="M703 379 l3 3" />
          <path d="M726 402 l3 3" />
          <path d="M726 379 l3 -3" />
          <path d="M703 402 l-3 3" />
        </g>
        <path d="M716 392 L704 381" stroke="#f5a524" strokeWidth="2" strokeLinecap="round" />
        <circle cx="716" cy="392" r="2.4" fill="#f5a524" />
        <path
          d="M696 374 a27 27 0 0 1 18 -9"
          stroke="#ffcf8a"
          strokeWidth="2"
          fill="none"
          opacity="0.22"
        />
      </g>

      {/* kệ gỗ + hũ/hộp đặt cạnh cửa sổ */}
      <g>
        <rect x="596" y="486" width="186" height="9" rx="2" fill="#0b1017" />
        <rect
          x="596"
          y="486"
          width="186"
          height="9"
          rx="2"
          fill="none"
          stroke="#33414f"
          strokeWidth="1.2"
        />
        <g stroke="#1b2532" strokeWidth="4" strokeLinecap="round">
          <path d="M622 495 v15" />
          <path d="M756 495 v15" />
        </g>
        {/* hũ thủy tinh tối, vai tròn */}
        <g fill="#1d2938" stroke="#33414f" strokeWidth="1.2">
          <path d="M614 486 v-18 q0 -6 6 -6 h14 q6 0 6 6 v18 Z" />
          <rect x="619" y="451" width="16" height="9" rx="2" />
          <path d="M654 486 v-12 q0 -5 5 -5 h12 q5 0 5 5 v12 Z" />
          <rect x="659" y="460" width="12" height="8" rx="2" />
        </g>
        {/* hũ nhựa amber bắt sáng */}
        <g fill="#3a2a16" stroke="#6b4f27" strokeWidth="1.2">
          <path d="M690 486 v-20 q0 -6 6 -6 h18 q6 0 6 6 v20 Z" />
          <rect x="697" y="451" width="16" height="9" rx="2" />
          <path d="M694 462 h24" stroke="#8a6634" strokeWidth="1.2" opacity="0.8" />
        </g>
        {/* bao thức ăn nhỏ úp nghiêng */}
        <path
          d="M744 486 v-24 l4 -5 h20 l4 5 v24 Z"
          fill="#232f3c"
          stroke="#33414f"
          strokeWidth="1.2"
        />
        <path d="M748 462 h20" stroke="#425364" strokeWidth="1.4" opacity="0.8" />
      </g>

      {/* 3. Đèn úm treo trên xà */}
      <g>
        <line
          x1="450"
          y1="0"
          x2="450"
          y2="330"
          stroke="#c9d3de"
          strokeWidth="3"
          strokeOpacity="0.55"
        />
        <path d="M396 344 L250 900 L650 900 L504 344 Z" fill="url(#sp-beam)" />
        <ellipse cx="450" cy="606" rx="290" ry="46" fill="url(#sp-pool)" />
        <circle cx="450" cy="404" r="300" fill="url(#sp-halo)" className="scene-halo" />
        {/* chao đèn: vòm úp, mép dưới ở y=340; bóng đèn treo thò ra dưới mép */}
        <path d="M394 340 h112 a56 34 0 0 0 -112 0 Z" fill="#f5a524" />
        <path d="M394 340 h112 a56 34 0 0 0 -112 0 Z" fill="url(#sp-lamp)" opacity="0.55" />
        <path d="M394 340 h112" stroke="#e08f1c" strokeWidth="2.5" />
        <circle cx="450" cy="354" r="10" fill="#fff4dc" />
        <circle cx="450" cy="354" r="22" fill="#fff4dc" opacity="0.18" filter="url(#sp-blur-2)" />
      </g>

      {/* 4. Bụi lơ lửng trong chùm sáng */}
      <g fill="#ffe0b0" className="scene-dust">
        <circle cx="412" cy="452" r="1.1" opacity="0.35" />
        <circle cx="474" cy="470" r="0.9" opacity="0.28" />
        <circle cx="438" cy="500" r="1.2" opacity="0.3" />
        <circle cx="492" cy="524" r="0.8" opacity="0.24" />
        <circle cx="424" cy="548" r="1" opacity="0.26" />
        <circle cx="466" cy="566" r="0.9" opacity="0.2" />
        <circle cx="404" cy="592" r="0.8" opacity="0.2" />
        <circle cx="486" cy="610" r="1" opacity="0.22" />
      </g>

      {/* 4b. Ánh đèn ấm loang trên vách */}
      <ellipse
        cx="450"
        cy="430"
        rx="330"
        ry="290"
        fill="#ffcf8a"
        opacity="0.05"
        filter="url(#sp-soft)"
      />

      {/* 5. Nền rơm + rơm rải */}
      <rect y="610" width="900" height="290" fill="url(#sp-floor)" />
      <rect
        y="606"
        width="900"
        height="12"
        fill="#05070a"
        opacity="0.55"
        filter="url(#sp-blur-2)"
      />
      {/* mảng tối/sáng loang trên nền để nền không phẳng lì */}
      <g filter="url(#sp-blur-6)">
        <ellipse cx="250" cy="700" rx="150" ry="52" fill="#000" opacity="0.11" />
        <ellipse cx="700" cy="742" rx="170" ry="58" fill="#000" opacity="0.1" />
        <ellipse cx="470" cy="668" rx="190" ry="46" fill="#ffcf8a" opacity="0.07" />
      </g>
      {/* bóng vách đổ xuống mép nền */}
      <rect
        y="610"
        width="900"
        height="26"
        fill="#05070a"
        opacity="0.35"
        filter="url(#sp-blur-2)"
      />

      {/* rơm rải: rơm nâu đậm */}
      <g stroke="#6a4a25" strokeLinecap="round" opacity="0.55">
        <path d="M96 660 l26 -8" strokeWidth="2" />
        <path d="M132 676 l22 -6" strokeWidth="1.6" />
        <path d="M200 646 l30 -10" strokeWidth="2.2" />
        <path d="M268 682 l24 -8" strokeWidth="1.6" />
        <path d="M344 640 l26 -9" strokeWidth="2" />
        <path d="M420 678 l30 -9" strokeWidth="1.8" />
        <path d="M506 648 l24 -8" strokeWidth="2" />
        <path d="M580 684 l28 -9" strokeWidth="1.6" />
        <path d="M664 652 l26 -9" strokeWidth="2" />
        <path d="M742 676 l30 -8" strokeWidth="1.8" />
        <path d="M806 642 l22 -8" strokeWidth="2" />
        <path d="M118 722 l34 -11" strokeWidth="2.2" />
        <path d="M252 742 l30 -10" strokeWidth="2" />
        <path d="M392 716 l32 -10" strokeWidth="2.2" />
        <path d="M520 748 l28 -9" strokeWidth="1.8" />
        <path d="M648 726 l30 -10" strokeWidth="2" />
        <path d="M792 752 l28 -9" strokeWidth="1.8" />
        <path d="M152 800 l34 -11" strokeWidth="2.2" />
        <path d="M360 812 l30 -10" strokeWidth="2" />
        <path d="M560 806 l36 -11" strokeWidth="2.2" />
        <path d="M714 820 l28 -9" strokeWidth="1.8" />
      </g>
      {/* rơm khô bắt sáng quanh vũng đèn */}
      <g stroke="#9a7338" strokeLinecap="round" opacity="0.6">
        <path d="M332 634 l22 -7" strokeWidth="2.2" />
        <path d="M396 664 l26 -8" strokeWidth="2" />
        <path d="M452 630 l20 -6" strokeWidth="2.4" />
        <path d="M500 690 l24 -8" strokeWidth="2" />
        <path d="M556 656 l22 -7" strokeWidth="2.2" />
        <path d="M300 700 l18 -6" strokeWidth="1.8" />
        <path d="M604 704 l22 -7" strokeWidth="1.8" />
        <path d="M430 742 l24 -8" strokeWidth="2" />
      </g>
      {/* rơm tiền cảnh nhòe */}
      <g stroke="#4a3519" strokeLinecap="round" opacity="0.5" filter="url(#sp-blur-6)">
        <path d="M-20 884 q60 -40 110 -26" strokeWidth="5" />
        <path d="M60 900 q40 -46 96 -34" strokeWidth="4" />
        <path d="M800 890 q70 -40 130 -22" strokeWidth="6" />
        <path d="M760 906 q30 -34 80 -30" strokeWidth="4" />
      </g>

      {/* 6. Ba gà con, tâm dưới đèn */}
      <Chick x={378} y={558} scale={0.95} pose="left" delay={0} />
      <Chick x={452} y={566} scale={1.02} pose="right" delay={1.4} />
      <Chick x={532} y={568} scale={0.78} pose="left" delay={2.8} />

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
  pose: "left" | "right";
  delay: number;
}) {
  const mirrored = pose === "right";

  // Thứ tự vẽ: đuôi → mào → đầu → mắt → thân → cánh → mỏ → chân.
  // Đầu vẽ trước thân để thân che mép dưới đầu, silhouette liền một khối.
  const body = (
    <path
      d="M-30 24 C-34 2 -22 -12 0 -14 C22 -16 33 -4 33 14 C33 33 16 45 -2 45 C-18 45 -28 36 -30 24 Z"
      fill="url(#sp-chick)"
      stroke="#e8c48d"
      strokeWidth="1.1"
    />
  );

  const wing = (
    <path
      d="M2 8 C18 6 26 14 26 22 C22 24 20 22 17 24 C14 26 10 22 6 23 C0 22 -2 14 2 8 Z"
      fill="#f1cf9b"
      opacity="0.8"
    />
  );

  const headPart = (
    <>
      {/* mào: 3 vệt lông nhọn vểnh lên, vẽ trước đầu nên chân mào bị đầu che */}
      <g fill="#eebf7f" stroke="#dfa765" strokeWidth="0.6">
        <ellipse cx="-19" cy="-40" rx="3.4" ry="5.6" transform="rotate(-24 -19 -40)" />
        <ellipse cx="-13.5" cy="-42" rx="3.6" ry="6" transform="rotate(-4 -13.5 -42)" />
        <ellipse cx="-8" cy="-39.5" rx="3.2" ry="5.2" transform="rotate(18 -8 -39.5)" />
      </g>
      {/* mỏ: vẽ TRƯỚC đầu, không viền — chân mỏ nằm trong đầu nên mỏ liền mũi */}
      <path d="M-23 -30 L-42 -25 L-23 -19 Z" fill="#f2a13c" />
      <circle cx="-14" cy="-24" r="15" fill="url(#sp-chick)" stroke="#e8c48d" strokeWidth="1.1" />
      <circle cx="-20.5" cy="-29" r="2.8" fill="#241708" />
      <circle cx="-21.4" cy="-30" r="1.05" fill="#fff8ea" />
    </>
  );

  const legs = (
    <g stroke="#e8a04b" strokeWidth="3" strokeLinecap="round" fill="none">
      <path d="M-9 44 v9 M-9 53 l-5.5 3.5 M-9 53 l5.5 3.5" />
      <path d="M9 44 v9 M9 53 l-5.5 3.5 M9 53 l5.5 3.5" />
    </g>
  );

  return (
    // Lớp ngoài chỉ để CSS nhấp nhô; transform vẽ nằm ở lớp trong.
    <g className="scene-chick" style={{ animationDelay: `${delay}s` }}>
      <g transform={`translate(${x} ${y}) scale(${scale})`}>
        <ellipse
          cx="-2"
          cy="56"
          rx="34"
          ry="7"
          fill="#000"
          opacity="0.4"
          filter="url(#sp-blur-2)"
        />

        <g transform={mirrored ? "scale(-1 1)" : undefined}>
          {headPart}
          {body}
          {wing}
          {legs}
        </g>
      </g>
    </g>
  );
}
