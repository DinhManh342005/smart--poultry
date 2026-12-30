import type { LucideIcon } from "lucide-react";
import { useMotionPreference } from "../lib/motion";
import { cn } from "../lib/utils";

export interface SidebarNavItem {
  path: string;
  label: string;
  icon: LucideIcon;
  badge?: string;
  disabled?: boolean;
}

export interface SidebarNavGroup {
  label: string;
  items: SidebarNavItem[];
}

export function SidebarNav({
  groups,
  route,
  isActive,
  collapsed = false,
  onShowTip,
  onHideTip,
}: {
  groups: ReadonlyArray<SidebarNavGroup>;
  route: string;
  isActive: (path: string, route: string) => boolean;
  collapsed?: boolean;
  onShowTip?: (label: string, element: HTMLElement) => void;
  onHideTip?: () => void;
}) {
  const { reduced } = useMotionPreference();
  const smooth = !reduced;

  return (
    <nav
      className={cn(
        "flex-1 overflow-y-auto overflow-x-hidden",
        collapsed ? "space-y-1.5 px-1.5 py-2" : "space-y-4 px-3 py-3",
      )}
      aria-label="Điều hướng chính"
    >
      {groups.map((group, groupIndex) => (
        <section key={group.label} aria-label={group.label}>
          {collapsed ? (
            groupIndex > 0 ? (
              <div className="mx-auto my-1.5 h-px w-5 bg-border" aria-hidden />
            ) : null
          ) : (
            <div className="overflow-hidden whitespace-nowrap px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              {group.label}
            </div>
          )}

          <ul className="space-y-1">
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.path, route);
              const labelClass = cn(
                "overflow-hidden truncate whitespace-nowrap",
                smooth &&
                  "transition-[max-width,opacity,margin] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
                collapsed ? "ml-0 max-w-0 opacity-0" : "ml-3 max-w-[168px] flex-1 opacity-100",
              );

              if (item.disabled) {
                return (
                  <li key={item.path}>
                    <span
                      className={cn(
                        "relative flex cursor-not-allowed items-center rounded-lg text-sm text-muted-foreground/50",
                        collapsed ? "mx-auto h-9 w-9 justify-center" : "px-3 py-2.5",
                      )}
                      aria-disabled="true"
                      aria-label={collapsed ? `${item.label} (chưa khả dụng)` : undefined}
                      onMouseEnter={
                        collapsed && onShowTip
                          ? (event) => onShowTip(`${item.label} (sắp có)`, event.currentTarget)
                          : undefined
                      }
                      onMouseLeave={collapsed ? onHideTip : undefined}
                    >
                      <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                      {!collapsed ? <span className={labelClass}>{item.label}</span> : null}
                    </span>
                  </li>
                );
              }

              return (
                <li key={item.path}>
                  <a
                    href={`#${item.path}`}
                    aria-current={active ? "page" : undefined}
                    aria-label={collapsed ? item.label : undefined}
                    onMouseEnter={
                      collapsed && onShowTip
                        ? (event) => onShowTip(item.label, event.currentTarget)
                        : undefined
                    }
                    onMouseLeave={collapsed ? onHideTip : undefined}
                    onFocus={
                      collapsed && onShowTip
                        ? (event) => onShowTip(item.label, event.currentTarget)
                        : undefined
                    }
                    onBlur={collapsed ? hideTipFallback(onHideTip) : undefined}
                    className={cn(
                      "relative flex items-center rounded-lg text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                      collapsed ? "mx-auto h-9 w-9 justify-center" : "px-3 py-2.5",
                      active
                        ? "bg-primary/14 font-semibold text-primary-text ring-1 ring-inset ring-primary/35 shadow-sm before:absolute before:bottom-2 before:left-1 before:top-2 before:w-[3px] before:rounded-full before:bg-primary"
                        : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                    )}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                    {!collapsed ? <span className={labelClass}>{item.label}</span> : null}

                    {!collapsed && item.badge ? (
                      <span
                        className="ml-1.5 shrink-0 whitespace-nowrap rounded-full bg-[#dc2626] px-2 py-0.5 text-[11px] font-bold leading-none text-white shadow-sm tabular"
                      >
                        {item.badge}
                      </span>
                    ) : null}
                    {collapsed && item.badge ? (
                      <span
                        aria-hidden
                        className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-critical ring-2 ring-card"
                      />
                    ) : null}
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </nav>
  );
}

function hideTipFallback(fn?: () => void) {
  return fn;
}
