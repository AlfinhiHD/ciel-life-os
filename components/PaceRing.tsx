import React from "react";

interface PaceRingProps {
  ratio: number;
  size?: number;
  valueLabel: string;
  subLabel?: string;
}

export function PaceRing({
  ratio,
  size = 112,
  valueLabel,
  subLabel,
}: PaceRingProps) {
  const clamped = Math.max(0, Math.min(1, ratio));
  const strokeWidth = 9;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clamped);

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--track-bg)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--amber)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 0.35s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-lg font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
          {valueLabel}
        </span>
        {subLabel ? (
          <span className="text-[11px] font-medium text-[var(--text-muted)]">
            {subLabel}
          </span>
        ) : null}
      </div>
    </div>
  );
}
