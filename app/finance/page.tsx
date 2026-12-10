import { cookies } from "next/headers";
import { DEMO_USER_ID, SESSION_COOKIE, verifySessionCookieValue } from "@/lib/auth";
import { getDashboardSnapshot } from "@/lib/store";
import { CielShell } from "@/components/CielShell";
import { PaceRing } from "@/components/PaceRing";

export const dynamic = "force-dynamic";

const SHOPPING_TIME_SLOTS = [
  { label: "Dini Hari", pct: 6 },
  { label: "Pagi", pct: 14 },
  { label: "Siang", pct: 22 },
  { label: "Sore", pct: 12 },
  { label: "Malam", pct: 46 },
];

export default async function FinancePage() {
  const cookieStore = await cookies();
  const uid = verifySessionCookieValue(cookieStore.get(SESSION_COOKIE)?.value);
  const snap = await getDashboardSnapshot(uid || DEMO_USER_ID, !uid);

  return (
    <CielShell isDemo={snap.isDemo} initialTheme={snap.user.timeTheme}>
      <header className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-bold">Diablo Finance · Parity Preview</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Fase 1-2 membaca DB Diablo (public.*) read-only &amp; mem-forward #finance Telegram ke Diablo. Migrasi 5 route penuh dilakukan di Fase 3.
          </p>
        </div>
        <span className="px-3 py-1 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-xs font-mono">
          {snap.finance.paydayLabel}
        </span>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-6 rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs text-[var(--text-muted)]">Boleh Dipakai Hari Ini</div>
              <div className="text-3xl font-bold tabular-nums mt-1">
                Rp {snap.finance.safeToSpendDaily.toLocaleString("id-ID")}
              </div>
            </div>
            <PaceRing
              ratio={snap.finance.usedPct / 100}
              size={96}
              valueLabel={`${snap.finance.usedPct}%`}
              subLabel="terpakai"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs font-mono">
            <div className="rounded-2xl bg-[var(--inset)] p-3 border border-[var(--border-subtle)]">
              <div className="text-[var(--text-muted)]">Keluar Hari Ini</div>
              <div className="font-bold text-sm mt-1">
                Rp {snap.finance.spentToday.toLocaleString("id-ID")}
              </div>
            </div>
            <div className="rounded-2xl bg-[var(--inset)] p-3 border border-[var(--border-subtle)]">
              <div className="text-[var(--text-muted)]">Jatah Normal</div>
              <div className="font-bold text-sm mt-1">
                Rp {snap.finance.dailyQuota.toLocaleString("id-ID")}/hr
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--border-subtle)]">
            <div className="text-xs font-semibold mb-2">Pengingat Utang &amp; Piutang</div>
            <div className="flex flex-wrap gap-2">
              {snap.finance.debtsSummary.map((d) => (
                <span
                  key={d.label}
                  className="px-3 py-1.5 rounded-xl bg-[var(--inset)] border border-[var(--border-default)] text-xs font-mono"
                >
                  {d.label}: {d.amount >= 0 ? "+" : "-"}Rp{" "}
                  {Math.abs(d.amount).toLocaleString("id-ID")}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Strict 5-slot jam belanja ordering matching diablo/lib/period-report.js */}
        <section className="lg:col-span-6 rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-6 space-y-4">
          <h2 className="text-base font-bold">Pola Jam Belanja (5 Slot)</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Urutan baku: Dini Hari -&gt; Pagi -&gt; Siang -&gt; Sore -&gt; Malam.
          </p>
          <div className="grid grid-cols-5 gap-3 items-end h-44 pt-4">
            {SHOPPING_TIME_SLOTS.map((slot) => (
              <div key={slot.label} className="flex flex-col items-center gap-2 h-full justify-end">
                <span className="text-[11px] font-mono text-[var(--text-muted)]">
                  {slot.pct}%
                </span>
                <div
                  className="w-full max-w-[44px] rounded-t-xl bg-[var(--amber)]"
                  style={{ height: `${Math.max(12, slot.pct * 2)}px` }}
                />
                <span className="text-[11px] text-center font-medium">
                  {slot.label}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </CielShell>
  );
}
