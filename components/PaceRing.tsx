import React from "react";

interface PaceRingProps {
  ratio: number;
  size?: number;
  valueLabel: string;
  subLabel?: string;
  variant?: "smooth" | "segmented";
  strokeColor?: string;
}

export function PaceRing({
  ratio,
  size = 112,
  valueLabel,
  subLabel,
  variant = "smooth",
  strokeColor,
}: PaceRingProps) {
  const clamped = Math.max(0, Math.min(1, ratio));
  const r2 = (n: number) => Number(n.toFixed(2));

  if (variant === "segmented") {
    const totalTicks = 34;
    const activeTicks = Math.round(clamped * totalTicks);
    const center = size / 2;
    const outerR = size / 2 - 8;
    const innerDotR = size / 2 - 22;

    return (
      <div
        className="relative inline-flex items-center justify-center shrink-0"
        style={{ width: size, height: size }}
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
          {Array.from({ length: totalTicks }, (_, i) => {
            const angle = ((i / totalTicks) * 360 - 90) * (Math.PI / 180);
            const x1 = r2(center + Math.cos(angle) * (outerR - 9));
            const y1 = r2(center + Math.sin(angle) * (outerR - 9));
            const x2 = r2(center + Math.cos(angle) * outerR);
            const y2 = r2(center + Math.sin(angle) * outerR);
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={i < activeTicks ? "var(--amber)" : "var(--track-bg)"}
                strokeWidth={size >= 140 ? 5.2 : 4.2}
                strokeLinecap="round"
              />
            );
          })}
          {Array.from({ length: 12 }, (_, i) => {
            const angle = ((i / 12) * 360 - 90) * (Math.PI / 180);
            const cx = r2(center + Math.cos(angle) * innerDotR);
            const cy = r2(center + Math.sin(angle) * innerDotR);
            return (
              <circle
                key={i}
                cx={cx}
                cy={cy}
                r={1.6}
                fill="var(--text-muted)"
                opacity={0.45}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
          <span
            className={`font-bold tracking-tight tabular-nums text-[var(--text-primary)] ${
              size <= 120 ? "text-base" : "text-lg"
            }`}
          >
            {valueLabel}
          </span>
          {subLabel ? (
            <span className="text-[10px] font-medium text-[var(--text-muted)]">
              {subLabel}
            </span>
          ) : null}
        </div>
      </div>
    );
  }

  const strokeWidth = size <= 85 ? 7.5 : 9;
  const radius = r2((size - strokeWidth) / 2);
  const circumference = r2(2 * Math.PI * radius);
  const offset = r2(circumference * (1 - clamped));

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={r2(size / 2)}
          cy={r2(size / 2)}
          r={radius}
          fill="none"
          stroke="var(--track-bg)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={r2(size / 2)}
          cy={r2(size / 2)}
          r={radius}
          fill="none"
          stroke={strokeColor || "var(--amber)"}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 0.35s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span
          className={`font-bold tracking-tight tabular-nums text-[var(--text-primary)] ${
            size <= 85 ? "text-sm" : size <= 120 ? "text-base" : "text-lg"
          }`}
        >
          {valueLabel}
        </span>
        {subLabel ? (
          <span className="text-[10px] font-medium text-[var(--text-muted)]">
            {subLabel}
          </span>
        ) : null}
      </div>
    </div>
  );
}

interface MiniRingProps {
  ratio: number;
  size?: number;
  tone?: "tone-1" | "tone-2" | "tone-3";
}

export function MiniRing({ ratio, size = 48, tone = "tone-1" }: MiniRingProps) {
  const clamped = Math.max(0, Math.min(1, ratio));
  const r2 = (n: number) => Number(n.toFixed(2));
  const stroke = size <= 40 ? 4.5 : 5;
  const r = r2((size - stroke) / 2);
  const c = r2(2 * Math.PI * r);
  const offset = r2(c * (1 - clamped));
  return (
    <svg width={size} height={size} className="-rotate-90 shrink-0" aria-hidden="true">
      <circle cx={r2(size / 2)} cy={r2(size / 2)} r={r} fill="none" stroke="var(--track-bg)" strokeWidth={stroke} />
      <circle
        cx={r2(size / 2)}
        cy={r2(size / 2)}
        r={r}
        fill="none"
        stroke={`var(--${tone})`}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
      />
    </svg>
  );
}

interface IntentDonutProps {
  segments: Array<{ label: string; value: number; tone: string }>;
  centerLabel: string;
  centerSub?: string;
  size?: number;
}

export function IntentDonut({
  segments,
  centerLabel,
  centerSub = "Total Keluar",
  size = 156,
}: IntentDonutProps) {
  const total = segments.reduce((a, s) => a + Math.max(0, s.value), 0) || 1;
  const r2 = (n: number) => Number(n.toFixed(2));
  const stroke = size <= 135 ? 14 : 16;
  const r = r2((size - stroke) / 2);
  const c = r2(2 * Math.PI * r);
  let accRatio = 0;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={r2(size / 2)} cy={r2(size / 2)} r={r} fill="none" stroke="var(--track-bg)" strokeWidth={stroke} />
        {segments.map((seg) => {
          const share = Math.max(0, seg.value) / total;
          const dash = r2(share * c);
          const offset = r2(-accRatio * c);
          accRatio += share;
          if (dash <= 0.5) return null;
          return (
            <circle
              key={seg.label}
              cx={r2(size / 2)}
              cy={r2(size / 2)}
              r={r}
              fill="none"
              stroke={seg.tone}
              strokeWidth={stroke}
              strokeDasharray={`${r2(Math.max(1, dash - 2))} ${c}`}
              strokeDashoffset={offset}
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
        <span className="text-sm font-bold tabular-nums">{centerLabel}</span>
        <span className="text-[10px] text-[var(--text-muted)]">{centerSub}</span>
      </div>
    </div>
  );
}
