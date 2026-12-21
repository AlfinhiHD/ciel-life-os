"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Plus,
  Trash2,
} from "lucide-react";
import { PaceRing } from "../PaceRing";
import {
  AgentBadge,
  formatRp,
  getIntentBadgeClass,
  getWalletRoleLabel,
  RoutineIcon,
  WalletRoleIcon,
} from "./FinanceUi";
import {
  computePeriodReport,
  formatShortDate,
  type FinanceOverview,
} from "@/lib/finance";

interface BerandaTabProps {
  ov: FinanceOverview;
  busyActionId: string | null;
  onNavigate: (
    tab: "beranda" | "tabungan" | "riwayat" | "laporan" | "atur",
    opts?: { walletId?: string; periodKey?: string; subTab?: string; anchorId?: string }
  ) => void;
  onOpenQuickLog: (walletId?: string) => void;
  onToggleIntent: (txId: string) => void;
  onDeleteTx: (txId: string) => void;
}

function getDueDayBadge(dueDay: number | null, nextDueDate?: string): string {
  if (nextDueDate && /^\d{4}-\d{2}-\d{2}$/.test(nextDueDate)) {
    return nextDueDate.slice(8, 10);
  }
  if (dueDay) return String(dueDay).padStart(2, "0");
  return "--";
}

export function BerandaTab({
  ov,
  busyActionId,
  onNavigate,
  onOpenQuickLog,
  onToggleIntent,
  onDeleteTx,
}: BerandaTabProps) {
  const [selectedPeriodKey, setSelectedPeriodKey] = useState("");
  const [analyticsOpen, setAnalyticsOpen] = useState(false);

  const periods = ov.periods || [];
  const activePeriodKey =
    selectedPeriodKey && periods.some((p) => p.key === selectedPeriodKey)
      ? selectedPeriodKey
      : periods[0]?.key || "";

  const refNow = useMemo(() => new Date(ov.referenceIso), [ov.referenceIso]);

  const activeReport = useMemo(
    () => computePeriodReport(ov, ov.transactions, activePeriodKey || null, refNow),
    [ov, activePeriodKey, refNow]
  );

  const recentTx = activeReport.transactions.slice(0, 6);
  const wallets = ov.walletSummary?.wallets || [];
  const debtsSummary = ov.debtsSummary;
  const reminders = ov.reminders;
  const surplus = ov.surplusSummary;
  const varAvgs = (ov.variableAverages || []).filter((v) => v.total > 0);
  const varCycles = Math.max(1, ...varAvgs.map((v) => v.monthsObserved || 1));
  const varMonthlyTotal = varAvgs.reduce((acc, v) => acc + (Number(v.avgMonthly) || 0), 0);

  const isConfigured = ov.monthlyIncome > 0 || wallets.length > 0;
  const todayRemaining = ov.budget?.todayRemaining ?? ov.safeToSpendDaily;
  const safeDailySpend = ov.budget?.safeDailySpend ?? ov.dailyQuota;
  const todaySpent = ov.budget?.todaySpent ?? ov.spentToday;
  const todayNonDailySpent = ov.budget?.todayNonDailySpent ?? 0;
  const todayIncome = ov.budget?.todayIncome ?? 0;
  const creditDebtTotal = ov.budget?.creditDebtTotal ?? 0;
  const isOverbudget = todayRemaining < 0;

  const dailyUsagePct = ov.usedPct;
  const dailyExceeded = isOverbudget || (safeDailySpend > 0 && todaySpent > safeDailySpend);
  const ringStroke = dailyExceeded
    ? "var(--coral)"
    : dailyUsagePct >= 75
      ? "var(--amber)"
      : "var(--sage)";

  const upcomingActiveBills = (reminders?.upcomingBills || [])
    .filter((b) => b.amount > 0)
    .slice(0, 3);
  const openDebtItems = debtsSummary?.items || [];
  const openUtang = debtsSummary?.openUtangTotal ?? 0;
  const openPiutang = debtsSummary?.openPiutangTotal ?? 0;
  const netWorthTotal = ov.walletSummary?.netWorthTotal ?? ov.netAssets;
  const netBarBase = Math.max(1, Math.max(0, netWorthTotal) + openUtang + openPiutang);
  const assetSharePct = Math.round((Math.max(0, netWorthTotal) / netBarBase) * 100);
  const piutangSharePct = Math.round((openPiutang / netBarBase) * 100);
  const utangSharePct = Math.max(0, 100 - assetSharePct - piutangSharePct);

  const hourlySlots = activeReport.hourlyStats?.slots || [];
  const peakSlot = activeReport.hourlyStats?.peakSlot;
  const maxSlotSpent = Math.max(1, ...hourlySlots.map((s) => Number(s.spent) || 0));
  const hasAnalyticsData = hourlySlots.some((s) => s.spent > 0) || varAvgs.length > 0;

  return (
    <div className="space-y-4">
      {!isConfigured && (
        <div className="p-3.5 rounded-2xl bg-[var(--amber-tint)] border border-[var(--amber-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <span className="w-8 h-8 rounded-xl bg-[var(--surface)] text-[var(--amber)] border border-[var(--amber-border)] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-xs font-bold text-[var(--text-primary)]">
                Pundi-pundi Belum Dikonfigurasi
              </h2>
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                Atur gaji bulanan, tanggal gajian, dan pos tabungan agar jatah harian terhitung akurat.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("atur")}
            className="self-start sm:self-auto px-3 py-1.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-semibold shrink-0 cursor-pointer"
          >
            Atur Sekarang
          </button>
        </div>
      )}

      {/* DESKTOP 2-COLUMN WORKSPACE (Main Left + Sticky Companion Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT MAIN COLUMN: Hero Vault + Sumber Dana + Analytics */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4 min-w-0">
          {/* ZONE 1: HERO VAULT */}
          <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] shadow-[var(--shadow-card)] p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                  Boleh Dipakai Hari Ini
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                    isOverbudget
                      ? "bg-[var(--coral-tint)] text-[var(--coral)] border-[var(--coral-border)]"
                      : "bg-[var(--sage-tint)] text-[var(--sage)] border-[var(--sage-border)]"
                  }`}
                >
                  {isOverbudget ? "Overbudget" : "Aman"}
                </span>
                {ov.cycle?.isEarlyPayday && ov.cycle.earlyPaydayDay && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[var(--amber-tint)] text-[var(--amber)] border border-[var(--amber-border)]">
                    Gajian maju tgl {ov.cycle.earlyPaydayDay}
                  </span>
                )}
                {creditDebtTotal > 0 && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-[var(--amber-tint)] text-[var(--amber)] border border-[var(--amber-border)] font-mono tabular-nums">
                    Potong PayLater {formatRp(creditDebtTotal)}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                <span className="text-[var(--text-primary)] font-semibold">{ov.ownerName}</span>
                <span>·</span>
                <Calendar className="w-3.5 h-3.5 text-[var(--amber)]" aria-hidden="true" />
                <span>
                  {ov.cycle?.daysRemaining ?? 0} hari ke gajian (tgl {ov.paydayDate})
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <h1
                  className={`text-3xl sm:text-4xl font-extrabold tracking-tight font-mono tabular-nums ${
                    isOverbudget ? "text-[var(--coral)]" : "text-[var(--sage)]"
                  }`}
                >
                  {formatRp(todayRemaining)}
                </h1>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
                  <span>
                    {safeDailySpend > 0
                      ? `Terpakai ${dailyUsagePct}% dari jatah harian`
                      : "Jatah harian belum diatur"}
                  </span>
                  {todayIncome > 0 && (
                    <span className="text-[var(--sage)] font-mono tabular-nums font-medium">
                      +{formatRp(todayIncome)} masuk hari ini
                    </span>
                  )}
                </div>
              </div>

              <PaceRing
                size={80}
                ratio={Math.max(0, Math.min(1, dailyUsagePct / 100))}
                valueLabel={`${dailyUsagePct}%`}
                subLabel="terpakai"
                strokeColor={ringStroke}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div className="rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2.5">
                <span className="text-[11px] text-[var(--text-muted)] block">Jatah normal</span>
                <strong className="text-sm font-semibold font-mono tabular-nums text-[var(--text-primary)] mt-0.5 block">
                  {formatRp(safeDailySpend)}
                  <span className="text-xs font-normal text-[var(--text-muted)]">/hari</span>
                </strong>
              </div>

              <div className="rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2.5">
                <span className="text-[11px] text-[var(--text-muted)] block">Keluar hari ini</span>
                <strong className="text-sm font-semibold font-mono tabular-nums text-[var(--text-primary)] mt-0.5 block">
                  {formatRp(todaySpent)}
                </strong>
                {todayNonDailySpent > 0 && (
                  <span className="text-[10px] font-mono tabular-nums text-[var(--amber)] block mt-0.5 truncate">
                    +{formatRp(todayNonDailySpent)} non-harian
                  </span>
                )}
              </div>

              <div className="col-span-2 sm:col-span-1 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3 py-2.5">
                <span className="text-[11px] text-[var(--text-muted)] block">Sisa siklus</span>
                <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 mt-0.5">
                  <strong className="text-sm font-semibold font-mono tabular-nums text-[var(--text-primary)]">
                    {formatRp(ov.budget?.remainingBudget ?? ov.remainingCycle)}
                  </strong>
                  {surplus && (
                    <span
                      className={`text-[11px] font-mono tabular-nums font-medium ${
                        (surplus.projectedEndCycleSurplus ?? 0) >= 0
                          ? "text-[var(--sage)]"
                          : "text-[var(--coral)]"
                      }`}
                    >
                      ({(surplus.projectedEndCycleSurplus ?? 0) >= 0 ? "+" : ""}
                      {formatRp(surplus.projectedEndCycleSurplus ?? 0)})
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Inline Agent Note + Primary Action */}
            <div className="rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
                <AgentBadge name={ov.agent.name} />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-bold text-[var(--amber)]">{ov.agent.name}</span>
                    <span className="text-[var(--text-muted)] text-[11px]">·</span>
                    <button
                      type="button"
                      onClick={() => onNavigate("atur", { anchorId: "agen" })}
                      className="text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--amber)] cursor-pointer transition-colors"
                    >
                      Atur Agen
                    </button>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    &ldquo;{ov.agentReply}&rdquo;
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenQuickLog()}
                className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] font-semibold text-xs shrink-0 cursor-pointer hover:opacity-90 active:scale-[0.98] transition-all"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Catat Transaksi</span>
              </button>
            </div>
          </section>

          {/* ZONE 2: SUMBER DANA */}
          {wallets.length > 0 && (
            <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">Sumber Dana</h2>
                  <span className="px-2 py-0.5 rounded-md bg-[var(--sage-tint)] border border-[var(--sage-border)] text-[11px] text-[var(--text-secondary)]">
                    Likuid Bersih{" "}
                    <strong className="font-mono tabular-nums text-[var(--sage)]">
                      {formatRp(ov.walletSummary?.liquidTotal ?? ov.liquidNet)}
                    </strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate("tabungan", { subTab: "dompet" })}
                  className="text-xs font-semibold text-[var(--amber)] hover:underline flex items-center gap-0.5 shrink-0 cursor-pointer"
                >
                  <span>Kelola</span>
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {wallets.map((w) => {
                  const isLocked = Boolean(w.locked || w.role === "emergency");
                  const isCredit = w.role === "credit";
                  const hasCreditDebt = isCredit && w.balance < 0;

                  const tileBorderClass = hasCreditDebt
                    ? "bg-[var(--coral-tint)]/55 border-[var(--coral-border)] hover:border-[var(--coral)]"
                    : isLocked
                      ? "bg-[var(--amber-tint)]/45 border-[var(--amber-border)]/80 hover:border-[var(--amber)]"
                      : "bg-[var(--inset)] border-[var(--border-subtle)] hover:border-[var(--amber-border)]";

                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => onNavigate("riwayat", { walletId: w.id })}
                      className={`text-left rounded-xl border p-3 flex flex-col justify-between gap-2 transition-colors active:scale-[0.99] cursor-pointer ${tileBorderClass}`}
                    >
                      <div className="flex items-center justify-between gap-1.5 w-full">
                        <span
                          title={w.name}
                          className="text-xs font-semibold text-[var(--text-secondary)] truncate"
                        >
                          {w.name}
                        </span>
                        <span className="w-6 h-6 rounded-lg bg-[var(--surface)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
                          <WalletRoleIcon wallet={w} />
                        </span>
                      </div>

                      <div className="w-full">
                        <div
                          className={`text-sm font-bold font-mono tabular-nums whitespace-nowrap ${
                            hasCreditDebt
                              ? "text-[var(--coral)]"
                              : isCredit
                                ? "text-[var(--sage)]"
                                : isLocked
                                  ? "text-[var(--amber)]"
                                  : "text-[var(--text-primary)]"
                          }`}
                        >
                          {isCredit && w.balance === 0 ? "Lunas (Rp 0)" : formatRp(w.balance)}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] mt-0.5 flex items-center justify-between w-full">
                          <span>{getWalletRoleLabel(w)}</span>
                          {w.txCount > 0 && (
                            <span className="font-mono tabular-nums">{w.txCount} tx</span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* COLLAPSIBLE CYCLE ANALYTICS DRAWER */}
          {hasAnalyticsData && (
            <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] overflow-hidden">
              <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  aria-expanded={analyticsOpen}
                  onClick={() => setAnalyticsOpen((prev) => !prev)}
                  className="flex items-center gap-2.5 text-left flex-1 min-w-0 cursor-pointer"
                >
                  <Clock className="w-4 h-4 text-[var(--amber)] shrink-0" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                      <span>Pola Belanja &amp; Rutin Variabel</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-[var(--text-muted)] transition-transform duration-150 ${
                          analyticsOpen ? "rotate-180" : ""
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                      {peakSlot && peakSlot.spent > 0
                        ? `Paling boros: ${peakSlot.label} (${peakSlot.hours})`
                        : `Periode ${activeReport.period.shortLabel}`}
                      {varAvgs.length > 0 && ` · Rutin: ~${formatRp(varMonthlyTotal)}/bln`}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate("laporan", { periodKey: activeReport.period.key })}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--inset)] hover:bg-[var(--elevated)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--amber)] shrink-0 cursor-pointer"
                >
                  <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Laporan</span>
                </button>
              </div>

              {analyticsOpen && (
                <div className="px-4 pb-4 pt-3 border-t border-[var(--border-subtle)] space-y-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--text-secondary)]">
                        Pola Jam Belanja ({activeReport.period.shortLabel})
                      </span>
                      {peakSlot && peakSlot.spent > 0 && (
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[var(--amber-tint)] text-[var(--amber)] border border-[var(--amber-border)]">
                          Puncak: {peakSlot.label} ({peakSlot.hours})
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-5 gap-2">
                      {hourlySlots.map((slot) => {
                        const isPeak = slot.key === peakSlot?.key && slot.spent > 0;
                        const heightPct =
                          slot.spent > 0 ? Math.max(10, Math.round((slot.spent / maxSlotSpent) * 100)) : 0;
                        return (
                          <div
                            key={slot.key}
                            className={`p-2 sm:p-2.5 rounded-xl border flex flex-col justify-between gap-2 ${
                              isPeak
                                ? "bg-[var(--amber-tint)] border-[var(--amber-border)]"
                                : "bg-[var(--inset)] border-[var(--border-subtle)]"
                            }`}
                          >
                            <div className="text-[11px] font-mono tabular-nums text-center text-[var(--text-secondary)] font-semibold">
                              {slot.percent}%
                            </div>

                            <div className="h-16 w-full flex items-end justify-center px-1 sm:px-3">
                              <div className="w-full h-full rounded-lg bg-[var(--track-bg)] flex items-end overflow-hidden">
                                <div
                                  style={{ height: `${heightPct}%` }}
                                  className={`w-full rounded-t-md ${
                                    isPeak ? "bg-[var(--amber)]" : "bg-[var(--tone-2)]"
                                  }`}
                                />
                              </div>
                            </div>

                            <div className="text-center space-y-0.5">
                              <div
                                className={`text-[11px] font-semibold truncate ${
                                  isPeak ? "text-[var(--amber)]" : "text-[var(--text-secondary)]"
                                }`}
                              >
                                {slot.label}
                              </div>
                              <div className="text-[11px] font-mono tabular-nums text-[var(--text-primary)] font-bold truncate">
                                {formatRp(slot.spent)}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {varAvgs.length > 0 && (
                    <div className="space-y-2.5 pt-3 border-t border-[var(--border-subtle)]">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[var(--text-secondary)]">
                          Rata-Rata Rutin Variabel ({varCycles} siklus)
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-[var(--sage)]">
                          Estimasi: {formatRp(varMonthlyTotal)}/bln
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {varAvgs.map((v) => {
                          const sharePct =
                            varMonthlyTotal > 0
                              ? Math.round(((Number(v.avgMonthly) || 0) / varMonthlyTotal) * 100)
                              : 0;
                          return (
                            <div
                              key={v.key}
                              className="p-3 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="inline-flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                                  <span className="w-6 h-6 rounded-lg bg-[var(--surface)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--amber)]">
                                    <RoutineIcon bucketKey={v.key} />
                                  </span>
                                  <span>{v.label}</span>
                                </span>
                                <span className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
                                  {v.count}x · {sharePct}%
                                </span>
                              </div>

                              <div className="text-sm font-bold font-mono tabular-nums text-[var(--text-primary)]">
                                {formatRp(v.avgMonthly)}
                                <span className="text-[11px] text-[var(--text-muted)] font-normal">/bln</span>
                              </div>

                              <div className="h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
                                <div
                                  style={{ width: `${Math.max(4, sharePct)}%` }}
                                  className="h-full rounded-full bg-[var(--amber)]"
                                />
                              </div>

                              <div className="text-[11px] text-[var(--text-muted)]">
                                Rata-rata {formatRp(v.avgPerTx || 0)}/kali
                              </div>

                              {Array.isArray(v.byPeriod) && v.byPeriod.length > 0 && (
                                <div className="pt-1.5 border-t border-[var(--border-subtle)] space-y-1">
                                  {v.byPeriod.map((bp) => (
                                    <div
                                      key={bp.key}
                                      className="flex items-center justify-between text-[11px] text-[var(--text-muted)]"
                                    >
                                      <span>{bp.shortLabel}</span>
                                      <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                                        {formatRp(bp.total)} ({bp.count}x)
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </div>

        {/* RIGHT COMPANION RAIL: Aset Bersih + Tagihan Terdekat + Transaksi Terbaru */}
        <aside className="lg:col-span-5 xl:col-span-4 space-y-4 min-w-0 lg:sticky lg:top-4">
          {/* ASET BERSIH & UTANG */}
          <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Aset Bersih &amp; Utang
                </h2>
                {openDebtItems.length > 0 && (
                  <span
                    className={`text-[11px] font-mono tabular-nums font-semibold ${
                      debtsSummary.netDebtPosition >= 0 ? "text-[var(--sage)]" : "text-[var(--coral)]"
                    }`}
                  >
                    Net {debtsSummary.netDebtPosition >= 0 ? "+" : ""}
                    {formatRp(debtsSummary.netDebtPosition)}
                  </span>
                )}
              </div>

              <div className="text-2xl font-bold font-mono tabular-nums text-[var(--sage)]">
                {formatRp(netWorthTotal)}
              </div>

              <div className="space-y-1.5">
                <div className="h-1.5 w-full rounded-full bg-[var(--track-bg)] overflow-hidden flex">
                  {assetSharePct > 0 && (
                    <div style={{ width: `${assetSharePct}%` }} className="bg-[var(--sage)]" title="Aset Bersih" />
                  )}
                  {piutangSharePct > 0 && (
                    <div style={{ width: `${piutangSharePct}%` }} className="bg-[var(--amber)]" title="Piutang" />
                  )}
                  {utangSharePct > 0 && openUtang > 0 && (
                    <div style={{ width: `${utangSharePct}%` }} className="bg-[var(--coral)]" title="Utang" />
                  )}
                </div>
                <div className="text-xs text-[var(--text-muted)] flex flex-wrap gap-x-2.5 gap-y-1">
                  <span>
                    Utang:{" "}
                    <strong className="font-mono tabular-nums text-[var(--coral)]">
                      {formatRp(openUtang)}
                    </strong>
                  </span>
                  <span>·</span>
                  <span>
                    Piutang:{" "}
                    <strong className="font-mono tabular-nums text-[var(--sage)]">
                      {formatRp(openPiutang)}
                    </strong>
                  </span>
                </div>
              </div>

              {openDebtItems.length > 0 && (
                <div className="pt-2.5 border-t border-[var(--border-subtle)] flex flex-wrap gap-x-2.5 gap-y-1 text-[11px] text-[var(--text-secondary)]">
                  {openDebtItems.slice(0, 3).map((d) => (
                    <span key={d.id} className="inline-flex items-center gap-1">
                      <span className={d.type === "piutang" ? "text-[var(--sage)] font-bold" : "text-[var(--coral)] font-bold"}>
                        {d.type === "piutang" ? "+" : "-"}
                      </span>
                      <span>{d.person}:</span>
                      <strong className="font-mono tabular-nums text-[var(--text-primary)]">
                        {d.amount === null ? "?" : formatRp(d.amount)}
                      </strong>
                    </span>
                  ))}
                  {openDebtItems.length > 3 && (
                    <span className="text-[var(--text-muted)]">+{openDebtItems.length - 3} lainnya</span>
                  )}
                </div>
              )}
            </div>

            <div className="pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] text-[var(--text-muted)]">
              <span>
                Net harian:{" "}
                <strong className="text-[var(--text-primary)] font-mono tabular-nums">
                  {formatRp(surplus?.dailyNetAfterDebts ?? 0)}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => onNavigate("tabungan", { subTab: "tagihan", anchorId: "utang" })}
                className="text-xs font-semibold text-[var(--amber)] hover:underline flex items-center gap-0.5 shrink-0 cursor-pointer"
              >
                <span>Kelola Utang</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </section>

          {/* TAGIHAN TERDEKAT */}
          <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <Bell className="w-4 h-4 text-[var(--amber)]" aria-hidden="true" />
                <span>Tagihan Terdekat</span>
              </h2>
              <span className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
                Wajib: {formatRp(reminders?.monthlyFixedNeeded ?? 0)}/bln
              </span>
            </div>

            <div className="space-y-1.5">
              {upcomingActiveBills.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-2">
                  Belum ada jadwal tagihan tetap bulan ini.
                </p>
              ) : (
                upcomingActiveBills.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between gap-2.5 py-1.5 border-b border-[var(--border-subtle)] last:border-b-0"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 font-mono text-xs font-bold ${
                          b.paidInCurrentCycle
                            ? "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]"
                            : b.urgency === "OVERDUE" || b.urgency === "TODAY"
                              ? "bg-[var(--coral-tint)] border-[var(--coral-border)] text-[var(--coral)]"
                              : "bg-[var(--inset)] border-[var(--border-default)] text-[var(--text-primary)]"
                        }`}
                        title={b.nextDueDate ? `Jatuh tempo ${b.nextDueDate}` : undefined}
                      >
                        {getDueDayBadge(b.dueDay, b.nextDueDate)}
                      </span>
                      <div className="min-w-0">
                        <span className="text-xs text-[var(--text-primary)] font-semibold truncate block">
                          {b.name.split("(")[0].trim()}
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
                          {formatRp(b.dueAmount)}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold shrink-0 border ${
                        b.paidInCurrentCycle
                          ? "bg-[var(--sage-tint)] text-[var(--sage)] border-[var(--sage-border)]"
                          : b.urgency === "OVERDUE" || b.urgency === "TODAY"
                            ? "bg-[var(--coral-tint)] text-[var(--coral)] border-[var(--coral-border)]"
                            : b.urgency === "SOON"
                              ? "bg-[var(--amber-tint)] text-[var(--amber)] border-[var(--amber-border)]"
                              : "bg-[var(--inset)] text-[var(--text-secondary)] border-[var(--border-subtle)]"
                      }`}
                    >
                      {b.paidInCurrentCycle ? (
                        <>
                          <Check className="w-3 h-3" aria-hidden="true" />
                          <span>Lunas</span>
                        </>
                      ) : (
                        b.dueLabel
                      )}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-end">
              <button
                type="button"
                onClick={() => onNavigate("tabungan", { subTab: "tagihan", anchorId: "tagihan" })}
                className="text-xs font-semibold text-[var(--amber)] hover:underline flex items-center gap-0.5 cursor-pointer"
              >
                <span>Kelola Tagihan</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </section>

          {/* TRANSAKSI TERBARU */}
          <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">Transaksi Terbaru</h2>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  {activeReport.period.rangeLabel} · {activeReport.summary.txCount} tx
                </p>
              </div>

              <div className="flex items-center gap-2">
                {periods.length > 0 && (
                  <select
                    aria-label="Pilih periode siklus"
                    value={activeReport.period.key}
                    onChange={(e) => setSelectedPeriodKey(e.target.value)}
                    className="bg-[var(--inset)] text-[var(--text-primary)] border border-[var(--border-default)] rounded-lg px-2 py-1 text-[11px] focus:outline-none focus:border-[var(--amber)]"
                  >
                    {periods.map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.shortLabel}
                        {p.isCurrent ? " (Aktif)" : ""}
                      </option>
                    ))}
                  </select>
                )}

                <button
                  type="button"
                  onClick={() => onNavigate("riwayat", { periodKey: activeReport.period.key })}
                  className="text-xs text-[var(--amber)] hover:underline font-semibold flex items-center gap-0.5 shrink-0 cursor-pointer"
                >
                  <span>Semua</span>
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {recentTx.length === 0 ? (
              <div className="py-6 text-center text-xs text-[var(--text-muted)] space-y-2">
                <p>Belum ada transaksi pada {activeReport.period.label}.</p>
                {activeReport.period.isCurrent && periods.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setSelectedPeriodKey(periods[1].key)}
                    className="px-3 py-1.5 rounded-lg bg-[var(--amber-tint)] text-[var(--amber)] border border-[var(--amber-border)] font-semibold cursor-pointer"
                  >
                    Cek periode {periods[1].shortLabel} ({periods[1].rangeLabel})
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)]">
                {recentTx.map((tx) => {
                  const isIncome = tx.type === "income";
                  const busy = busyActionId === tx.id;
                  return (
                    <div
                      key={tx.id}
                      className="py-2 -mx-2 px-2 rounded-xl flex items-center justify-between gap-2 text-xs group hover:bg-[var(--inset)] transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={() => !isIncome && onToggleIntent(tx.id)}
                          disabled={isIncome || busy}
                          title={
                            isIncome
                              ? "Pemasukan"
                              : "Klik untuk ubah status (NEED / WANT / GIFT / ASSET)"
                          }
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold shrink-0 transition border disabled:opacity-70 ${
                            isIncome ? "cursor-default" : "cursor-pointer"
                          } ${getIntentBadgeClass(tx.intent, isIncome)}`}
                        >
                          <span>{isIncome ? "MASUK" : tx.intent}</span>
                        </button>

                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                            {tx.item}
                          </div>
                          <div className="text-[10px] text-[var(--text-muted)] flex items-center gap-1 mt-0.5 truncate">
                            <span className="truncate">{tx.category}</span>
                            <span>·</span>
                            <span className="shrink-0">
                              {formatShortDate(tx.createdAt, tx.timeKnown !== false, refNow)}
                            </span>
                            {(tx.walletName || tx.paymentMethod) && (
                              <>
                                <span>·</span>
                                <span className="text-[var(--text-secondary)] font-medium truncate">
                                  {tx.walletName || tx.paymentMethod}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <span
                          className={`text-xs font-semibold font-mono tabular-nums ${
                            isIncome ? "text-[var(--sage)]" : "text-[var(--text-primary)]"
                          }`}
                        >
                          {isIncome ? `+${formatRp(tx.amount)}` : formatRp(tx.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteTx(tx.id)}
                          disabled={busy}
                          aria-label="Hapus transaksi"
                          title="Hapus transaksi"
                          className="p-1 rounded-lg opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 text-[var(--text-muted)] hover:text-[var(--coral)] hover:bg-[var(--coral-tint)] disabled:opacity-50 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
