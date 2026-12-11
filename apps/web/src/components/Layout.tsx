import type { ReactNode } from "react";
import {
  Accessibility,
  BellRing,
  Cpu,
  FileText,
  LayoutDashboard,
  LogOut,
  MapPinned,
  Moon,
  Sparkles,
  Sun,
  Warehouse,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ROLE_LABELS } from "../api/labels";
import { useAuth } from "../auth/AuthContext";
import { navigate, useHashRoute } from "../hooks/useHashRoute";
import { cn } from "../lib/utils";
import { useMotionPreference } from "../lib/motion";
import { useTheme } from "../theme/ThemeProvider";
import { Button } from "./ui/button";
import { Logo } from "./Logo";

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
      { path: "/devices", label: "Thiết bị", icon: Cpu },
      { path: "/alerts", label: "Cảnh báo", icon: BellRing, disabled: true },
    ],
  },
  {
    label: "Phân tích",
    items: [
      { path: "/ai", label: "AI Insights", icon: Sparkles, disabled: true },
      { path: "/reports", label: "Báo cáo", icon: FileText, disabled: true },
    ],
  },
];

function pageTitle(route: string): string {
  if (route === "/" || route === "") {
    return "Bảng điều khiển";
  }
  if (route.startsWith("/farms")) {
    return "Trang trại";
  }
  if (route.startsWith("/houses")) {
    return "Chuồng trại";
  }
  if (route.startsWith("/devices")) {
    return "Thiết bị";
  }
  return "Smart Poultry";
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

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar (desktop) */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-card md:flex">
        <div className="flex items-center gap-3 border-b border-border p-4">
          <Logo className="h-9 w-9" />
          <div className="leading-tight">
            <div className="text-sm font-bold text-foreground">Đức Hoà</div>
            <div className="text-xs text-muted-foreground">Trang trại gà thịt</div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-3" aria-label="Điều hướng chính">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="mb-4">
              <div className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {group.label}
              </div>
              <ul className="ml-2 space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.path, route);
                  if (item.disabled) {
                    return (
                      <li key={item.path}>
                        <span
                          className="flex cursor-not-allowed items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground/60"
                          aria-disabled="true"
                        >
                          <Icon className="h-4 w-4" aria-hidden />
                          <span className="flex-1">{item.label}</span>
                          {item.badge ? (
                            <span className="rounded-full bg-attention/15 px-1.5 py-0.5 text-[11px] font-semibold text-attention">
                              {item.badge}
                            </span>
                          ) : null}
                        </span>
                      </li>
                    );
                  }
                  return (
                    <li key={item.path}>
                      <a
                        href={`#${item.path}`}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors duration-200",
                          active
                            ? "bg-primary/15 text-primary-text"
                            : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                        )}
                      >
                        <Icon className="h-4 w-4" aria-hidden />
                        <span className="flex-1">{item.label}</span>
                        {item.badge ? (
                          <span className="rounded-full bg-attention/15 px-1.5 py-0.5 text-[11px] font-semibold text-attention">
                            {item.badge}
                          </span>
                        ) : null}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="border-t border-border p-3">
          {user ? (
            <div className="mb-2 px-2 text-xs">
              <div className="font-semibold text-foreground">{user.username}</div>
              <div className="text-muted-foreground">
                {user.roles.map((role) => ROLE_LABELS[role]).join(", ")}
              </div>
            </div>
          ) : null}
          <Button variant="ghost" size="sm" className="w-full justify-start" onClick={handleLogout}>
            <LogOut className="h-4 w-4" aria-hidden />
            Đăng xuất
          </Button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border bg-card px-4 md:px-6">
          {/* brand (mobile only) */}
          <span className="flex items-center gap-2 md:hidden">
            <Logo className="h-8 w-8" />
            <span className="text-sm font-bold">Đức Hoà</span>
          </span>

          <h1 className="text-xl font-bold tracking-tight text-foreground">{pageTitle(route)}</h1>

          <div className="ml-auto flex items-center gap-3">
            <span className="hidden items-center gap-1.5 rounded-full bg-normal/15 px-2 py-0.5 text-xs font-medium text-normal sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-normal" aria-hidden />
              Đang trực tiếp
            </span>
            <MotionToggle />
            <Button
              variant="ghost"
              size="icon"
              onClick={toggle}
              aria-label={theme === "dark" ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối"}
            >
              {theme === "dark" ? (
                <Moon className="h-4 w-4 text-[color:var(--icon-moon)]" aria-hidden />
              ) : (
                <Sun className="h-4 w-4 text-[color:var(--icon-sun)]" aria-hidden />
              )}
            </Button>
          </div>
        </header>

        {/* mobile nav */}
        <nav
          className="flex gap-1 overflow-x-auto border-b border-border bg-card px-3 py-2 md:hidden"
          aria-label="Điều hướng trên điện thoại"
        >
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
                    "inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium",
                    active ? "bg-primary/15 text-primary-text" : "text-muted-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                  {item.label}
                </a>
              );
            })}
        </nav>

        <main className="flex-1 p-4 md:p-6">{children}</main>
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
