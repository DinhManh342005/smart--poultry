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
  "transform 260ms cubic-bezier(0.22, 1, 0.36, 1), width 260ms cubic-bezier(0.22, 1, 0.36, 1), height 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease";
const CROSS_ENTER_TRANSITION =
  "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease";
const CROSS_EXIT_TRANSITION =
  "transform 150ms cubic-bezier(0.4, 0, 1, 1), opacity 140ms ease";

function osReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function measureLink(list: HTMLUListElement): { x: number; y: number; w: number; h: number } | null {
  const target = list.querySelector<HTMLElement>('[aria-current="page"]');
  if (!target) return null;
  const listRect = list.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  if (targetRect.width === 0 || targetRect.height === 0) return null;
  return {
    x: targetRect.left - listRect.left + list.scrollLeft,
    y: targetRect.top - listRect.top + list.scrollTop,
    w: targetRect.width,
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
  const lastRectsRef = useRef<Array<{ x: number; y: number } | null>>([]);
  const prevGroupRef = useRef<number | null>(null);
  const prevCollapsedRef = useRef<boolean>(collapsed);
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
    const layoutChanged = prevCollapsedRef.current !== collapsed;

    for (let idx = 0; idx < groups.length; idx += 1) {
      const list = listNodesRef.current[idx];
      const indicator = indicatorNodesRef.current[idx];
      if (!list || !indicator) continue;

      if (idx !== activeGroupIndex) {
        if (prevGroup === idx && activeGroupIndex !== -1 && !reduced && !layoutChanged) {
          const prevRect = lastRectsRef.current[idx];
          const exitOffset = activeGroupIndex > idx ? 10 : -10;
          indicator.style.transition = CROSS_EXIT_TRANSITION;
          if (prevRect) {
            indicator.style.transform = `translate3d(${prevRect.x.toFixed(2)}px, ${(prevRect.y + exitOffset).toFixed(2)}px, 0)`;
          }
          indicator.style.opacity = "0";
        } else {
          indicator.style.transition = "none";
          indicator.style.opacity = "0";
        }
        continue;
      }

      const rect = measureLink(list);
      if (!rect) {
        indicator.style.opacity = "0";
        continue;
      }
      lastRectsRef.current[idx] = { x: rect.x, y: rect.y };

      if (!initializedRef.current || reduced || layoutChanged) {
        indicator.style.transition = "none";
        indicator.style.width = `${rect.w.toFixed(2)}px`;
        indicator.style.height = `${rect.h.toFixed(2)}px`;
        indicator.style.transform = `translate3d(${rect.x.toFixed(2)}px, ${rect.y.toFixed(2)}px, 0)`;
        indicator.style.opacity = "1";
        void indicator.offsetWidth;
      } else if (prevGroup === activeGroupIndex) {
        indicator.style.transition = SAME_GROUP_TRANSITION;
        indicator.style.width = `${rect.w.toFixed(2)}px`;
        indicator.style.height = `${rect.h.toFixed(2)}px`;
        indicator.style.transform = `translate3d(${rect.x.toFixed(2)}px, ${rect.y.toFixed(2)}px, 0)`;
        indicator.style.opacity = "1";
      } else {
        const enterOffset = prevGroup !== null && activeGroupIndex > prevGroup ? -10 : 10;
        indicator.style.transition = "none";
        indicator.style.width = `${rect.w.toFixed(2)}px`;
        indicator.style.height = `${rect.h.toFixed(2)}px`;
        indicator.style.transform = `translate3d(${rect.x.toFixed(2)}px, ${(rect.y + enterOffset).toFixed(2)}px, 0)`;
        indicator.style.opacity = "0";
        void indicator.offsetWidth;
        indicator.style.transition = CROSS_ENTER_TRANSITION;
        indicator.style.transform = `translate3d(${rect.x.toFixed(2)}px, ${rect.y.toFixed(2)}px, 0)`;
        indicator.style.opacity = "1";
      }
    }

    prevGroupRef.current = activeGroupIndex;
    prevCollapsedRef.current = collapsed;
    initializedRef.current = true;
  }, [activePath, activeGroupIndex, groups.length, collapsed, userReduced]);

  useEffect(() => {
    if (typeof ResizeObserver === "undefined") return;
    const observers: ResizeObserver[] = [];

    for (let idx = 0; idx < groups.length; idx += 1) {
      const list = listNodesRef.current[idx];
      if (!list) continue;
      let lastW = Math.round(list.getBoundingClientRect().width);
      let lastH = Math.round(list.getBoundingClientRect().height);

      const observer = new ResizeObserver((entries) => {
        const box = entries[0]?.contentRect;
        if (!box) return;
        const w = Math.round(box.width);
        const h = Math.round(box.height);
        if (w === lastW && h === lastH) return;
        lastW = w;
        lastH = h;
        const indicator = indicatorNodesRef.current[idx];
        if (!indicator || prevGroupRef.current !== idx) return;
        const rect = measureLink(list);
        if (!rect) return;
        lastRectsRef.current[idx] = { x: rect.x, y: rect.y };
        indicator.style.transition = "none";
        indicator.style.width = `${rect.w.toFixed(2)}px`;
        indicator.style.height = `${rect.h.toFixed(2)}px`;
        indicator.style.transform = `translate3d(${rect.x.toFixed(2)}px, ${rect.y.toFixed(2)}px, 0)`;
      });
      observer.observe(list);
      observers.push(observer);
    }

    return () => observers.forEach((observer) => observer.disconnect());
  }, [groups.length]);

  return (
    <nav
      className={cn("flex-1 overflow-y-auto", collapsed ? "space-y-2.5 p-2" : "space-y-3 p-3")}
      aria-label="Điều hướng chính"
    >
      {groups.map((group, groupIndex) => (
        <section
          key={group.label}
          aria-label={group.label}
          className={cn(
            "overflow-hidden rounded-md border border-border/50 bg-background/70 dark:bg-secondary/35",
            collapsed ? "p-1" : "p-1.5",
          )}
        >
          {!collapsed ? (
            <div className="px-2 pb-1.5 pt-0.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {group.label}
            </div>
          ) : null}
          <ul ref={setListNode(groupIndex)} className="relative space-y-0.5 overflow-hidden rounded-md">
            <span
              ref={setIndicatorNode(groupIndex)}
              aria-hidden
              style={{ opacity: 0 }}
              className="pointer-events-none absolute left-0 top-0 z-0 rounded-md bg-primary/15 before:absolute before:bottom-1.5 before:left-0 before:top-1.5 before:w-0.5 before:rounded-full before:bg-primary"
            />
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.path, route);
              if (item.disabled) {
                return (
                  <li key={item.path}>
                    <span
                      className={cn(
                        "relative z-10 flex cursor-not-allowed items-center rounded-md py-2 text-sm text-muted-foreground/60",
                        collapsed ? "justify-center px-0" : "gap-3 px-2.5",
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
                      <Icon className="h-4 w-4 shrink-0" aria-hidden />
                      {!collapsed ? <span className="flex-1 truncate">{item.label}</span> : null}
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
                      collapsed && onShowTip ? (event) => onShowTip(item.label, event.currentTarget) : undefined
                    }
                    onMouseLeave={collapsed ? onHideTip : undefined}
                    onFocus={
                      collapsed && onShowTip ? (event) => onShowTip(item.label, event.currentTarget) : undefined
                    }
                    onBlur={collapsed ? onHideTip : undefined}
                    className={cn(
                      "relative z-10 flex items-center rounded-md py-2 text-sm font-medium transition-colors duration-200",
                      collapsed ? "justify-center px-0" : "gap-3 px-2.5",
                      active
                        ? "text-primary-text"
                        : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden />
                    {!collapsed ? <span className="flex-1 truncate">{item.label}</span> : null}
                    {!collapsed && item.badge ? (
                      <span className="rounded-full bg-attention/15 px-1.5 py-0.5 text-[11px] font-semibold text-attention">
                        {item.badge}
                      </span>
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
