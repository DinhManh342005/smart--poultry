import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { isMotionReduced } from "../lib/motion";

export type Theme = "dark" | "light";

export interface ThemeRippleOrigin {
  x: number;
  y: number;
}

interface ThemeContextValue {
  theme: Theme;
  toggle: (origin?: ThemeRippleOrigin) => void;
}

interface ViewTransitionLike {
  ready: Promise<void>;
  finished: Promise<void>;
}

type StartViewTransitionFn = (update: () => void) => ViewTransitionLike;

const ThemeContext = createContext<ThemeContextValue>({
  theme: "dark",
  toggle: () => {},
});

const STORAGE_KEY = "sp-theme";

function backdropForTheme(mode: Theme): string {
  const isAcrylicHost =
    typeof document !== "undefined" &&
    document.documentElement.classList.contains("desktop-acrylic-host");
  if (isAcrylicHost) {
    return mode === "dark" ? "#0b1322" : "#eceee9";
  }
  return mode === "dark" ? "#080f1a" : "#f5f4f0";
}

function getInitialTheme(): Theme {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved === "light" || saved === "dark" ? saved : "dark";
}

function resolveRippleOrigin(origin?: ThemeRippleOrigin): ThemeRippleOrigin {
  if (origin && Number.isFinite(origin.x) && Number.isFinite(origin.y)) {
    return origin;
  }
  if (typeof document !== "undefined") {
    const button = document.querySelector<HTMLElement>('[data-theme-toggle="true"]');
    if (button) {
      const rect = button.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      }
    }
  }
  if (typeof window !== "undefined") {
    return { x: Math.max(24, window.innerWidth - 180), y: 28 };
  }
  return { x: 0, y: 0 };
}

function applyRootThemeDom(next: Theme): void {
  const root = document.documentElement;
  root.classList.toggle("dark", next === "dark");
  root.style.colorScheme = next;
  localStorage.setItem(STORAGE_KEY, next);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const themeRef = useRef<Theme>(theme);
  const syncedFromDesktopRef = useRef(false);
  const deferAcrylicRef = useRef(false);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  const transitionToTheme = useCallback(
    (next: Theme, origin?: ThemeRippleOrigin, fromDesktop = false) => {
      const prev = themeRef.current;
      if (next === prev) return;

      const commit = (usedViewTransition: boolean) => {
        if (fromDesktop) {
          syncedFromDesktopRef.current = true;
        }
        deferAcrylicRef.current = usedViewTransition;
        themeRef.current = next;
        applyRootThemeDom(next);
        setTheme(next);
      };

      const startVT =
        typeof document !== "undefined"
          ? (
              document as Document & { startViewTransition?: StartViewTransitionFn }
            ).startViewTransition?.bind(document)
          : undefined;

      if (!startVT || isMotionReduced()) {
        commit(false);
        return;
      }

      const root = document.documentElement;
      const { x, y } = resolveRippleOrigin(origin);
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y),
      );
      // Cộng thêm đuôi mềm (220px) để biên nhòe phủ kín 100% góc xa nhất trước khi kết thúc
      root.style.setProperty("--theme-bloom-x", `${x.toFixed(1)}px`);
      root.style.setProperty("--theme-bloom-y", `${y.toFixed(1)}px`);
      root.style.setProperty("--theme-bloom-end", `${Math.ceil(endRadius + 220)}px`);
      root.style.setProperty("--theme-old-bg", backdropForTheme(prev));
      root.style.setProperty("--theme-new-bg", backdropForTheme(next));
      root.dataset.themeRippling = "1";

      let transition: ViewTransitionLike;
      try {
        transition = startVT(() => {
          flushSync(() => commit(true));
        });
      } catch {
        delete root.dataset.themeRippling;
        commit(false);
        return;
      }

      transition.finished
        .catch(() => undefined)
        .finally(() => {
          delete root.dataset.themeRippling;
        });
    },
    [],
  );

  // Đồng bộ 2 chiều theo thời gian thực khi người dùng đổi Sáng/Tối trong cửa sổ Cài đặt Desktop (⚙️)
  useEffect(() => {
    const unsubscribe = window.smartPoultryDesktop?.onThemeChange?.((next) => {
      if (next !== "light" && next !== "dark") return;
      transitionToTheme(next, undefined, true);
    });
    return () => unsubscribe?.();
  }, [transitionToTheme]);

  useEffect(() => {
    applyRootThemeDom(theme);

    const shouldDefer = deferAcrylicRef.current;
    deferAcrylicRef.current = false;

    if (syncedFromDesktopRef.current) {
      syncedFromDesktopRef.current = false;
      return;
    }
    void window.smartPoultryDesktop?.setTheme?.(theme, {
      persist: true,
      broadcast: true,
      ...(shouldDefer ? { deferAcrylicMs: 220 } : {}),
    });
  }, [theme]);

  const toggle = useCallback(
    (origin?: ThemeRippleOrigin) => {
      const next: Theme = themeRef.current === "dark" ? "light" : "dark";
      transitionToTheme(next, origin, false);
    },
    [transitionToTheme],
  );

  return <ThemeContext.Provider value={{ theme, toggle }}>{children}</ThemeContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
