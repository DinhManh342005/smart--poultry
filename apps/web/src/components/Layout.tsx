import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  Bell,
  BellRing,
  Bird,
  BookOpen,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FileText,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Moon,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Sun,
  UserCog,
  Warehouse,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  acknowledgeAlert,
  ALERTS_CHANGED_EVENT,
  fetchAlerts,
  getDemoAlerts,
  mutateDemoAlertStatus,
} from "../api/alerts";
import { ALERT_SEVERITY_LABELS, ROLE_LABELS } from "../api/labels";
import type { Alert } from "../api/types";
import { useAuth } from "../auth/AuthContext";
import { navigate, useHashRoute } from "../hooks/useHashRoute";
import { formatRelative } from "../lib/format";
import { cn } from "../lib/utils";
import { useMotionPreference } from "../lib/motion";
import { useSidebarPreference } from "../lib/sidebar";
import { useDesktopWindowState } from "../lib/desktop";
import { useTheme } from "../theme/ThemeProvider";
import { Button } from "./ui/button";
import { CommandPalette } from "./CommandPalette";
import { DesktopWindowControls } from "./DesktopWindowControls";
import { Logo } from "./Logo";
import { MotionToggle } from "./MotionToggle";
import { ProductTour } from "./ProductTour";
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

function buildNavGroups(alertBadge?: string): NavGroup[] {
  return [
    {
      label: "Tổng quan",
      items: [{ path: "/", label: "Bảng điều khiển", icon: LayoutDashboard }],
    },
    {
      label: "Quản lý chăn nuôi",
      items: [
        { path: "/farms", label: "Trang trại & Chuồng", icon: Warehouse },
        { path: "/flocks", label: "Đàn gà & Lứa nuôi", icon: Bird },
        { path: "/care", label: "Chăm sóc & Kiến thức", icon: BookOpen },
      ],
    },
    {
      label: "Giám sát & Điều khiển",
      items: [
        { path: "/iot", label: "Giám sát IoT", icon: Cpu },
        { path: "/control", label: "Điều khiển thiết bị", icon: SlidersHorizontal },
        {
          path: "/alerts",
          label: "Cảnh báo",
          icon: BellRing,
          ...(alertBadge !== undefined ? { badge: alertBadge } : {}),
        },
      ],
    },
    {
      label: "Trí tuệ nhân tạo",
      items: [
        { path: "/camera", label: "Camera & AI Vision", icon: Camera },
        { path: "/ai", label: "AI Insights", icon: Sparkles },
      ],
    },
    {
      label: "Báo cáo",
      items: [{ path: "/reports", label: "Thống kê & Báo cáo", icon: FileText }],
    },
  ];
}

function pageBreadcrumb(route: string): { group?: string; title: string } {
  if (route === "/" || route === "") {
    return { group: "Tổng quan", title: "Bảng điều khiển" };
  }
  if (route.startsWith("/farms")) {
    return { group: "Quản lý chăn nuôi", title: "Trang trại & Chuồng" };
  }
  if (route.startsWith("/houses/")) {
    return { group: "Quản lý chăn nuôi", title: "Chi tiết chuồng" };
  }
  if (route.startsWith("/houses")) {
    return { group: "Quản lý chăn nuôi", title: "Trang trại & Chuồng" };
  }
  if (route.startsWith("/flocks/")) {
    return { group: "Quản lý chăn nuôi", title: "Chi tiết đàn gà" };
  }
  if (route.startsWith("/flocks")) {
    return { group: "Quản lý chăn nuôi", title: "Đàn gà & Lứa nuôi" };
  }
  if (route.startsWith("/care")) {
    return { group: "Quản lý chăn nuôi", title: "Chăm sóc & Kiến thức" };
  }
  if (route.startsWith("/iot") || route.startsWith("/devices")) {
    return { group: "Giám sát & Điều khiển", title: "Giám sát IoT" };
  }
  if (route.startsWith("/control")) {
    return { group: "Giám sát & Điều khiển", title: "Điều khiển thiết bị" };
  }
  if (route.startsWith("/alerts")) {
    return { group: "Giám sát & Điều khiển", title: "Cảnh báo" };
  }
  if (route.startsWith("/camera")) {
    return { group: "Trí tuệ nhân tạo", title: "Camera & AI Vision" };
  }
  if (route.startsWith("/ai")) {
    return { group: "Trí tuệ nhân tạo", title: "AI Insights" };
  }
  if (route.startsWith("/reports")) {
    return { group: "Báo cáo", title: "Thống kê & Báo cáo" };
  }
  if (route.startsWith("/settings")) {
    return { group: "Hệ thống", title: "Hồ sơ & Quản trị" };
  }
  return { title: "Smart Poultry" };
}

function isActive(path: string, route: string): boolean {
  if (path === "/") {
    return route === "/" || route === "";
  }
  if (path === "/farms") {
    return (
      route === "/farms" ||
      route.startsWith("/farms/") ||
      route === "/houses" ||
      route.startsWith("/houses/")
    );
  }
  if (path === "/iot") {
    return (
      route === "/iot" ||
      route.startsWith("/iot/") ||
      route === "/devices" ||
      route.startsWith("/devices/")
    );
  }
  return route === path || route.startsWith(`${path}/`);
}

export function Layout({
  children,
  onBeforeLogout,
}: {
  children: ReactNode;
  onBeforeLogout?: () => void;
}) {
  const route = useHashRoute();
  const { user, isDemo, isStaffOnly, canAccessHouse, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const { reduced } = useMotionPreference();
  const { collapsed, toggle: toggleSidebar } = useSidebarPreference();
  const { isDesktop, maximized } = useDesktopWindowState();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const initialThemeRef = useRef(theme);

  // Đồng bộ Acrylic Windows 1 lần khi vừa từ màn Đăng nhập (nền đêm) bước vào Dashboard;
  // các lần đổi Sáng/Tối về sau do ThemeProvider điều phối kèm deferAcrylicMs để tránh nháy màu.
  useEffect(() => {
    if (!isDesktop) return;
    void window.smartPoultryDesktop?.setTheme?.(initialThemeRef.current, {
      persist: false,
      broadcast: false,
    });
  }, [isDesktop]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [tip, setTip] = useState<{ label: string; top: number; left: number } | null>(null);
  const [demoAlerts, setDemoAlerts] = useState<Alert[]>(() => getDemoAlerts());
  const [liveAlerts, setLiveAlerts] = useState<Alert[]>([]);
  const [alertRefreshTick, setAlertRefreshTick] = useState(0);

  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  const closePalette = useCallback(() => setPaletteOpen(false), []);
  const closeTour = useCallback(() => setTourOpen(false), []);

  useEffect(() => {
    const onGlobalKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onGlobalKey);
    return () => window.removeEventListener("keydown", onGlobalKey);
  }, []);
  const showTip = useCallback((label: string, element: HTMLElement) => {
    const rect = element.getBoundingClientRect();
    setTip({ label, top: rect.top + rect.height / 2, left: rect.right + 10 });
  }, []);
  const hideTip = useCallback(() => setTip(null), []);
  const handleToggleSidebar = useCallback(() => {
    setTip(null);
    toggleSidebar();
  }, [toggleSidebar]);

  useEffect(() => {
    const onAlertsChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ alerts?: Alert[] }>).detail;
      if (isDemo) {
        setDemoAlerts(detail?.alerts ? [...detail.alerts] : [...getDemoAlerts()]);
      } else {
        setAlertRefreshTick((tick) => tick + 1);
      }
    };
    window.addEventListener(ALERTS_CHANGED_EVENT, onAlertsChanged);
    return () => window.removeEventListener(ALERTS_CHANGED_EVENT, onAlertsChanged);
  }, [isDemo]);

  useEffect(() => {
    if (isDemo) return;
    let cancelled = false;
    fetchAlerts({ page: 0, size: 40 })
      .then((page) => {
        if (!cancelled) {
          setLiveAlerts(page.content);
        }
      })
      .catch(() => {
        // Không làm gãy khung điều hướng nếu API cảnh báo tạm thời lỗi.
      });
    return () => {
      cancelled = true;
    };
  }, [isDemo, alertRefreshTick]);

  const allAlerts = isDemo ? demoAlerts : liveAlerts;
  const scopedAlerts = useMemo(
    () =>
      isStaffOnly
        ? allAlerts.filter((item) => !item.houseId || canAccessHouse(item.houseId))
        : allAlerts,
    [allAlerts, isStaffOnly, canAccessHouse],
  );
  const activeAlerts = useMemo(
    () => scopedAlerts.filter((item) => item.status === "OPEN" || item.status === "IN_PROGRESS"),
    [scopedAlerts],
  );
  const alertBadge = activeAlerts.length > 0 ? String(activeAlerts.length) : undefined;
  const navGroups = useMemo(() => buildNavGroups(alertBadge), [alertBadge]);

  const activeNavPath =
    navGroups
      .flatMap((group) => group.items)
      .find((item) => !item.disabled && isActive(item.path, route))?.path ?? "";
  const [mobileNavRef, mobileIndicatorRef] = useSlidingIndicator<HTMLElement>(activeNavPath);
  const crumb = pageBreadcrumb(route);
  const settingsActive = route === "/settings" || route.startsWith("/settings/");

  const handleQuickAcknowledge = useCallback(
    async (alertId: string) => {
      if (isDemo) {
        mutateDemoAlertStatus(alertId, "ACKNOWLEDGED");
        return;
      }
      try {
        await acknowledgeAlert(alertId);
      } catch {
        // Bỏ qua lỗi mạng tạm thời trên popover; trang Cảnh báo hiển thị lỗi chi tiết.
      }
    },
    [isDemo],
  );

  const handleLogout = () => {
    onBeforeLogout?.();
    logout();
    navigate("/login");
  };

  const mainHeader = (
    <header
      className={cn(
        "app-shell-topbar glass-chrome sticky top-0 z-30 flex shrink-0 items-center gap-3 border-b px-4 md:px-6",
        // Desktop: sân khấu bên phải có viền trên 1px nên Topbar 55px khớp tuyệt đối với khối Logo 56px (h-14)
        isDesktop ? "desktop-drag-region h-[55px]" : "h-14",
      )}
    >
      {/* brand (mobile only) */}
      <span className="desktop-no-drag hidden items-center gap-2 min-[380px]:flex md:hidden">
        <span data-brand-logo="true" className="inline-flex shrink-0">
          <Logo className="h-8 w-8" />
        </span>
        <span className="text-sm font-bold">SmartPoultry</span>
      </span>

      <nav
        aria-label="Vị trí trang hiện tại"
        className="desktop-no-drag flex min-w-0 items-center gap-1.5 truncate text-sm"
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

      <div className="desktop-no-drag ml-auto flex items-center gap-2">
        <span
          className={cn(
            "hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold sm:inline-flex",
            isDemo ? "bg-attention/15 text-attention" : "bg-normal/15 text-normal",
          )}
        >
          <span
            className={cn("h-1.5 w-1.5 rounded-full", isDemo ? "bg-attention" : "bg-normal")}
            aria-hidden
          />
          {isDemo ? "Chế độ Demo" : "Đang trực tiếp"}
        </span>

        <Button
          variant="ghost"
          size="icon"
          onClick={() => setPaletteOpen(true)}
          aria-label="Tìm kiếm nhanh (Ctrl+K)"
          title="Tìm kiếm nhanh (Ctrl+K)"
          className="hidden sm:inline-flex"
        >
          <Search className="h-4 w-4" aria-hidden />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          onClick={() => setTourOpen(true)}
          aria-label="Hướng dẫn nhanh giao diện"
          title="Hướng dẫn nhanh giao diện"
          className="hidden sm:inline-flex"
        >
          <HelpCircle className="h-4 w-4" aria-hidden />
        </Button>

        <div className="hidden items-center gap-1 md:flex">
          <MotionToggle variant="header" />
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

        <NotificationBell
          route={route}
          alerts={activeAlerts}
          isDesktop={isDesktop}
          maximized={maximized}
          onAcknowledge={handleQuickAcknowledge}
        />

        {isDesktop ? (
          <>
            <span aria-hidden className="mx-0.5 hidden h-5 w-px bg-border/80 sm:inline-block" />
            <DesktopWindowControls variant="topbar" maximized={maximized} />
          </>
        ) : null}
      </div>
    </header>
  );

  const sidebarCollapseButton = (
    <button
      type="button"
      onClick={handleToggleSidebar}
      aria-label={collapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"}
      aria-expanded={!collapsed}
      onMouseEnter={
        collapsed ? (event) => showTip("Mở rộng thanh điều hướng", event.currentTarget) : undefined
      }
      onMouseLeave={collapsed ? hideTip : undefined}
      onFocus={
        collapsed ? (event) => showTip("Mở rộng thanh điều hướng", event.currentTarget) : undefined
      }
      onBlur={collapsed ? hideTip : undefined}
      className={cn(
        "desktop-no-drag absolute z-20 flex h-5 w-5 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-sm transition-colors duration-150 hover:border-primary/50 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
        isDesktop ? "-right-3.5 top-1/2 -translate-y-1/2" : "-right-2.5 top-[18px]",
      )}
    >
      <ChevronLeft
        className={cn(
          "h-3 w-3",
          !reduced && "transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
          collapsed && "rotate-180",
        )}
        aria-hidden
      />
    </button>
  );

  const sidebarBrandContent = (
    <>
      <span data-brand-logo="true" className="inline-flex shrink-0">
        <Logo className="h-9 w-9 shrink-0" />
      </span>
      <div
        aria-hidden={collapsed || undefined}
        className={cn(
          "overflow-hidden whitespace-nowrap leading-tight",
          !reduced &&
            "transition-[max-width,opacity,margin] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
          collapsed ? "ml-0 max-w-0 opacity-0" : "ml-3 max-w-[172px] opacity-100",
        )}
      >
        <div className="truncate text-base font-bold tracking-tight text-foreground">
          SmartPoultry
        </div>
        <div className="truncate text-[11px] text-muted-foreground">IoT &amp; AI · Gia cầm</div>
      </div>
    </>
  );

  const profileLink = user ? (
    <a
      href="#/settings"
      aria-current={settingsActive ? "page" : undefined}
      aria-label={collapsed ? `Hồ sơ & Quản trị (${user.username})` : undefined}
      onMouseEnter={
        collapsed ? (event) => showTip("Hồ sơ & Quản trị", event.currentTarget) : undefined
      }
      onMouseLeave={collapsed ? hideTip : undefined}
      onFocus={collapsed ? (event) => showTip("Hồ sơ & Quản trị", event.currentTarget) : undefined}
      onBlur={collapsed ? hideTip : undefined}
      className={cn(
        "flex items-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
        collapsed
          ? "mx-auto h-9 w-9 justify-center rounded-full"
          : "rounded-lg px-2 py-2 text-xs",
        settingsActive
          ? "bg-primary/10 text-primary-text"
          : "text-muted-foreground hover:bg-secondary hover:text-foreground",
      )}
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-primary/35 bg-primary/15 text-xs font-bold text-primary-text">
        {user.username.slice(0, 2).toUpperCase()}
      </span>
      {!collapsed ? (
        <div className="ml-2.5 min-w-0 flex-1 overflow-hidden whitespace-nowrap leading-tight">
          <div className="truncate text-sm font-semibold text-foreground">{user.username}</div>
          <div className="truncate text-[11px] text-muted-foreground">
            {user.roles.map((role) => ROLE_LABELS[role]).join(", ")}
          </div>
        </div>
      ) : null}
    </a>
  ) : null;

  const logoutButton = (
    <button
      type="button"
      onClick={handleLogout}
      aria-label={collapsed ? "Đăng xuất" : undefined}
      onMouseEnter={collapsed ? (event) => showTip("Đăng xuất", event.currentTarget) : undefined}
      onMouseLeave={collapsed ? hideTip : undefined}
      onFocus={collapsed ? (event) => showTip("Đăng xuất", event.currentTarget) : undefined}
      onBlur={collapsed ? hideTip : undefined}
      className={cn(
        "flex items-center font-medium text-muted-foreground transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
        isDesktop
          ? "hover:bg-critical/12 hover:text-critical"
          : "hover:bg-secondary hover:text-foreground",
        collapsed
          ? "mx-auto h-9 w-9 justify-center rounded-lg"
          : "h-9 w-full rounded-lg px-2.5 text-xs",
      )}
    >
      <LogOut className="h-4 w-4 shrink-0" aria-hidden />
      {!collapsed ? <span className="ml-2.5 truncate">Đăng xuất</span> : null}
    </button>
  );

  return (
    <div
      className={cn(
        "flex",
        isDesktop
          ? "h-screen w-screen gap-2 overflow-hidden bg-[rgb(255_255_255_/_0.06)] p-2 dark:bg-[linear-gradient(150deg,rgb(10_28_64_/_0.22)_0%,rgb(12_32_72_/_0.18)_55%,rgb(8_22_52_/_0.22)_100%)]"
          : "app-ambient-bg min-h-screen",
      )}
    >
      {/* Sidebar: trên Desktop chia 2 khối gọn (Logo vuông 56×56 · Cột thống nhất [Hồ sơ · Menu · Đăng xuất]); trên Web giữ rail dọc chuẩn */}
      {isDesktop ? (
        <aside
          className={cn(
            "app-shell-sidebar desktop-shell-surface relative z-40 hidden h-full shrink-0 flex-col gap-2 md:flex",
            collapsed ? "w-14" : "w-64",
            !reduced && "transition-[width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
          )}
        >
          {/* Khối 1: Logo thương hiệu (56×56 hình vuông chuẩn khi thu gọn, thẳng hàng Topbar bên phải) */}
          <div className="glass-chrome desktop-drag-region relative flex h-14 shrink-0 items-center rounded-xl border border-border/85 shadow-[0_10px_28px_-14px_rgb(0_0_0_/_0.32)]">
            <div
              className={cn(
                "flex min-w-0 flex-1 items-center overflow-hidden",
                collapsed ? "justify-center px-1.5" : "px-4",
              )}
            >
              {sidebarBrandContent}
            </div>
            {sidebarCollapseButton}
          </div>

          {/* Khối 2: Cột điều hướng thống nhất (Đầu: Hồ sơ ngay dưới Logo · Giữa: Menu · Đáy: Đăng xuất) */}
          <div
            data-tour="sidebar-nav"
            className="glass-chrome flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border/85 shadow-[0_12px_30px_-14px_rgb(0_0_0_/_0.32)]"
          >
            {profileLink ? (
              <div className="shrink-0 border-b border-border/75 p-1.5">{profileLink}</div>
            ) : null}

            <SidebarNav
              groups={navGroups}
              route={route}
              isActive={isActive}
              collapsed={collapsed}
              onShowTip={showTip}
              onHideTip={hideTip}
            />

            <div className="shrink-0 border-t border-border/75 p-1.5">{logoutButton}</div>
          </div>
        </aside>
      ) : (
        <aside
          data-tour="sidebar-nav"
          className={cn(
            "app-shell-sidebar glass-chrome relative z-40 hidden shrink-0 flex-col border-r md:sticky md:top-0 md:flex md:h-screen",
            collapsed ? "w-14" : "w-64",
            !reduced && "transition-[width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
          )}
        >
          {sidebarCollapseButton}

          <div
            className={cn(
              "flex h-14 shrink-0 items-center overflow-hidden border-b border-border",
              collapsed ? "justify-center px-1.5" : "px-4",
            )}
          >
            {sidebarBrandContent}
          </div>

          <SidebarNav
            groups={navGroups}
            route={route}
            isActive={isActive}
            collapsed={collapsed}
            onShowTip={showTip}
            onHideTip={hideTip}
          />

          <div className="overflow-hidden border-t border-border p-3">
            <div className="space-y-1">
              {profileLink}
              {logoutButton}
            </div>
          </div>
        </aside>
      )}

      {collapsed && tip ? (
        <div
          role="tooltip"
          style={{ top: tip.top, left: tip.left }}
          className="glass-popover pointer-events-none fixed z-50 hidden -translate-y-1/2 whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-medium text-foreground shadow-md md:block"
        >
          {tip.label}
        </div>
      ) : null}

      {/* Main — trên Desktop luôn giữ bố cục khối kính nổi bo tròn rounded-xl ở cả Windowed lẫn Phóng to */}
      {isDesktop ? (
        <div className="desktop-stage desktop-shell-surface app-ambient-bg relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-border/85 shadow-[0_16px_40px_-16px_rgb(0_0_0_/_0.38)]">
          <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto">
            {mainHeader}
            <main className="app-shell-main mx-auto w-full max-w-[1600px] flex-1 p-4 md:p-6">
              {children}
            </main>
          </div>
        </div>
      ) : (
        <div className="flex min-w-0 flex-1 flex-col">
          {mainHeader}

          {/* mobile nav */}
          <nav
            ref={mobileNavRef}
            className="glass-chrome relative flex gap-1 overflow-x-auto border-b px-3 py-2 md:hidden"
            aria-label="Điều hướng trên điện thoại"
          >
            <span
              ref={mobileIndicatorRef}
              aria-hidden
              style={{ opacity: 0 }}
              className="pointer-events-none absolute left-0 top-0 z-0 rounded-lg bg-primary/15"
            />
            {navGroups
              .flatMap((group) => group.items)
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
                      "relative z-10 inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors duration-150",
                      active ? "text-primary-text" : "text-muted-foreground",
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden />
                    {item.label}
                    {item.badge ? (
                      <span className="rounded-full bg-critical/15 px-1.5 py-0.5 text-[11px] font-bold text-critical tabular">
                        {item.badge}
                      </span>
                    ) : null}
                  </a>
                );
              })}
          </nav>

          <main className="app-shell-main mx-auto w-full max-w-[1600px] flex-1 p-4 md:p-6">
            {children}
          </main>
        </div>
      )}

      <CommandPalette open={paletteOpen} onClose={closePalette} />
      <ProductTour open={tourOpen} onClose={closeTour} />
      <SettingsSheet open={settingsOpen} onClose={closeSettings} onLogout={handleLogout} />
    </div>
  );
}

function NotificationBell({
  route,
  alerts,
  isDesktop = false,
  maximized = false,
  onAcknowledge,
}: {
  route: string;
  alerts: Alert[];
  isDesktop?: boolean;
  maximized?: boolean;
  onAcknowledge: (alertId: string) => Promise<void>;
}) {
  const [openedOnRoute, setOpenedOnRoute] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [anchorPos, setAnchorPos] = useState<{ top: number; right: number }>({
    top: 64,
    right: 24,
  });
  const containerRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const open = openedOnRoute === route;
  const count = alerts.length;

  const updateAnchorPos = useCallback(() => {
    const trigger = containerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const headerEl = trigger.closest("header");
    const headerRect = headerEl?.getBoundingClientRect();
    // Dùng clientWidth (không tính thanh cuộn dọc) để khớp hệ quy chiếu của position: fixed; right
    const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
    const anchorTop = headerRect ? Math.max(headerRect.bottom, rect.bottom) + 10 : rect.bottom + 18;
    // Trên Desktop có cụm nút cửa sổ ở bên phải chuông nên neo cạnh phải Popover thẳng mép phải nội dung Topbar
    let targetRight = rect.right;
    if (isDesktop && headerEl && headerRect) {
      const paddingRight = Number.parseFloat(window.getComputedStyle(headerEl).paddingRight) || 16;
      targetRight = headerRect.right - paddingRight;
    }
    setAnchorPos({
      top: Math.round(anchorTop),
      right: Math.max(12, Math.round(viewportWidth - targetRight)),
    });
  }, [isDesktop]);

  useEffect(() => {
    if (!open) return;
    updateAnchorPos();
    const headerEl = containerRef.current?.closest("header") ?? null;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        !containerRef.current?.contains(target) &&
        !panelRef.current?.contains(target)
      ) {
        setOpenedOnRoute(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenedOnRoute(null);
      }
    };
    const resizeObserver =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateAnchorPos) : null;
    resizeObserver?.observe(document.documentElement);
    if (headerEl) {
      resizeObserver?.observe(headerEl);
    }
    window.addEventListener("resize", updateAnchorPos);
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener("resize", updateAnchorPos);
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, maximized, updateAnchorPos]);

  const handleToggle = () => {
    if (!open) {
      updateAnchorPos();
      setOpenedOnRoute(route);
    } else {
      setOpenedOnRoute(null);
    }
  };

  const handleAck = async (alertId: string) => {
    setBusyId(alertId);
    try {
      await onAcknowledge(alertId);
    } finally {
      setBusyId(null);
    }
  };

  // Tách popover ra document.body (không lồng trong <header> có backdrop-filter) và không che nền xung quanh:
  // người dùng vẫn cuộn trang tự do, phần nội dung đi qua ĐÚNG khung popover sẽ bị làm mờ kính thật.
  const popoverOverlay =
    open && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label="Cảnh báo cần chú ý"
            style={{ top: anchorPos.top, right: anchorPos.right }}
            className="glass-popover motion-safe-fade fixed z-50 w-80 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border sm:w-96"
          >
            <div className="flex items-center justify-between gap-2 border-b border-border/80 px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-foreground">Cảnh báo cần chú ý</span>
                {count > 0 ? (
                  <span className="shrink-0 whitespace-nowrap rounded-full bg-[#dc2626] px-2 py-0.5 text-[11px] font-bold leading-none text-white tabular">
                    {count}
                  </span>
                ) : null}
              </div>
              <a
                href="#/alerts"
                onClick={() => setOpenedOnRoute(null)}
                className="text-xs font-semibold text-primary-text hover:underline"
              >
                Xem tất cả
              </a>
            </div>

            {alerts.length === 0 ? (
              <div className="p-5 text-center text-xs text-muted-foreground">
                Không có cảnh báo đang mở. Hệ thống đang vận hành ổn định.
              </div>
            ) : (
              <ul className="max-h-80 divide-y divide-border/60 overflow-y-auto">
                {alerts.slice(0, 5).map((alert) => (
                  <li key={alert.id} className="flex items-start gap-2.5 px-3.5 py-2.5">
                    <span
                      aria-hidden
                      className={cn(
                        "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border",
                        alert.severity === "CRITICAL"
                          ? "border-critical/45 bg-critical/18 text-critical"
                          : alert.severity === "WARNING"
                            ? "border-warning/35 bg-warning/14 text-warning"
                            : "border-cold/35 bg-cold/15 text-cold",
                      )}
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-semibold text-foreground">
                          {alert.title}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                        {alert.description ?? ALERT_SEVERITY_LABELS[alert.severity]}
                      </p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {ALERT_SEVERITY_LABELS[alert.severity]} · {formatRelative(alert.createdAt)}
                      </p>
                    </div>
                    {alert.status === "OPEN" ? (
                      <button
                        type="button"
                        disabled={busyId === alert.id}
                        onClick={() => void handleAck(alert.id)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-card/80 px-2 py-1 text-xs font-medium text-foreground transition-colors hover:bg-secondary disabled:opacity-50"
                      >
                        <Check className="h-3 w-3" aria-hidden />
                        Xác nhận
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>,
          document.body,
        )
      : null;

  return (
    <div ref={containerRef} className="relative">
      <Button
        variant="ghost"
        size="icon"
        onClick={handleToggle}
        aria-label={count > 0 ? `Thông báo cảnh báo (${count} chưa xử lý)` : "Thông báo cảnh báo"}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="relative"
      >
        <Bell className="h-4 w-4" aria-hidden />
        {count > 0 ? (
          <span
            aria-hidden
            className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#dc2626] px-1 text-[11px] font-bold leading-none text-white tabular"
          >
            {count > 9 ? "9+" : count}
          </span>
        ) : null}
      </Button>

      {popoverOverlay}
    </div>
  );
}

/** Nút sáng/tối: truyền đúng tâm nút để kích hoạt vết màu loang tròn (Circular Ink-Spread) + xoay đổi icon. */
function ThemeButton({
  theme,
  onClick,
}: {
  theme: string;
  onClick: (origin?: { x: number; y: number }) => void;
}) {
  return (
    <Button
      variant="ghost"
      size="icon"
      data-theme-toggle="true"
      className="theme-toggle"
      onClick={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        onClick({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
      }}
      aria-label={theme === "dark" ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối"}
    >
      {theme === "dark" ? (
        <Moon
          key="moon"
          className="theme-toggle-icon h-4 w-4 text-[color:var(--icon-moon)]"
          aria-hidden
        />
      ) : (
        <Sun
          key="sun"
          className="theme-toggle-icon h-4 w-4 text-[color:var(--icon-sun)]"
          aria-hidden
        />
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
        className="glass-popover absolute inset-x-0 bottom-0 rounded-t-2xl border-t p-4 pb-6 shadow-2xl"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" aria-hidden />
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-foreground">Cài đặt giao diện</h2>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Đóng cài đặt">
            <X className="h-4 w-4" aria-hidden />
          </Button>
        </div>

        <div className="space-y-3">
          <a
            href="#/settings"
            onClick={onClose}
            className="flex items-center justify-between gap-3 rounded-lg border border-border p-3 text-sm font-medium text-foreground transition-colors hover:bg-secondary/60"
          >
            <span className="inline-flex items-center gap-2">
              <UserCog className="h-4 w-4 text-primary-text" aria-hidden />
              Hồ sơ & Quản trị hệ thống
            </span>
            <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
          </a>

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
                onClick={(event) => {
                  if (theme !== "light") {
                    const rect = event.currentTarget.getBoundingClientRect();
                    toggle({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
                  }
                }}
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
                onClick={(event) => {
                  if (theme !== "dark") {
                    const rect = event.currentTarget.getBoundingClientRect();
                    toggle({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
                  }
                }}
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
