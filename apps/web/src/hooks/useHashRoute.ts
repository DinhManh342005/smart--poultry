import { useEffect, useState } from "react";

function readHash(): string {
  const raw = window.location.hash;
  return raw.length > 0 ? raw.slice(1) : "/";
}

/** Trả về route hiện tại theo hash (vd "#/houses/abc" → "/houses/abc"). */
export function useHashRoute(): string {
  const [route, setRoute] = useState<string>(readHash);

  useEffect(() => {
    const onChange = () => setRoute(readHash());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  return route;
}

/** Điều hướng không cần router lib (đổi hash). */
export function navigate(path: string): void {
  window.location.hash = path;
}
