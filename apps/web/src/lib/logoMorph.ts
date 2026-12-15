export interface LogoMorphRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface LogoMorphSnapshot {
  direction: "to-app" | "to-login";
  fromRect: LogoMorphRect;
  panelWidth: number | null;
}

export function findVisibleBrandLogo(): HTMLElement | null {
  if (typeof document === "undefined") return null;
  const candidates = Array.from(document.querySelectorAll<HTMLElement>('[data-brand-logo="true"]'));
  for (const el of candidates) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return el;
    }
  }
  return null;
}

export function captureBrandLogoRect(): LogoMorphRect | null {
  const el = findVisibleBrandLogo();
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}
