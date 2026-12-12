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
          <stop offset="0" stopColor="#ffd79a" stopOpacity="0.38" />
          <stop offset="0.58" stopColor="#ffbe63" stopOpacity="0.14" />
          <stop offset="1" stopColor="#ffcf8a" stopOpacity="0" />
        </radialGradient>

        <radialGradient id="sp-halo" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffd594" stopOpacity="0.48" />
          <stop offset="0.45" stopColor="#ffb13d" stopOpacity="0.17" />
          <stop offset="1" stopColor="#ffb13d" stopOpacity="0" />
        </radialGradient>

        <linearGradient id="sp-beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffd89c" stopOpacity="0.22" />
          <stop offset="0.58" stopColor="#ffcf8a" stopOpacity="0.08" />
          <stop offset="1" stopColor="#ffcf8a" stopOpacity="0" />
        </linearGradient>

        <radialGradient id="sp-lamp" cx="0.5" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#fff4dc" />
          <stop offset="1" stopColor="#f5a524" />
        </radialGradient>

        {/* Lông gà con bắt sáng đèn úm từ trên xuống */}
        <radialGradient id="sp-chick" cx="0.42" cy="0.22" r="0.78">
          <stop offset="0" stopColor="#fffdf6" />
          <stop offset="0.48" stopColor="#ffefc7" />
          <stop offset="0.84" stopColor="#f0ca8b" />
          <stop offset="1" stopColor="#d9a662" />
        </radialGradient>

        <linearGradient id="sp-chick-wing" x1="0" y1="0" x2="0.2" y2="1">
          <stop offset="0" stopColor="#f8dca4" />
          <stop offset="1" stopColor="#dca762" />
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
          <circle
            cx="290"
            cy="306"
            r="1.5"
            className="scene-star"
            style={{ animationDelay: "0s" }}
          />
          <circle
            cx="340"
            cy="296"
            r="1.1"
            className="scene-star"
            style={{ animationDelay: "1.4s" }}
          />
          <circle
            cx="388"
            cy="318"
            r="1.3"
            className="scene-star"
            style={{ animationDelay: "2.7s" }}
          />
          <circle
            cx="312"
            cy="336"
            r="1"
            className="scene-star"
            style={{ animationDelay: "0.8s" }}
          />
          <circle
            cx="362"
            cy="350"
            r="1.2"
            className="scene-star"
            style={{ animationDelay: "3.5s" }}
          />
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

      {/* 3. Đèn úm treo trên xà — đung đưa cực nhẹ như có luồng gió ấm */}
      <g className="scene-lamp">
        <line
          x1="450"
          y1="0"
          x2="450"
          y2="330"
          stroke="#c9d3de"
          strokeWidth="3"
          strokeOpacity="0.55"
        />
        <path d="M396 344 L236 900 L664 900 L504 344 Z" fill="url(#sp-beam)" />
        <ellipse cx="450" cy="610" rx="300" ry="50" fill="url(#sp-pool)" />
        <circle cx="450" cy="404" r="306" fill="url(#sp-halo)" className="scene-halo" />
        {/* chao đèn: vòm úp, mép dưới ở y=340; bóng đèn treo thò ra dưới mép */}
        <path d="M394 340 h112 a56 34 0 0 0 -112 0 Z" fill="#f5a524" />
        <path d="M394 340 h112 a56 34 0 0 0 -112 0 Z" fill="url(#sp-lamp)" opacity="0.55" />
        <path d="M394 340 h112" stroke="#e08f1c" strokeWidth="2.5" />
        <circle cx="450" cy="354" r="10.5" fill="#fff6e3" />
        <circle cx="450" cy="354" r="24" fill="#fff4dc" opacity="0.24" filter="url(#sp-blur-2)" />
      </g>

      {/* 4. Bụi lơ lửng + 4 đốm lửa ấm nằm trực tiếp trong hệ toạ độ SVG (giữ đúng tỷ lệ mọi mức zoom) */}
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
      <g fill="#ffd9a0" filter="url(#sp-blur-2)">
        <circle cx="348" cy="608" r="2.6" className="svg-ember svg-ember-1" />
        <circle cx="424" cy="616" r="2.2" className="svg-ember svg-ember-2" />
        <circle cx="494" cy="612" r="2.5" className="svg-ember svg-ember-3" />
        <circle cx="562" cy="604" r="2.1" className="svg-ember svg-ember-4" />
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

      {/* 5b. Hạt cám vàng rải bên trái chân chú gà mổ thóc + vòng rơm ổ nhỏ cho chú gà út */}
      <g fill="#f0b64e" opacity="0.9">
        <ellipse cx="309" cy="624" rx="2.7" ry="1.4" transform="rotate(-14 309 624)" />
        <ellipse cx="318" cy="627" rx="2.3" ry="1.2" transform="rotate(16 318 627)" />
        <ellipse cx="302" cy="628" rx="2.2" ry="1.2" transform="rotate(9 302 628)" />
        <ellipse cx="325" cy="623" rx="2.1" ry="1.1" transform="rotate(-20 325 623)" />
        <ellipse cx="313" cy="621" rx="1.9" ry="1" transform="rotate(6 313 621)" />
      </g>
      <g stroke="#a67c3c" strokeLinecap="round" fill="none" opacity="0.58">
        <path d="M518 620 q38 14 78 2" strokeWidth="2.2" />
        <path d="M526 626 q32 10 66 -2" strokeWidth="1.8" />
        <path d="M534 614 q26 11 54 1" strokeWidth="1.6" />
      </g>

      {/* 6. Ba gà con 3 dáng riêng dưới ánh đèn úm */}
      <PeckingChick x={366} y={566} />
      <AlertChick x={456} y={564} />
      <SleepingChick x={558} y={598} />

      {/* 8. Vignette + grain */}
      <rect width="900" height="900" fill="url(#sp-vignette)" />
      <rect width="900" height="900" filter="url(#sp-grain)" opacity="0.5" />
    </svg>
  );
}

/** Chú gà bên trái: quay mặt sang trái về cụm hạt thóc, cúi sâu mổ 2 nhịp, ngẩng đầu ngó quanh + nháy mắt + nhún cánh. */
function PeckingChick({ x, y }: { x: number; y: number }) {
  return (
    <g className="scene-chick">
      <g transform={`translate(${x} ${y})`}>
        {/* bóng đổ trên nền rơm */}
        <ellipse
          cx="-2"
          cy="57"
          rx="33"
          ry="7"
          fill="#000"
          opacity="0.42"
          filter="url(#sp-blur-2)"
        />

        {/* chân đứng vững hơi bước tới giữ trọng tâm khi cúi mổ */}
        <g
          stroke="#e69a43"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        >
          <path d="M-8 40 l-1.5 14.5 m0 0 l-6 3.2 m6 -3.2 l5.5 3.2 m-5.5 -3.2 l-0.5 3.8" />
          <path d="M9 39 l2 15 m0 0 l-5 3.4 m5 -3.4 l6 3.2 m-6 -3.2 l-0.5 4" />
        </g>

        {/* thân + cổ + đầu liền khối hướng trái, xoay quanh khớp hông (-4, 34) để mỏ chạm sát hạt */}
        <g className="chick-peck-pivot">
          {/* chỏm lông tơ mềm cắm sâu vào đỉnh đầu (vẽ trước đầu nên không bao giờ hở) */}
          <path
            d="M-11 -20 C-10 -32 -15 -34 -17 -28 C-20 -34 -25 -31 -22 -21 Z"
            fill="#f7d698"
            stroke="#e4b773"
            strokeWidth="0.7"
            strokeLinejoin="round"
          />
          {/* mỏ 2 mảnh nhỏ gọn cân tỷ lệ với chú gà giữa, hướng sang trái */}
          <path
            d="M-28 -16.5 C-33.5 -16 -36.5 -13 -35.5 -10.5 C-32.5 -9.8 -29.5 -10.5 -27.5 -11.5 Z"
            fill="#f39c34"
          />
          <path
            d="M-27.5 -11.5 C-31.5 -10.8 -33.5 -9.8 -32.8 -8.6 C-30.5 -7.8 -28 -8.8 -26.5 -10 Z"
            fill="#d97d1e"
          />

          {/* silhouette đầu-cổ-thân-đuôi liền một nét hữu cơ hướng trái */}
          <path
            d="M31 12
               C33 2 27 -8 16 -9
               C9 -10 3 -12 -1 -19
               C-5 -27 -14 -30 -22 -26
               C-30 -22 -31 -13 -28 -5
               C-26 1 -27 8 -24 18
               C-20 33 -9 42 5 42
               C20 42 29 33 32 22
               C35 19 37 14 33 12 Z"
            fill="url(#sp-chick)"
            stroke="#e4ba7a"
            strokeWidth="1"
          />
          {/* ánh đèn úm viền mềm sống lưng & đỉnh đầu */}
          <path
            d="M24 2 C17 -6 5 -9 -3 -18 C-8 -25 -15 -27 -21 -24"
            fill="none"
            stroke="#fffaf0"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.55"
          />

          {/* cánh nhỏ nhún nhẹ khi mổ và khi rướn cổ ngó quanh */}
          <g className="chick-peck-wing">
            <path
              d="M19 10 C9 4 -4 7 -9 16 C-6 22 -2 22 2 24 C6 26 11 23 15 24 C21 23 23 15 19 10 Z"
              fill="url(#sp-chick-wing)"
              opacity="0.88"
            />
          </g>

          {/* má ửng ấm + mắt đen + mi chớp tự nhiên */}
          <ellipse cx="-17.5" cy="-10" rx="4" ry="2.4" fill="#f49a68" opacity="0.28" />
          <circle cx="-21" cy="-16" r="2.6" fill="#231608" />
          <circle cx="-21.9" cy="-17" r="1" fill="#fff8ea" />
          <rect
            x="-24.5"
            y="-19.5"
            width="7"
            height="7"
            rx="2.6"
            fill="#fce8be"
            className="chick-peck-blink"
          />
        </g>
      </g>
    </g>
  );
}

/** Chú gà ở giữa (nhân vật chính dưới đèn): tròn đầy, chớp mắt tự nhiên, nghiêng đầu & nhún cánh. */
function AlertChick({ x, y }: { x: number; y: number }) {
  return (
    <g className="scene-chick">
      <g transform={`translate(${x} ${y})`}>
        <ellipse
          cx="0"
          cy="58"
          rx="38"
          ry="7.8"
          fill="#000"
          opacity="0.45"
          filter="url(#sp-blur-2)"
        />

        {/* chân ngắn mũm mĩm */}
        <g
          stroke="#e69a43"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        >
          <path d="M-10 42 v13 m0 0 l-6 3.5 m6 -3.5 l5.5 3.5 m-5.5 -3.5 v4.2" />
          <path d="M10 42 v13 m0 0 l-5.5 3.5 m5.5 -3.5 l6 3.5 m-6 -3.5 v4.2" />
        </g>

        <g className="chick-alert-body">
          {/* thân bầu mũm mĩm có chỏm lông đuôi mềm bên trái */}
          <path
            d="M-33 17
               C-37 13 -37 6 -31 5
               C-29 -7 -17 -16 0 -17
               C19 -17 33 -5 33 14
               C33 34 19 45 0 45
               C-19 45 -32 34 -33 17 Z"
            fill="url(#sp-chick)"
            stroke="#e4ba7a"
            strokeWidth="1.05"
          />
          {/* vệt sáng ấm của đèn úm trên vai & ngực */}
          <path
            d="M-21 -3 C-10 -12 8 -13 21 -5"
            fill="none"
            stroke="#fffaf0"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.52"
          />

          {/* phần đầu nối mượt cổ — nghiêng nhẹ tò mò */}
          <g className="chick-alert-head">
            {/* chỏm lông mào tơ 3 tia mềm */}
            <path
              d="M-1 -38 C-4 -46 2 -48 4 -42 C6 -48 12 -46 10 -39 C13 -43 17 -40 13 -35"
              fill="#f7d698"
              stroke="#e4b773"
              strokeWidth="0.7"
              strokeLinejoin="round"
            />
            {/* mỏ ngắn bo tròn 2 mảnh hướng phải */}
            <path d="M18 -27 C26 -27 31 -23 29 -19.5 C25 -18.5 20 -19.5 17 -21 Z" fill="#f39c34" />
            <path d="M17 -21 C22 -20 26 -19 25 -17 C22 -16 18 -17 16 -19 Z" fill="#d97d1e" />
            {/* đầu + cổ nối liền ngực */}
            <path
              d="M-14 -12
                 C-17 -26 -8 -39 6 -39
                 C19 -39 26 -28 24 -16
                 C22 -6 14 0 2 0
                 C-8 0 -13 -5 -14 -12 Z"
              fill="url(#sp-chick)"
            />
            <path
              d="M-10 -28 C-4 -36 8 -38 16 -33"
              fill="none"
              stroke="#fffdf7"
              strokeWidth="1.5"
              strokeLinecap="round"
              opacity="0.6"
            />
            {/* má ửng ấm */}
            <ellipse cx="9.5" cy="-18" rx="4.6" ry="2.7" fill="#f49a68" opacity="0.28" />
            {/* mắt + mi chớp tự nhiên */}
            <circle cx="13.5" cy="-24.5" r="3" fill="#231608" />
            <circle cx="14.5" cy="-25.6" r="1.15" fill="#fff8ea" />
            <rect
              x="9.5"
              y="-28.5"
              width="8"
              height="8"
              rx="3"
              fill="#fce8be"
              className="chick-blink-lid"
            />
          </g>

          {/* cánh lông mềm khẽ vẫy/nhún */}
          <g className="chick-alert-wing">
            <path
              d="M-16 8 C-5 2 10 5 15 16 C12 22 7 22 3 25 C-2 27 -7 23 -12 25 C-19 24 -21 15 -16 8 Z"
              fill="url(#sp-chick-wing)"
              opacity="0.9"
            />
          </g>
        </g>
      </g>
    </g>
  );
}

/** Chú gà út bên phải: nằm ổ thu chân xuống rơm sưởi ấm, mắt nhắm cong, thở phập phồng nhẹ. */
function SleepingChick({ x, y }: { x: number; y: number }) {
  return (
    <g className="scene-chick">
      <g transform={`translate(${x} ${y})`}>
        <ellipse
          cx="0"
          cy="24"
          rx="34"
          ry="7.5"
          fill="#000"
          opacity="0.46"
          filter="url(#sp-blur-2)"
        />

        {/* đầu ngón chân nhỏ lấp ló dưới lông */}
        <g stroke="#d98c39" strokeWidth="2.2" strokeLinecap="round" opacity="0.85">
          <path d="M-12 22 l-4 2.2 M-12 22 l2 2.5" />
          <path d="M6 23 l-3 2.2 M6 23 l3.5 2" />
        </g>

        <g className="chick-sleep-breathe">
          {/* thân nằm ổ tròn thấp, hướng sang trái về phía đèn úm */}
          <path
            d="M-30 9
               C-30 -6 -16 -16 2 -16
               C19 -16 32 -6 33 7
               C36 8 36 14 31 16
               C28 22 15 24 -1 24
               C-18 24 -30 19 -30 9 Z"
            fill="url(#sp-chick)"
            stroke="#e2b776"
            strokeWidth="1"
          />
          <path
            d="M-15 -10 C-2 -15 14 -14 24 -6"
            fill="none"
            stroke="#fffaf0"
            strokeWidth="1.5"
            strokeLinecap="round"
            opacity="0.5"
          />

          {/* cánh ôm sát thân */}
          <path
            d="M-4 3 C8 -1 21 3 24 11 C20 16 14 16 9 18 C3 19 -4 15 -6 10 C-7 7 -6 4 -4 3 Z"
            fill="url(#sp-chick-wing)"
            opacity="0.86"
          />

          {/* đầu rúc nhẹ vào ngực, gật gù êm theo nhịp thở */}
          <g className="chick-sleep-head">
            <path
              d="M-24 -22 C-26 -28 -21 -29 -19 -24 C-17 -29 -12 -27 -14 -21"
              fill="#f7d698"
              stroke="#e4b773"
              strokeWidth="0.65"
              strokeLinejoin="round"
            />
            {/* mỏ nhỏ hướng trái */}
            <path d="M-31 -10 C-37 -9.5 -40 -7 -38 -5 C-35 -4 -31 -5 -29 -6.5 Z" fill="#f09832" />
            {/* đầu tròn mềm */}
            <path
              d="M-32 -8
                 C-32 -20 -22 -27 -11 -26
                 C0 -25 5 -16 3 -6
                 C1 3 -8 7 -18 6
                 C-27 5 -32 0 -32 -8 Z"
              fill="url(#sp-chick)"
            />
            {/* má ửng ấm + mắt nhắm cong yên bình */}
            <ellipse cx="-18" cy="-6" rx="4.2" ry="2.4" fill="#f49a68" opacity="0.3" />
            <path
              d="M-25.5 -11.5 Q-21.5 -8.2 -17.5 -11.5"
              fill="none"
              stroke="#3b2611"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>
        </g>

        {/* 3 chữ z z z bay lững lờ phía trên chú gà đang ngủ */}
        <g
          fill="none"
          stroke="#ffe4b5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M-20 -26 h5 l-5 6 h5" strokeWidth="1.5" className="chick-zzz chick-zzz-1" />
          <path d="M-15 -34 h6 l-6 7 h6" strokeWidth="1.6" className="chick-zzz chick-zzz-2" />
          <path d="M-8 -43 h7 l-7 8 h7" strokeWidth="1.7" className="chick-zzz chick-zzz-3" />
        </g>
      </g>
    </g>
  );
}
