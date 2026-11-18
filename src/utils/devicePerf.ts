import { useEffect, useState, RefObject } from "react";

export type DeviceTier = "low" | "balanced" | "high";

export interface DevicePerfProfile {
  tier: DeviceTier;
  isTouchDevice: boolean;
  prefersReducedMotion: boolean;
  maxDpr: number;
  shadowMapSize: number;
  enableAntialias: boolean;
  canvasDprCap: number;
}

let cachedProfile: DevicePerfProfile | null = null;

/**
 * Classifies the visitor's device once and caches the profile so every
 * 3D scene and animation engine shares consistent adaptive GPU budgets.
 */
export function getDevicePerfProfile(): DevicePerfProfile {
  if (cachedProfile) return cachedProfile;

  if (typeof window === "undefined") {
    cachedProfile = {
      tier: "balanced",
      isTouchDevice: false,
      prefersReducedMotion: false,
      maxDpr: 1.5,
      shadowMapSize: 1024,
      enableAntialias: true,
      canvasDprCap: 1.5,
    };
    return cachedProfile;
  }

  const nav = window.navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean; effectiveType?: string };
  };

  const cores = nav.hardwareConcurrency || 4;
  const memory = nav.deviceMemory || 4;
  const dpr = window.devicePixelRatio || 1;
  const isTouchDevice =
    window.matchMedia?.("(pointer: coarse)").matches || window.innerWidth < 768;
  const prefersReducedMotion =
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || false;
  const saveData = Boolean(nav.connection?.saveData);

  let tier: DeviceTier = "balanced";
  if (prefersReducedMotion || saveData || cores <= 2 || memory <= 2) {
    tier = "low";
  } else if (!isTouchDevice && cores >= 6 && memory >= 8) {
    tier = "high";
  }

  const maxDpr =
    tier === "low"
      ? 1.0
      : tier === "balanced"
      ? Math.min(dpr, isTouchDevice ? 1.25 : 1.5)
      : Math.min(dpr, 1.75);

  const shadowMapSize = tier === "high" ? 2048 : tier === "balanced" ? 1024 : 512;
  const enableAntialias = tier !== "low";
  const canvasDprCap = tier === "low" ? 1 : tier === "balanced" ? Math.min(dpr, 1.5) : Math.min(dpr, 2);

  cachedProfile = {
    tier,
    isTouchDevice,
    prefersReducedMotion,
    maxDpr,
    shadowMapSize,
    enableAntialias,
    canvasDprCap,
  };

  return cachedProfile;
}

/**
 * Tracks whether an element is near/inside the viewport AND the page tab is active.
 * Automatically pauses off-screen 3D WebGL loops to save GPU & battery on any device.
 */
export function useElementVisibility(
  ref: RefObject<HTMLElement | null>,
  rootMargin = "160px"
): boolean {
  const [isIntersecting, setIsIntersecting] = useState(true);
  const [isTabVisible, setIsTabVisible] = useState(
    typeof document !== "undefined" ? document.visibilityState !== "hidden" : true
  );

  useEffect(() => {
    const onVisChange = () => {
      setIsTabVisible(document.visibilityState !== "hidden");
    };
    document.addEventListener("visibilitychange", onVisChange);
    return () => document.removeEventListener("visibilitychange", onVisChange);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]) {
          setIsIntersecting(entries[0].isIntersecting);
        }
      },
      { rootMargin, threshold: 0.01 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, rootMargin]);

  return isIntersecting && isTabVisible;
}

/**
 * Schedules a non-urgent callback during browser idle windows with Safari fallback.
 */
export function scheduleIdleTask(cb: () => void, timeoutMs = 2000): () => void {
  if (typeof window === "undefined") return () => {};
  const win = window as Window & {
    requestIdleCallback?: (fn: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (id: number) => void;
  };
  if (typeof win.requestIdleCallback === "function") {
    const id = win.requestIdleCallback(cb, { timeout: timeoutMs });
    return () => win.cancelIdleCallback?.(id);
  }
  const timer = window.setTimeout(cb, 350);
  return () => window.clearTimeout(timer);
}
