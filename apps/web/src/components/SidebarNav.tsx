import { useCallback, useEffect, useRef } from "react";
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

const SAME_GROUP_TRANSITION =
  "transform 260ms cubic-bezier(0.22, 1, 0.36, 1), height 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease";
const CROSS_ENTER_TRANSITION = "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease";
const CROSS_EXIT_TRANSITION = "transform 150ms cubic-bezier(0.4, 0, 1, 1), opacity 140ms ease";

function osReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function measureLinkY(list: HTMLUListElement): { y: number; h: number } | null {
  const target = list.querySelector<HTMLElement>('[aria-current="page"]');
  if (!target) return null;
  const listRect = list.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  if (targetRect.height === 0) return null;
  return {
    y: targetRect.top - listRect.top + list.scrollTop,
    h: targetRect.height,
  };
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
  const { reduced: userReduced } = useMotionPreference();
  const listNodesRef = useRef<Array<HTMLUListElement | null>>([]);
  const indicatorNodesRef = useRef<Array<HTMLSpanElement | null>>([]);
  const lastYRef = useRef<Array<number | null>>([]);
  const prevGroupRef = useRef<number | null>(null);
  const initializedRef = useRef(false);

  const activeGroupIndex = groups.findIndex((group) =>
    group.items.some((item) => !item.disabled && isActive(item.path, route)),
  );
  const activePath =
    groups
      .flatMap((group) => group.items)
      .find((item) => !item.disabled && isActive(item.path, route))?.path ?? "";

  const setListNode = useCallback(
    (index: number) => (node: HTMLUListElement | null) => {
      listNodesRef.current[index] = node;
    },
    [],
  );

  const setIndicatorNode = useCallback(
    (index: number) => (node: HTMLSpanElement | null) => {
      indicatorNodesRef.current[index] = node;
    },
    [],
  );

  useEffect(() => {
    const reduced = userReduced || osReducedMotion();
    const prevGroup = prevGroupRef.current;

    for (let idx = 0; idx < groups.length; idx += 1) {
      const list = listNodesRef.current[idx];
      const indicator = indicatorNodesRef.current[idx];
      if (!list || !indicator) continue;

      if (idx !== activeGroupIndex) {
        if (prevGroup === idx && activeGroupIndex !== -1 && !reduced) {
          const prevY = lastYRef.current[idx];
          const exitOffset = activeGroupIndex > idx ? 10 : -10;
          indicator.style.transition = CROSS_EXIT_TRANSITION;
          if (prevY !== null && prevY !== undefined) {
            indicator.style.transform = `translate3d(0, ${(prevY + exitOffset).toFixed(2)}px, 0)`;
          }
          indicator.style.opacity = "0";
        } else {
          indicator.style.transition = "none";
          indicator.style.opacity = "0";
        }
        continue;
      }

      const rect = measureLinkY(list);
      if (!rect) {
        indicator.style.opacity = "0";
        continue;
      }
      lastYRef.current[idx] = rect.y;

      if (!initializedRef.current || reduced) {
        indicator.style.transition = "none";
        indicator.style.height = `${rect.h.toFixed(2)}px`;
        indicator.style.transform = `translate3d(0, ${rect.y.toFixed(2)}px, 0)`;
        indicator.style.opacity = "1";
        void indicator.offsetWidth;
      } else if (prevGroup === activeGroupIndex) {
        indicator.style.transition = SAME_GROUP_TRANSITION;
        indicator.style.height = `${rect.h.toFixed(2)}px`;
        indicator.style.transform = `translate3d(0, ${rect.y.toFixed(2)}px, 0)`;
        indicator.style.opacity = "1";
      } else {
        const enterOffset = prevGroup !== null && activeGroupIndex > prevGroup ? -10 : 10;
        indicator.style.transition = "none";
        indicator.style.height = `${rect.h.toFixed(2)}px`;
        indicator.style.transform = `translate3d(0, ${(rect.y + enterOffset).toFixed(2)}px, 0)`;
        indicator.style.opacity = "0";
        void indicator.offsetWidth;
        indicator.style.transition = CROSS_ENTER_TRANSITION;
        indicator.style.transform = `translate3d(0, ${rect.y.toFixed(2)}px, 0)`;
        indicator.style.opacity = "1";
      }
    }

    prevGroupRef.current = activeGroupIndex;
    initializedRef.current = true;
  }, [activePath, activeGroupIndex, groups.length, userReduced]);

  const smooth = !userReduced;

  return (
    <nav
      className="flex-1 space-y-2.5 overflow-y-auto overflow-x-hidden px-2.5 py-3"
      aria-label="Điều hướng chính"
    >
      {groups.map((group, groupIndex) => (
        <section
          key={group.label}
          aria-label={group.label}
          className="glass-group overflow-hidden rounded-md border p-1.5"
        >
          <div
            aria-hidden={collapsed || undefined}
            className={cn(
              "overflow-hidden whitespace-nowrap px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground",
              smooth &&
                "transition-[max-height,opacity,padding] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
              collapsed ? "max-h-0 pb-0 pt-0 opacity-0" : "max-h-6 pb-1.5 pt-0.5 opacity-100",
            )}
          >
            {group.label}
          </div>
          <ul
            ref={setListNode(groupIndex)}
            className="relative space-y-0.5 overflow-hidden rounded-md"
          >
            <span
              ref={setIndicatorNode(groupIndex)}
              aria-hidden
              style={{ opacity: 0 }}
              className="pointer-events-none absolute inset-x-0 top-0 z-0 rounded-md bg-primary/15 before:absolute before:bottom-1.5 before:left-0 before:top-1.5 before:w-0.5 before:rounded-full before:bg-primary"
            />
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.path, route);
              const labelClass = cn(
                "overflow-hidden truncate whitespace-nowrap",
                smooth &&
                  "transition-[max-width,opacity,margin] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
                collapsed ? "ml-0 max-w-0 opacity-0" : "ml-3 max-w-[176px] flex-1 opacity-100",
              );

              if (item.disabled) {
                return (
                  <li key={item.path}>
                    <span
                      className="relative z-10 flex cursor-not-allowed items-center rounded-md px-[9px] py-2 text-sm text-muted-foreground/60"
                      aria-disabled="true"
                      aria-label={collapsed ? `${item.label} (chưa khả dụng)` : undefined}
                      onMouseEnter={
                        collapsed && onShowTip
                          ? (event) => onShowTip(`${item.label} (sắp có)`, event.currentTarget)
                          : undefined
                      }
                      onMouseLeave={collapsed ? onHideTip : undefined}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden />
                      <span className={labelClass}>{item.label}</span>
                      {!collapsed && item.badge ? (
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
                    onBlur={collapsed ? onHideTip : undefined}
                    className={cn(
                      "relative z-10 flex items-center rounded-md px-[9px] py-2 text-sm font-medium transition-colors duration-200",
                      active
                        ? "text-primary-text"
                        : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden />
                    <span className={labelClass}>{item.label}</span>
                    {!collapsed && item.badge ? (
                      <span className="ml-1.5 rounded-full bg-critical/15 px-1.5 py-0.5 text-[11px] font-bold text-critical tabular">
                        {item.badge}
                      </span>
                    ) : null}
                    {collapsed && item.badge ? (
                      <span
                        aria-hidden
                        className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-critical"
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
