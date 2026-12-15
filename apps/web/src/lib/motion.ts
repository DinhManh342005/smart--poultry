import { useSyncExternalStore } from "react";

/** Người dùng chủ động tắt chuyển động nền (tàn lửa, chart tự vẽ, entrance). */
export const MOTION_KEY = "sp-motion";

const listeners = new Set<() => void>();

export function isMotionReduced(): boolean {
  try {
    return window.localStorage.getItem(MOTION_KEY) === "reduce";
  } catch {
    return false;
  }
}

export function applyMotionPreference(reduced: boolean): void {
  const root = document.documentElement;
  if (reduced) {
    root.dataset.motion = "reduce";
  } else {
    delete root.dataset.motion;
  }
}

export function setMotionReduced(reduced: boolean): void {
  try {
    if (reduced) {
      window.localStorage.setItem(MOTION_KEY, "reduce");
    } else {
      window.localStorage.removeItem(MOTION_KEY);
    }
  } catch {
    // Chế độ riêng tư chặn storage: vẫn áp cho phiên hiện tại.
  }
  applyMotionPreference(reduced);
  listeners.forEach((listener) => listener());
}

/** Gọi một lần lúc app khởi động, trước render, để không nháy animation. */
export function initMotionPreference(): void {
  applyMotionPreference(isMotionReduced());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useMotionPreference(): { reduced: boolean; toggle: () => void } {
  const reduced = useSyncExternalStore(subscribe, isMotionReduced, () => false);
  return {
    reduced,
    toggle: () => setMotionReduced(!reduced),
  };
}
