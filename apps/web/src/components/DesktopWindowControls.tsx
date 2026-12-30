import { Copy, Minus, Settings, Square, X } from "lucide-react";
import { getDesktopBridge, toggleDesktopMaximizeSmooth } from "../lib/desktop";
import { cn } from "../lib/utils";

/**
 * Cụm nút điều khiển cửa sổ nổi phong cách Launcher (Cài đặt máy chủ · Thu nhỏ · Phóng to · Đóng).
 * Chỉ hiển thị khi ứng dụng chạy bên trong Electron (Smart Poultry Desktop).
 */
export function DesktopWindowControls({
  variant = "topbar",
  maximized = false,
  className,
}: {
  variant?: "scene" | "topbar";
  maximized?: boolean;
  className?: string;
}) {
  const bridge = getDesktopBridge();
  if (!bridge) return null;

  const isScene = variant === "scene";
  const btnBase = isScene
    ? "desktop-no-drag inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-black/40 text-[color:var(--scene-ink-soft)] backdrop-blur-md transition-colors duration-150 hover:border-white/30 hover:bg-black/60 hover:text-[color:var(--scene-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)]"
    : "desktop-no-drag inline-flex h-8 w-8 items-center justify-center rounded-full border border-border/80 bg-secondary/65 text-muted-foreground transition-colors duration-150 hover:border-foreground/25 hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60";

  const closeExtra = isScene
    ? "hover:border-critical/65 hover:bg-critical/85 hover:text-white"
    : "hover:border-critical/60 hover:bg-critical hover:text-white";

  return (
    <div
      className={cn("desktop-no-drag flex items-center gap-1.5", className)}
      role="group"
      aria-label="Điều khiển cửa sổ ứng dụng Desktop"
    >
      <button
        type="button"
        onClick={() => void bridge.openSettings?.()}
        title="Cấu hình máy chủ Backend (Ctrl+,)"
        aria-label="Cấu hình máy chủ Backend"
        className={btnBase}
      >
        <Settings className="h-3.5 w-3.5" aria-hidden />
      </button>
      <button
        type="button"
        onClick={() => void bridge.minimizeWindow?.()}
        title="Thu nhỏ cửa sổ"
        aria-label="Thu nhỏ cửa sổ"
        className={btnBase}
      >
        <Minus className="h-3.5 w-3.5" aria-hidden />
      </button>
      <button
        type="button"
        onClick={() => void toggleDesktopMaximizeSmooth(maximized)}
        title={maximized ? "Khôi phục kích thước cửa sổ" : "Phóng to cửa sổ"}
        aria-label={maximized ? "Khôi phục kích thước cửa sổ" : "Phóng to cửa sổ"}
        className={btnBase}
      >
        {maximized ? (
          <Copy className="h-3.5 w-3.5" aria-hidden />
        ) : (
          <Square className="h-3 w-3" aria-hidden />
        )}
      </button>
      <button
        type="button"
        onClick={() => void bridge.closeWindow?.()}
        title="Đóng cửa sổ (thu nhỏ xuống khay hệ thống)"
        aria-label="Đóng cửa sổ"
        className={cn(btnBase, closeExtra)}
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}
