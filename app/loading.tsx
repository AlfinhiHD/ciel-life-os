import { Loader2 } from "lucide-react";

export default function GlobalLoading() {
  return (
    <div className="min-h-screen bg-[var(--canvas)] text-[var(--text-primary)] p-4 md:p-6 md:pl-[4.75rem]">
      <div className="fixed top-0 left-0 right-0 h-0.5 bg-[var(--amber-tint)] overflow-hidden z-50">
        <div className="h-full w-1/3 bg-[var(--amber)] animate-pulse rounded-r-full" />
      </div>

      <div className="w-full space-y-4">
        <div className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)]">
          <img
            src="/assets/ciel-avatar.png"
            alt="Ciel"
            className="w-8 h-8 rounded-full object-cover border border-[var(--amber)] shrink-0"
          />
          <Loader2 className="w-4 h-4 animate-spin text-[var(--amber)] shrink-0" />
          <span className="text-xs font-semibold text-[var(--text-secondary)]">
            Memuat halaman Ciel Life OS...
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          <div className="h-32 rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] animate-pulse" />
          <div className="h-32 rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] animate-pulse" />
          <div className="h-32 rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] animate-pulse" />
        </div>
        <div className="h-64 rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-subtle)] animate-pulse" />
      </div>
    </div>
  );
}
