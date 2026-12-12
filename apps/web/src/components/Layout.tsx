import type { ReactNode } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Accessibility,
  BellRing,
  Bird,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FileText,
  LayoutDashboard,
  LogOut,
  MapPinned,
  Moon,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Warehouse,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ROLE_LABELS } from "../api/labels";
import { useAuth } from "../auth/AuthContext";
import { navigate, useHashRoute } from "../hooks/useHashRoute";
import { cn } from "../lib/utils";
import { useMotionPreference } from "../lib/motion";
import { useSidebarPreference } from "../lib/sidebar";
import { useTheme } from "../theme/ThemeProvider";
import { Button } from "./ui/button";
import { Logo } from "./Logo";
import { SidebarNav } from "./SidebarNav";
import { useSlidingIndicator } from "../lib/useSlidingIndicator";

interface NavItem {
  path: string;
  label: string;
  icon: LucideIcon;
  badge?: string;
  disabled?: boolean;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Giám sát",
    items: [
      { path: "/", label: "Bảng điều khiển", icon: LayoutDashboard },
      { path: "/farms", label: "Trang trại", icon: MapPinned },
      { path: "/houses", label: "Chuồng trại", icon: Warehouse },
    ],
  },
  {
    label: "Vận hành",
    items: [
      { path: "/flocks", label: "Đàn gà", icon: Bird },
      { path: "/control", label: "Điều khiển", icon: SlidersHorizontal },
      { path: "/devices", label: "Thiết bị", icon: Cpu },
      { path: "/alerts", label: "Cảnh báo", icon: BellRing },
    ],
  },
  {
    label: "Phân tích",
    items: [
      { path: "/ai", label: "AI Insights", icon: Sparkles },
      { path: "/reports", label: "Báo cáo", icon: FileText },
    ],
  },
];

function pageBreadcrumb(route: string): { group?: string; title: string } {
  if (route === "/" || route === "") {
    return { group: "Giám sát", title: "Bảng điều khiển" };
  }
  if (route.startsWith("/farms")) {
    return { group: "Giám sát", title: "Trang trại" };
  }
  if (route.startsWith("/houses")) {
    return { group: "Giám sát", title: "Chuồng trại" };
  }
  if (route.startsWith("/flocks")) {
    return { group: "Vận hành", title: "Đàn gà" };
  }
  if (route.startsWith("/control")) {
    return { group: "Vận hành", title: "Điều khiển" };
  }
  if (route.startsWith("/devices")) {
    return { group: "Vận hành", title: "Thiết bị" };
  }
  if (route.startsWith("/alerts")) {
    return { group: "Vận hành", title: "Cảnh báo" };
  }
  if (route.startsWith("/ai")) {
    return { group: "Phân tích", title: "AI Insights" };
  }
  if (route.startsWith("/reports")) {
    return { group: "Phân tích", title: "Báo cáo" };
  }
  return { title: "Smart Poultry" };
}

function isActive(path: string, route: string): boolean {
  if (path === "/") {
    return route === "/" || route === "";
  }
  return route === path || route.startsWith(`${path}/`);
}

export function Layout({ children }: { children: ReactNode }) {
  const route = useHashRoute();
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const { reduced } = useMotionPreference();
  const { collapsed, toggle: toggleSidebar } = useSidebarPreference();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tip, setTip] = useState<{ label: string; top: number; left: number } | null>(null);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  const showTip = useCallback((label: string, element: HTMLElement) => {
    const rect = element.getBoundingClientRect();
    setTip({ label, top: rect.top + rect.height / 2, left: rect.right + 10 });
  }, []);
  const hideTip = useCallback(() => setTip(null), []);
  const handleToggleSidebar = useCallback(() => {
    setTip(null);
    toggleSidebar();
  }, [toggleSidebar]);
  const activeNavPath =
    NAV_GROUPS.flatMap((group) => group.items).find(
      (item) => !item.disabled && isActive(item.path, route),
    )?.path ?? "";
  const [mobileNavRef, mobileIndicatorRef] = useSlidingIndicator<HTMLElement>(activeNavPath);
  const crumb = pageBreadcrumb(route);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar (desktop) */}
      <aside
        className={cn(
          "app-shell-sidebar relative hidden shrink-0 flex-col border-r border-border bg-card md:sticky md:top-0 md:flex md:h-screen",
          collapsed ? "w-[68px]" : "w-60",
          !reduced && "transition-[width] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]",
        )}
      >
        <button
          type="button"
          onClick={handleToggleSidebar}
          aria-label={collapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"}
          aria-expanded={!collapsed}
          onMouseEnter={
            collapsed
              ? (event) => showTip("Mở rộng thanh điều hướng", event.currentTarget)
              : undefined
          }
          onMouseLeave={collapsed ? hideTip : undefined}
          onFocus={
            collapsed
              ? (event) => showTip("Mở rộng thanh điều hướng", event.currentTarget)
              : undefined
          }
          onBlur={collapsed ? hideTip : undefined}
          className="absolute -right-3 top-4 z-20 flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-sm transition-colors duration-150 hover:border-primary/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
        >
          <ChevronLeft
            className={cn(
              "h-3.5 w-3.5",
              !reduced && "transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)]",
              collapsed && "rotate-180",
            )}
            aria-hidden
          />
        </button>

        <div className="flex h-14 shrink-0 items-center overflow-hidden border-b border-border pl-[15px] pr-3">
          <Logo className="h-9 w-9 shrink-0" />
          <div
            aria-hidden={collapsed || undefined}
            className={cn(
              "overflow-hidden whitespace-nowrap leading-tight",
              !reduced &&
                "transition-[max-width,opacity,margin] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
              collapsed ? "ml-0 max-w-0 opacity-0" : "ml-3 max-w-[160px] opacity-100",
            )}
          >
            <div className="truncate text-sm font-bold text-foreground">Đức Hoà</div>
            <div className="truncate text-xs text-muted-foreground">Trang trại gà thịt</div>
          </div>
        </div>

        <SidebarNav
          groups={NAV_GROUPS}
          route={route}
          isActive={isActive}
          collapsed={collapsed}
          onShowTip={showTip}
          onHideTip={hideTip}
        />

        <div className="overflow-hidden border-t border-border px-2.5 py-3">
          <div className="overflow-hidden rounded-md border border-border/50 bg-background/70 p-1.5 dark:bg-secondary/35">
            {user ? (
              <div
                aria-hidden={collapsed || undefined}
                className={cn(
                  "overflow-hidden whitespace-nowrap px-2 text-xs",
                  !reduced &&
                    "transition-[max-height,opacity,margin,padding] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
                  collapsed
                    ? "mb-0 max-h-0 border-b-0 pb-0 opacity-0"
                    : "mb-1.5 max-h-14 border-b border-border/40 pb-2 pt-0.5 opacity-100",
                )}
              >
                <div className="truncate font-semibold text-foreground">{user.username}</div>
                <div className="truncate text-muted-foreground">
                  {user.roles.map((role) => ROLE_LABELS[role]).join(", ")}
                </div>
              </div>
            ) : null}
            <button
              type="button"
              onClick={handleLogout}
              aria-label={collapsed ? "Đăng xuất" : undefined}
              onMouseEnter={
                collapsed ? (event) => showTip("Đăng xuất", event.currentTarget) : undefined
              }
              onMouseLeave={collapsed ? hideTip : undefined}
              onFocus={collapsed ? (event) => showTip("Đăng xuất", event.currentTarget) : undefined}
              onBlur={collapsed ? hideTip : undefined}
              className="flex h-9 w-full items-center rounded-md px-[9px] text-sm font-medium text-muted-foreground transition-colors duration-150 hover:bg-secondary/80 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden />
              <span
                className={cn(
                  "overflow-hidden whitespace-nowrap",
                  !reduced &&
                    "transition-[max-width,opacity,margin] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
                  collapsed ? "ml-0 max-w-0 opacity-0" : "ml-3 max-w-[120px] opacity-100",
                )}
              >
                Đăng xuất
              </span>
            </button>
          </div>
        </div>
      </aside>

      {collapsed && tip ? (
        <div
          role="tooltip"
          style={{ top: tip.top, left: tip.left }}
          className="pointer-events-none fixed z-50 hidden -translate-y-1/2 whitespace-nowrap rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground shadow-md md:block"
        >
          {tip.label}
        </div>
      ) : null}

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="app-shell-topbar flex h-14 shrink-0 items-center gap-3 border-b border-border bg-card px-4 md:px-6">
          {/* brand (mobile only) */}
          <span className="hidden items-center gap-2 min-[380px]:flex md:hidden">
            <Logo className="h-8 w-8" />
            <span className="text-sm font-bold">Đức Hoà</span>
          </span>

          <nav
            aria-label="Vị trí trang hiện tại"
            className="flex min-w-0 items-center gap-1.5 truncate text-sm"
          >
            {crumb.group ? (
              <>
                <span className="hidden text-muted-foreground sm:inline">{crumb.group}</span>
                <ChevronRight
                  className="hidden h-3.5 w-3.5 shrink-0 text-muted-foreground/60 sm:inline"
                  aria-hidden
                />
              </>
            ) : null}
            <span className="truncate font-semibold text-foreground">{crumb.title}</span>
          </nav>

          <div className="ml-auto flex items-center gap-3">
            <span className="hidden items-center gap-1.5 rounded-full bg-normal/15 px-2 py-0.5 text-xs font-medium text-normal sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-normal" aria-hidden />
              Đang trực tiếp
            </span>
            <div className="hidden items-center gap-3 md:flex">
              <MotionToggle />
              <ThemeButton theme={theme} onClick={toggle} />
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setSettingsOpen(true)}
              aria-label="Mở cài đặt giao diện"
              aria-haspopup="dialog"
              aria-controls="settings-sheet"
              aria-expanded={settingsOpen}
            >
              <Settings className="h-4 w-4" aria-hidden />
            </Button>
          </div>
        </header>

        {/* mobile nav */}
        <nav
          ref={mobileNavRef}
          className="relative flex gap-1 overflow-x-auto border-b border-border bg-card px-3 py-2 md:hidden"
          aria-label="Điều hướng trên điện thoại"
        >
          <span
            ref={mobileIndicatorRef}
            aria-hidden
            style={{ opacity: 0 }}
            className="pointer-events-none absolute left-0 top-0 z-0 rounded-md bg-primary/15"
          />
          {NAV_GROUPS.flatMap((group) => group.items)
            .filter((item) => !item.disabled)
            .map((item) => {
              const Icon = item.icon;
              const active = isActive(item.path, route);
              return (
                <a
                  key={item.path}
                  href={`#${item.path}`}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative z-10 inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors duration-150",
                    active ? "text-primary-text" : "text-muted-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                  {item.label}
                </a>
              );
            })}
        </nav>

        <main className="app-shell-main flex-1 p-4 md:p-6">{children}</main>
      </div>

      <SettingsSheet open={settingsOpen} onClose={closeSettings} onLogout={handleLogout} />
    </div>
  );
}

/** Nút sáng/tối: icon tô mềm để dễ đọc trên cả hai theme. */
function ThemeButton({ theme, onClick }: { theme: string; onClick: () => void }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      className="theme-toggle"
      onClick={onClick}
      aria-label={theme === "dark" ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối"}
    >
      {theme === "dark" ? (
        <Moon className="h-4 w-4 text-[color:var(--icon-moon)]" aria-hidden />
      ) : (
        <Sun className="h-4 w-4 text-[color:var(--icon-sun)]" aria-hidden />
      )}
    </Button>
  );
}

/**
 * Bảng cài đặt trên điện thoại: gom chế độ sáng/tối, giảm chuyển động và đăng xuất
 * về một chỗ thay vì nhồi ba nút lên header hẹp.
 */
function SettingsSheet({
  open,
  onClose,
  onLogout,
}: {
  open: boolean;
  onClose: () => void;
  onLogout: () => void;
}) {
  const { theme, toggle } = useTheme();
  const { reduced, toggle: toggleMotion } = useMotionPreference();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const closeRef = useRef(onClose);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  // Focus + khoá cuộn chỉ phụ thuộc `open`; đổi theme không được kéo focus về nút X.
  useEffect(() => {
    if (!open) return;
    restoreFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const panel = panelRef.current;
    const firstControl =
      panel?.querySelector<HTMLElement>('button[aria-pressed="true"]') ??
      panel?.querySelector<HTMLElement>("button");
    firstControl?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      restoreFocusRef.current?.focus();
    };
  }, [open]);

  // Esc đóng, Tab kẹp trong panel.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null);
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (!first || !last) return;
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !panel.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !panel.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  if (!open) return null;

  return (
    <div
      id="settings-sheet"
      className="fixed inset-0 z-50 md:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Cài đặt giao diện"
    >
      <div
        className="absolute inset-0 bg-black/45"
        aria-hidden="true"
        onClick={onClose}
        role="presentation"
      />
      <div
        ref={panelRef}
        className="absolute inset-x-0 bottom-0 rounded-t-2xl border-t border-border bg-card p-4 pb-6 shadow-2xl"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" aria-hidden />
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-foreground">Cài đặt giao diện</h2>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Đóng cài đặt">
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
            <span className="text-sm font-medium">Chế độ hiển thị</span>
            <div
              role="group"
              aria-label="Chế độ hiển thị"
              className="flex rounded-md bg-secondary p-0.5"
            >
              <button
                type="button"
                aria-pressed={theme === "light"}
                onClick={() => theme !== "light" && toggle()}
                className={cn(
                  "rounded px-3 py-1 text-sm font-medium",
                  theme === "light" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
                )}
              >
                Sáng
              </button>
              <button
                type="button"
                aria-pressed={theme === "dark"}
                onClick={() => theme !== "dark" && toggle()}
                className={cn(
                  "rounded px-3 py-1 text-sm font-medium",
                  theme === "dark" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground",
                )}
              >
                Tối
              </button>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={reduced}
            onClick={toggleMotion}
            className="flex w-full items-center justify-between gap-3 rounded-lg border border-border p-3 text-left"
          >
            <span className="text-sm font-medium">Giảm chuyển động</span>
            <span
              className={cn(
                "inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200",
                reduced ? "bg-primary" : "bg-border",
              )}
              aria-hidden
            >
              <span
                className={cn(
                  "h-5 w-5 rounded-full bg-card shadow transition-transform duration-200",
                  reduced ? "translate-x-5" : "translate-x-0",
                )}
              />
            </span>
          </button>

          <Button variant="outline" size="default" className="w-full" onClick={onLogout}>
            <LogOut className="h-4 w-4" aria-hidden />
            Đăng xuất
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Công tắc giảm chuyển động: tắt tàn lửa, entrance và chart tự vẽ cho toàn app. */
function MotionToggle() {
  const { reduced, toggle } = useMotionPreference();
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-pressed={reduced}
      onClick={toggle}
      aria-label={reduced ? "Bật chuyển động nền" : "Giảm chuyển động nền"}
      title={reduced ? "Đang giảm chuyển động — bấm để bật lại" : "Giảm chuyển động nền"}
    >
      <Accessibility className="h-4 w-4" aria-hidden />
    </Button>
  );
}
