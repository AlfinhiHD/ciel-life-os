import React from "react";
import Link from "next/link";

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
  compact?: boolean;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
  compact = false,
}: EmptyStateProps) {
  return (
    <div
      className={`rounded-2xl border border-dashed border-[var(--border-default)] bg-[var(--inset)]/70 flex flex-col items-center justify-center text-center ${
        compact ? "px-4 py-5 gap-2" : "px-5 py-7 gap-2.5"
      }`}
    >
      <div className="w-8 h-8 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)] flex items-center justify-center text-xs font-mono">
        --
      </div>
      <div className="space-y-1 max-w-xs">
        <div className="text-xs font-semibold text-[var(--text-primary)]">{title}</div>
        <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
          {description}
        </p>
      </div>
      {actionLabel && actionHref ? (
        <Link
          href={actionHref}
          className="mt-1 px-3.5 py-1.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-[11px] font-bold"
        >
          {actionLabel}
        </Link>
      ) : null}
      {actionLabel && onAction ? (
        <button
          type="button"
          onClick={onAction}
          className="mt-1 px-3.5 py-1.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-[11px] font-bold cursor-pointer"
        >
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}
