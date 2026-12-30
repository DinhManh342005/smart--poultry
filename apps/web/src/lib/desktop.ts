import { useEffect, useState } from "react";

export interface DesktopWindowState {
  maximized: boolean;
  fullscreen: boolean;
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
  setTheme?: (theme: "light" | "dark" | "system") => Promise<string>;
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

export function useDesktopWindowState(): DesktopWindowState & { isDesktop: boolean } {
  const isDesktop = isDesktopApp();
  const [windowState, setWindowState] = useState<DesktopWindowState>({
    maximized: false,
    fullscreen: false,
  });

  useEffect(() => {
    const bridge = getDesktopBridge();
    if (!bridge) return;

    document.documentElement.classList.add("desktop-acrylic-host");
    let cancelled = false;

    bridge
      .getWindowState?.()
      .then((initial) => {
        if (!cancelled && initial) {
          setWindowState(initial);
        }
      })
      .catch(() => undefined);

    const unsubscribe = bridge.onWindowStateChange?.((next) => {
      if (!cancelled && next) {
        setWindowState(next);
      }
    });

    return () => {
      cancelled = true;
      unsubscribe?.();
      document.documentElement.classList.remove("desktop-acrylic-host");
    };
  }, []);

  return { isDesktop, ...windowState };
}
