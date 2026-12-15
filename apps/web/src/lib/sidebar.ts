import { useSyncExternalStore } from "react";

export const SIDEBAR_KEY = "sp-sidebar";

const listeners = new Set<() => void>();

export function isSidebarCollapsed(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_KEY) === "collapsed";
  } catch {
    return false;
  }
}

export function setSidebarCollapsed(collapsed: boolean): void {
  try {
    if (collapsed) {
      window.localStorage.setItem(SIDEBAR_KEY, "collapsed");
    } else {
      window.localStorage.removeItem(SIDEBAR_KEY);
    }
  } catch {
    // Chế độ riêng tư chặn storage: vẫn giữ trong phiên hiện tại.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useSidebarPreference(): { collapsed: boolean; toggle: () => void } {
  const collapsed = useSyncExternalStore(subscribe, isSidebarCollapsed, () => false);
  return {
    collapsed,
    toggle: () => setSidebarCollapsed(!collapsed),
  };
}
