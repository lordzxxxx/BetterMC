import { useEffect, useRef, useState } from "react";

type UseScrollRevealHeaderOptions = {
  /** Keep navbar forced visible (e.g. when mobile drawer or Explore menu is open). */
  locked?: boolean;
  /** Route key that forces the navbar back into view on navigation. */
  routeKey?: string;
  /** Distance from top before the navbar is allowed to ease out. */
  hideAfterPx?: number;
  /** Minimum downward delta before easing out (prevents jitter). */
  downThresholdPx?: number;
  /** Minimum upward delta before easing back in (snappy reveal). */
  upThresholdPx?: number;
};

type ScrollHeaderState = {
  hidden: boolean;
  scrolled: boolean;
  routeKey: string;
};

/**
 * Smooth scroll-aware navbar visibility hook.
 * Eases the sticky header out when scrolling down past the top area
 * and eases it back in as soon as the user scrolls up.
 */
export function useScrollRevealHeader({
  locked = false,
  routeKey = "",
  hideAfterPx = 96,
  downThresholdPx = 18,
  upThresholdPx = 10,
}: UseScrollRevealHeaderOptions = {}) {
  const [scrollState, setScrollState] = useState<ScrollHeaderState>({
    hidden: false,
    scrolled: false,
    routeKey,
  });

  const lastYRef = useRef(0);
  const anchorYRef = useRef(0);
  const directionRef = useRef<"up" | "down" | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const y = Math.max(0, window.scrollY || 0);
    lastYRef.current = y;
    anchorYRef.current = y;
    directionRef.current = null;

    const handleScroll = () => {
      if (rafRef.current !== null) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        const currentY = Math.max(0, window.scrollY || 0);
        const delta = currentY - lastYRef.current;
        lastYRef.current = currentY;

        const nextScrolled = currentY > 16;

        if (locked || currentY <= hideAfterPx) {
          anchorYRef.current = currentY;
          directionRef.current = null;
          setScrollState((prev) =>
            prev.hidden === false &&
            prev.scrolled === nextScrolled &&
            prev.routeKey === routeKey
              ? prev
              : { hidden: false, scrolled: nextScrolled, routeKey },
          );
          return;
        }

        if (delta > 0) {
          if (directionRef.current !== "down") {
            directionRef.current = "down";
            anchorYRef.current = currentY - delta;
          }
          if (currentY - anchorYRef.current >= downThresholdPx) {
            setScrollState((prev) =>
              prev.hidden === true &&
              prev.scrolled === nextScrolled &&
              prev.routeKey === routeKey
                ? prev
                : { hidden: true, scrolled: nextScrolled, routeKey },
            );
            return;
          }
        } else if (delta < 0) {
          if (directionRef.current !== "up") {
            directionRef.current = "up";
            anchorYRef.current = currentY - delta;
          }
          if (anchorYRef.current - currentY >= upThresholdPx) {
            setScrollState((prev) =>
              prev.hidden === false &&
              prev.scrolled === nextScrolled &&
              prev.routeKey === routeKey
                ? prev
                : { hidden: false, scrolled: nextScrolled, routeKey },
            );
            return;
          }
        }

        setScrollState((prev) =>
          prev.scrolled === nextScrolled && prev.routeKey === routeKey
            ? prev
            : { ...prev, scrolled: nextScrolled, routeKey },
        );
      });
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [locked, routeKey, hideAfterPx, downThresholdPx, upThresholdPx]);

  const sameRoute = scrollState.routeKey === routeKey;
  return {
    isHidden: locked || !sameRoute ? false : scrollState.hidden,
    isScrolled: sameRoute ? scrollState.scrolled : false,
  };
}
