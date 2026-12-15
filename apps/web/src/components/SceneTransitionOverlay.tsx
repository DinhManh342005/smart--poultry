import { useEffect, useLayoutEffect, useRef } from "react";
import { findVisibleBrandLogo, type LogoMorphSnapshot } from "../lib/logoMorph";
import { Logo } from "./Logo";

/**
 * Hiệu ứng giao thoa Logo (Shared-Logo FLIP Morph) giữa màn Đăng nhập và Dashboard.
 * Đo toạ độ thực của Logo nguồn và Logo đích, cho Logo nổi trượt + co giãn khớp từng pixel
 * thuần GPU (transform + opacity), đồng bộ thu gọn khung panel trái về bề rộng Sidebar.
 */
export function SceneTransitionOverlay({
  snapshot,
  onComplete,
}: {
  snapshot: LogoMorphSnapshot;
  onComplete: () => void;
}) {
  const logoWrapRef = useRef<HTMLDivElement>(null);
  const panelWrapRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useLayoutEffect(() => {
    const logoWrap = logoWrapRef.current;
    const panelWrap = panelWrapRef.current;
    const veil = veilRef.current;
    const destLogo = findVisibleBrandLogo();

    if (!logoWrap || !destLogo) {
      onCompleteRef.current();
      return;
    }

    const toRect = destLogo.getBoundingClientRect();
    const { fromRect, direction, panelWidth } = snapshot;

    // Ẩn tạm logo đích để không bao giờ xuất hiện 2 logo chồng nhau trong lúc morph
    const prevOpacity = destLogo.style.opacity;
    destLogo.style.opacity = "0";

    const dx = fromRect.left - toRect.left;
    const dy = fromRect.top - toRect.top;
    const scale = toRect.width > 0 ? fromRect.width / toRect.width : 1;

    logoWrap.style.left = `${toRect.left}px`;
    logoWrap.style.top = `${toRect.top}px`;
    logoWrap.style.width = `${toRect.width}px`;
    logoWrap.style.height = `${toRect.height}px`;
    logoWrap.style.transformOrigin = "top left";
    logoWrap.style.transition = "none";
    logoWrap.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;

    // Đồng bộ thu gọn khung Panel bên trái (448px) → Sidebar Dashboard (240px / 68px)
    if (panelWrap) {
      const sidebar = document.querySelector<HTMLElement>(".app-shell-sidebar");
      const sidebarWidth = sidebar ? sidebar.getBoundingClientRect().width : 0;
      if (direction === "to-app" && panelWidth && sidebarWidth > 0) {
        panelWrap.style.display = "block";
        panelWrap.style.width = `${sidebarWidth}px`;
        panelWrap.style.transformOrigin = "left center";
        panelWrap.style.transition = "none";
        panelWrap.style.opacity = "0.96";
        panelWrap.style.transform = `scaleX(${(panelWidth / sidebarWidth).toFixed(4)})`;
      } else {
        panelWrap.style.display = "none";
      }
    }

    if (veil) {
      veil.style.transition = "none";
      veil.style.opacity = direction === "to-app" ? "0.9" : "0.78";
    }

    // Flush 1 frame để trình duyệt chốt trạng thái bắt đầu rồi chạy GPU transition mượt
    void logoWrap.offsetWidth;

    logoWrap.style.transition = "transform 430ms cubic-bezier(0.22, 1, 0.36, 1)";
    logoWrap.style.transform = "translate3d(0, 0, 0) scale(1)";

    if (panelWrap && panelWrap.style.display === "block") {
      panelWrap.style.transition =
        "transform 400ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease 210ms";
      panelWrap.style.transform = "scaleX(1)";
      panelWrap.style.opacity = "0";
    }

    if (veil) {
      veil.style.transition = "opacity 320ms cubic-bezier(0.22, 1, 0.36, 1) 40ms";
      veil.style.opacity = "0";
    }

    const timer = window.setTimeout(() => {
      destLogo.style.opacity = prevOpacity;
      onCompleteRef.current();
    }, 450);

    return () => {
      window.clearTimeout(timer);
      destLogo.style.opacity = prevOpacity;
    };
  }, [snapshot]);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      <div ref={veilRef} className="absolute inset-0 bg-background" />
      <div
        ref={panelWrapRef}
        className="absolute bottom-0 left-0 top-0 hidden border-r border-border bg-card shadow-xl"
      />
      <div ref={logoWrapRef} className="fixed will-change-transform">
        <Logo className="h-full w-full" />
      </div>
    </div>
  );
}
