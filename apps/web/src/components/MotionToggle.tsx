import { Accessibility } from "lucide-react";
import { useMotionPreference } from "../lib/motion";
import { cn } from "../lib/utils";

/**
 * Công tắc Giảm chuyển động dùng chung cho cả màn Đăng nhập và thanh header Dashboard.
 * Hiển thị rõ trạng thái bật/tắt bằng nền viền hổ phách + chấm chỉ báo + nhãn ngắn.
 */
export function MotionToggle({
  variant = "header",
  className,
}: {
  variant?: "header" | "scene";
  className?: string;
}) {
  const { reduced, toggle } = useMotionPreference();

  if (variant === "scene") {
    return (
      <button
        type="button"
        aria-pressed={reduced}
        onClick={toggle}
        aria-label={
          reduced ? "Đang giảm chuyển động — bấm để bật lại" : "Bật chế độ giảm chuyển động"
        }
        title={reduced ? "Đang giảm chuyển động — bấm để bật lại" : "Giảm chuyển động"}
        className={cn(
          "inline-flex h-9 items-center gap-2 rounded-full border px-3 text-xs font-medium backdrop-blur-md transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--ring)]",
          reduced
            ? "border-primary/65 bg-primary/20 text-[color:var(--scene-ember)] shadow-[0_0_16px_rgb(245_165_36_/_0.18)]"
            : "border-white/15 bg-black/35 text-[color:var(--scene-ink-soft)] hover:border-white/30 hover:bg-black/50 hover:text-[color:var(--scene-ink)]",
          className,
        )}
      >
        <span
          className={cn(
            "h-1.5 w-1.5 shrink-0 rounded-full transition-colors duration-200",
            reduced ? "bg-primary shadow-[0_0_6px_var(--primary)]" : "bg-white/40",
          )}
          aria-hidden
        />
        <Accessibility className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span className="hidden sm:inline">
          {reduced ? "Đang giảm chuyển động" : "Giảm chuyển động"}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      aria-pressed={reduced}
      onClick={toggle}
      aria-label={
        reduced ? "Đang giảm chuyển động — bấm để bật lại" : "Bật chế độ giảm chuyển động"
      }
      title={reduced ? "Đang giảm chuyển động — bấm để bật lại" : "Giảm chuyển động"}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
        reduced
          ? "border-primary/45 bg-primary/15 text-primary-text"
          : "border-border/80 bg-transparent text-muted-foreground hover:bg-secondary hover:text-foreground",
        className,
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 shrink-0 rounded-full transition-colors duration-150",
          reduced ? "bg-primary" : "bg-muted-foreground/40",
        )}
        aria-hidden
      />
      <Accessibility className="h-3.5 w-3.5 shrink-0" aria-hidden />
      <span className="hidden lg:inline">{reduced ? "Giảm CĐ: Bật" : "Giảm CĐ"}</span>
    </button>
  );
}
