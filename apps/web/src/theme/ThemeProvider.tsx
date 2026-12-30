import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

export type Theme = "dark" | "light";

interface ThemeContextValue {
  theme: Theme;
  toggle: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "dark",
  toggle: () => {},
});

const STORAGE_KEY = "sp-theme";

function getInitialTheme(): Theme {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved === "light" || saved === "dark" ? saved : "dark";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const syncedFromDesktopRef = useRef(false);

  // Đồng bộ 2 chiều theo thời gian thực khi người dùng đổi Sáng/Tối trong cửa sổ Cài đặt Desktop (⚙️)
  useEffect(() => {
    const unsubscribe = window.smartPoultryDesktop?.onThemeChange?.((next) => {
      if (next !== "light" && next !== "dark") return;
      syncedFromDesktopRef.current = true;
      setTheme((previous) => (previous === next ? previous : next));
    });
    return () => unsubscribe?.();
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.style.colorScheme = theme;
    localStorage.setItem(STORAGE_KEY, theme);

    if (syncedFromDesktopRef.current) {
      syncedFromDesktopRef.current = false;
      return;
    }
    void window.smartPoultryDesktop?.setTheme?.(theme, { persist: true, broadcast: true });
  }, [theme]);

  const toggle = () => setTheme((previous) => (previous === "dark" ? "light" : "dark"));

  return <ThemeContext.Provider value={{ theme, toggle }}>{children}</ThemeContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
