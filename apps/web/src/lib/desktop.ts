import { useEffect, useRef, useState } from "react";
import { isMotionReduced } from "./motion";

export interface DesktopWindowState {
  maximized: boolean;
  fullscreen: boolean;
}

export interface DesktopThemeOptions {
  persist?: boolean;
  broadcast?: boolean;
  deferAcrylicMs?: number;
}

export interface SmartPoultryDesktopBridge {
  isDesktop: boolean;
  platform: string;
  getConfig?: () => Promise<Record<string, unknown>>;
  saveConfig?: (patch: Record<string, unknown>) => Promise<Record<string, unknown>>;
  testConnection?: (candidateUrl: string) => Promise<Record<string, unknown>>;
  openSettings?: () => Promise<boolean>;
  closeSettings?: () => Promise<boolean>;
  sendTestNotification?: () => Promise<boolean>;
  getRuntimeInfo?: () => Promise<Record<string, unknown>>;
  minimizeWindow?: () => Promise<boolean>;
  toggleMaximizeWindow?: () => Promise<DesktopWindowState>;
  closeWindow?: () => Promise<boolean>;
  getWindowState?: () => Promise<DesktopWindowState>;
  setTheme?: (theme: "light" | "dark" | "system", options?: DesktopThemeOptions) => Promise<string>;
  onThemeChange?: (listener: (theme: "light" | "dark") => void) => () => void;
  onWindowStateChange?: (listener: (state: DesktopWindowState) => void) => () => void;
}

declare global {
  interface Window {
    smartPoultryDesktop?: SmartPoultryDesktopBridge;
  }
}

export function getDesktopBridge(): SmartPoultryDesktopBridge | null {
  if (typeof window === "undefined") return null;
  const bridge = window.smartPoultryDesktop;
  return bridge && bridge.isDesktop ? bridge : null;
}

export function isDesktopApp(): boolean {
  return getDesktopBridge() !== null;
}

let activeWindowTransition = false;
let osTransitionTimer: number | null = null;

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => resolve());
  });
}

/**
 * Phóng to ↔ Khôi phục êm theo 2 pha chuẩn đường cong Expo-Out / Fluent Windows 11:
 * 1) Thu nhẹ các khối kính (110ms) trước khi Electron đổi cỡ cửa sổ (loại bỏ frame nhảy cắt)
 * 2) Lướt mở mượt 420ms theo cubic-bezier(0.16, 1, 0.3, 1) sau khi cửa sổ đã an tọa kích thước mới.
 */
export async function toggleDesktopMaximizeSmooth(currentlyMaximized: boolean): Promise<void> {
  const bridge = getDesktopBridge();
  if (!bridge?.toggleMaximizeWindow) return;

  if (isMotionReduced()) {
    await bridge.toggleMaximizeWindow();
    return;
  }

  if (activeWindowTransition) return;
  activeWindowTransition = true;
  if (osTransitionTimer !== null) {
    window.clearTimeout(osTransitionTimer);
    osTransitionTimer = null;
  }

  const root = document.documentElement;
  const expanding = !currentlyMaximized;

  try {
    root.dataset.desktopTransition = expanding ? "tuck-expand" : "tuck-restore";
    await waitMs(115);
    await bridge.toggleMaximizeWindow();
    await nextFrame();
    await nextFrame();
    root.dataset.desktopTransition = expanding ? "glide-expand" : "glide-restore";
    await waitMs(440);
  } finally {
    delete root.dataset.desktopTransition;
    activeWindowTransition = false;
  }
}

export function useDesktopWindowState(): DesktopWindowState & { isDesktop: boolean } {
  const isDesktop = isDesktopApp();
  const [windowState, setWindowState] = useState<DesktopWindowState>({
    maximized: false,
    fullscreen: false,
  });
  const lastMaximizedRef = useRef<boolean | null>(null);

  useEffect(() => {
    const bridge = getDesktopBridge();
    if (!bridge) return;

    document.documentElement.classList.add("desktop-acrylic-host");
    let cancelled = false;

    bridge
      .getWindowState?.()
      .then((initial) => {
        if (!cancelled && initial) {
          lastMaximizedRef.current = initial.maximized;
          setWindowState(initial);
        }
      })
      .catch(() => undefined);

    const unsubscribe = bridge.onWindowStateChange?.((next) => {
      if (cancelled || !next) return;
      const prevMaximized = lastMaximizedRef.current;
      lastMaximizedRef.current = next.maximized;
      setWindowState(next);

      // Khi người dùng phóng to/thu nhỏ từ OS (double-click Topbar hoặc Win+Up), vẫn lướt dịu không bị cắt gắt
      if (
        !activeWindowTransition &&
        prevMaximized !== null &&
        prevMaximized !== next.maximized &&
        !isMotionReduced()
      ) {
        if (osTransitionTimer !== null) {
          window.clearTimeout(osTransitionTimer);
        }
        const root = document.documentElement;
        root.dataset.desktopTransition = next.maximized ? "os-expand" : "os-restore";
        osTransitionTimer = window.setTimeout(() => {
          osTransitionTimer = null;
          if (!activeWindowTransition) {
            delete root.dataset.desktopTransition;
          }
        }, 420);
      }
    });

    return () => {
      cancelled = true;
      if (osTransitionTimer !== null) {
        window.clearTimeout(osTransitionTimer);
        osTransitionTimer = null;
      }
      delete document.documentElement.dataset.desktopTransition;
      unsubscribe?.();
      document.documentElement.classList.remove("desktop-acrylic-host");
    };
  }, []);

  return { isDesktop, ...windowState };
}
