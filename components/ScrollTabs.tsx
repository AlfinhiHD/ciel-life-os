"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface ScrollTabsProps {
  children: React.ReactNode;
  className?: string;
  wrapperClassName?: string;
  ariaLabel?: string;
  role?: React.AriaRole;
  /** CSS color token for left/right edge fade masks when overflowing. */
  fadeColor?: string;
}

/**
 * Horizontal tab/filter strip with hidden native scrollbar, smooth edge fades,
 * mouse-wheel horizontal panning, and sleek overflow chevron buttons.
 */
export function ScrollTabs({
  children,
  className = "",
  wrapperClassName = "",
  ariaLabel,
  role,
  fadeColor = "var(--canvas)",
}: ScrollTabsProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const updateScrollBounds = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(maxScroll - el.scrollLeft > 4);
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;

    updateScrollBounds();

    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth + 2) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };

    el.addEventListener("scroll", updateScrollBounds, { passive: true });
    el.addEventListener("wheel", onWheel, { passive: false });

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(updateScrollBounds)
        : null;
    ro?.observe(el);
    window.addEventListener("resize", updateScrollBounds);

    return () => {
      el.removeEventListener("scroll", updateScrollBounds);
      el.removeEventListener("wheel", onWheel);
      ro?.disconnect();
      window.removeEventListener("resize", updateScrollBounds);
    };
  }, [updateScrollBounds]);

  function panBy(delta: number) {
    scrollerRef.current?.scrollBy({ left: delta, behavior: "smooth" });
  }

  return (
    <div className={`relative min-w-0 ${wrapperClassName}`}>
      {canLeft ? (
        <div
          style={{
            background: `linear-gradient(to right, ${fadeColor} 45%, transparent)`,
          }}
          className="pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center pl-0.5 pr-4"
        >
          <button
            type="button"
            tabIndex={-1}
            aria-label="Geser tab ke kiri"
            onClick={() => panBy(-160)}
            className="pointer-events-auto w-6 h-6 rounded-full bg-[var(--surface)]/95 border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--amber)] hover:border-[var(--amber-border)] shadow-sm flex items-center justify-center cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <div
        ref={scrollerRef}
        role={role}
        aria-label={ariaLabel}
        className={`ciel-scroll-tabs flex items-center overflow-x-auto py-1 ${
          canLeft ? "pl-7 " : ""
        }${canRight ? "pr-7 " : ""}${className}`}
      >
        {children}
      </div>

      {canRight ? (
        <div
          style={{
            background: `linear-gradient(to left, ${fadeColor} 45%, transparent)`,
          }}
          className="pointer-events-none absolute inset-y-0 right-0 z-10 flex items-center pr-0.5 pl-4"
        >
          <button
            type="button"
            tabIndex={-1}
            aria-label="Geser tab ke kanan"
            onClick={() => panBy(160)}
            className="pointer-events-auto w-6 h-6 rounded-full bg-[var(--surface)]/95 border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--amber)] hover:border-[var(--amber-border)] shadow-sm flex items-center justify-center cursor-pointer transition-colors"
          >
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
