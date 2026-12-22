"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Cigarette,
  Clock,
  Coffee,
  Download,
  Loader2,
  PieChart,
  Plus,
  Printer,
  ReceiptText,
  Search,
  ShieldCheck,
  Sparkles,
  Table2,
  Trash2,
  Wallet,
} from "lucide-react";
import { MimikyuDatePicker } from "../MimikyuDatePicker";
import { MimikyuTimePicker } from "../MimikyuTimePicker";
import { IntentDonut } from "../PaceRing";
import { ScrollTabs } from "../ScrollTabs";
import { FinanceModal, formatRp, getIntentBadgeClass, RoutineIcon } from "./FinanceUi";
import {
  buildPeriodCsv,
  computeMidMonthAudit,
  computePeriodReport,
  formatShortDate,
  getCycleBounds,
  groupTransactionsByDate,
  isNonDailyQuotaExcluded,
  simulateWantSavings,
  toWibParts,
  type DiabloTransaction,
  type FinanceOverview,
} from "@/lib/finance";

interface RiwayatTabProps {
  ov: FinanceOverview;
  filterWallet: string;
  filterPeriod: string;
  onFilterWalletChange: (w: string) => void;
  onFilterPeriodChange: (p: string) => void;
  busyTxId: string | null;
  onNavigate: (
    tab: "beranda" | "tabungan" | "riwayat" | "laporan" | "atur",
    opts?: { periodKey?: string; walletId?: string }
  ) => void;
  onOpenQuickLog: (walletId?: string) => void;
  onToggleIntent: (txId: string) => void;
  onChangeWallet: (txId: string, walletId: string) => void;
  onDeleteTx: (txId: string) => void;
  onMoveDate?: (txId: string, date: string, time: string) => Promise<boolean> | void;
}

export function RiwayatTab({
  ov,
  filterWallet,
  filterPeriod,
  onFilterWalletChange,
  onFilterPeriodChange,
  busyTxId,
  onNavigate,
  onOpenQuickLog,
  onToggleIntent,
  onChangeWallet,
  onDeleteTx,
  onMoveDate,
}: RiwayatTabProps) {
  const [filterIntent, setFilterIntent] = useState("ALL");
  const [filterCategory, setFilterCategory] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [moveTargetTx, setMoveTargetTx] = useState<DiabloTransaction | null>(null);
  const [moveDate, setMoveDate] = useState("");
  const [moveTime, setMoveTime] = useState("12:00");
  const [movingDate, setMovingDate] = useState(false);
  const refNow = useMemo(() => new Date(ov.referenceIso), [ov.referenceIso]);
  const isMovingDate = Boolean(
    moveTargetTx && (movingDate || busyTxId === `move_${moveTargetTx.id}`)
  );

  function openMoveModal(tx: DiabloTransaction) {
    const p = toWibParts(tx.createdAt || refNow);
    setMoveDate(
      `${p.year}-${String(p.month + 1).padStart(2, "0")}-${String(p.date).padStart(2, "0")}`
    );
    setMoveTime(`${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`);
    setMoveTargetTx(tx);
  }

  function applyQuickOffsetDays(daysAgo: number) {
    const d = new Date(refNow.getTime() - daysAgo * 86_400_000);
    const p = toWibParts(d);
    setMoveDate(
      `${p.year}-${String(p.month + 1).padStart(2, "0")}-${String(p.date).padStart(2, "0")}`
    );
  }

  async function handleMoveSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!moveTargetTx || !moveDate || isMovingDate) return;
    setMovingDate(true);
    try {
      const ok = await onMoveDate?.(moveTargetTx.id, moveDate, moveTime || "12:00");
      if (ok !== false) {
        setMoveTargetTx(null);
      }
    } finally {
      setMovingDate(false);
    }
  }

  const periods = ov.periods || [];
  const activePeriodKey =
    filterPeriod === "ALL"
      ? "ALL"
      : filterPeriod && periods.some((p) => p.key === filterPeriod)
        ? filterPeriod
        : periods[0]?.key || "ALL";
  const activePeriodObj =
    activePeriodKey !== "ALL" ? periods.find((p) => p.key === activePeriodKey) || null : null;

  const periodTransactions = useMemo(() => {
    if (activePeriodKey === "ALL") return ov.transactions;
    const bounds = activePeriodObj
      ? { start: new Date(activePeriodObj.startIso), end: new Date(activePeriodObj.endIso) }
      : getCycleBounds(activePeriodKey, ov.paydayDate);
    return ov.transactions.filter((t) => {
      const d = new Date(t.createdAt);
      return !Number.isNaN(d.getTime()) && d >= bounds.start && d < bounds.end;
    });
  }, [ov.transactions, activePeriodKey, activePeriodObj, ov.paydayDate]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    for (const t of periodTransactions) {
      if (t.category) set.add(t.category);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "id"));
  }, [periodTransactions]);

  const activeCategory =
    filterCategory !== "ALL" && availableCategories.includes(filterCategory) ? filterCategory : "ALL";

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return periodTransactions.filter((t) => {
      const matchesWallet = filterWallet === "ALL" || t.walletId === filterWallet;
      const isIncome = t.type === "income";
      const matchesIntent =
        filterIntent === "ALL" ||
        (filterIntent === "INCOME" ? isIncome : !isIncome && t.intent === filterIntent);
      const matchesCategory = activeCategory === "ALL" || (t.category || "") === activeCategory;
      const matchesSearch =
        !q ||
        t.item.toLowerCase().includes(q) ||
        (t.category || "").toLowerCase().includes(q) ||
        (t.walletName || "").toLowerCase().includes(q) ||
        (t.paymentMethod || "").toLowerCase().includes(q) ||
        (t.notes || "").toLowerCase().includes(q);
      return matchesWallet && matchesIntent && matchesCategory && matchesSearch;
    });
  }, [periodTransactions, filterWallet, filterIntent, activeCategory, searchQuery]);

  const grouped = useMemo(() => groupTransactionsByDate(filtered, refNow), [filtered, refNow]);
  const totalOut = filtered
    .filter((t) => (t.type || "expense") !== "income")
    .reduce((acc, t) => acc + (Number(t.amount) || 0), 0);
  const totalIn = filtered
    .filter((t) => t.type === "income")
    .reduce((acc, t) => acc + (Number(t.amount) || 0), 0);
  const selectedWalletObj = ov.wallets.find((w) => w.id === filterWallet);
  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    filterIntent !== "ALL" ||
    filterWallet !== "ALL" ||
    activeCategory !== "ALL" ||
    (filterPeriod !== "" && filterPeriod !== (periods[0]?.key || ""));

  function resetAllFilters() {
    setSearchQuery("");
    setFilterIntent("ALL");
    onFilterWalletChange("ALL");
    setFilterCategory("ALL");
    onFilterPeriodChange("");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-primary)]">Riwayat Transaksi</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            {selectedWalletObj
              ? `Dana ${selectedWalletObj.name} · Saldo saat ini ${formatRp(selectedWalletObj.balance)}`
              : activePeriodObj
                ? `${activePeriodObj.label} (${activePeriodObj.rangeLabel})`
                : "Semua periode siklus · Terpisah per sumber dana"}
          </p>
        </div>

        <div className="flex items-center gap-3.5">
          {totalIn > 0 && (
            <div className="text-right">
              <span className="text-[11px] text-[var(--text-muted)] block">Masuk</span>
              <span className="text-sm font-bold font-mono tabular-nums text-[var(--sage)]">
                +{formatRp(totalIn)}
              </span>
            </div>
          )}
          <div className="text-right">
            <span className="text-[11px] text-[var(--text-muted)] block">Keluar</span>
            <span className="text-base font-bold font-mono tabular-nums text-[var(--text-primary)]">
              {formatRp(totalOut)}
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              onNavigate("laporan", { periodKey: activePeriodKey !== "ALL" ? activePeriodKey : undefined })
            }
            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-[var(--surface)] hover:bg-[var(--elevated)] text-[var(--amber)] border border-[var(--border-default)] flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Laporan</span>
          </button>
        </div>
      </div>

      {/* DESKTOP 2-COLUMN SPLIT: Sticky Filter Rail + Scannable Feed */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-4 xl:sticky xl:top-4 space-y-3">
          {/* UNIFIED COMPACT FILTER CARD */}
          <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-3.5 space-y-2.5">
            <div className="flex flex-col sm:flex-row xl:flex-col items-stretch sm:items-center xl:items-stretch gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="text"
                  aria-label="Cari transaksi"
                  placeholder="Cari transaksi (kopi, makan, tagihan)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--amber)]"
                />
              </div>

              <div className="grid grid-cols-2 sm:flex xl:grid xl:grid-cols-2 items-center gap-2 shrink-0">
                {availableCategories.length > 0 && (
                  <select
                    aria-label="Pilih kategori"
                    value={activeCategory}
                    onChange={(e) => setFilterCategory(e.target.value)}
                    className="w-full sm:w-auto xl:w-full px-2.5 py-1.5 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--amber)]"
                  >
                    <option value="ALL">Semua Kategori</option>
                    {availableCategories.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                )}

                <select
                  aria-label="Pilih periode siklus"
                  value={activePeriodKey}
                  onChange={(e) => onFilterPeriodChange(e.target.value)}
                  className="w-full sm:w-auto xl:w-full px-2.5 py-1.5 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--amber)]"
                >
                  {periods.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.shortLabel} ({p.txCount})
                    </option>
                  ))}
                  <option value="ALL">Semua Periode ({ov.transactions.length})</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {["ALL", "INCOME", "NEED", "WANT", "GIFT", "ASSET"].map((intent) => {
                  const active = filterIntent === intent;
                  const label = intent === "ALL" ? "Semua" : intent === "INCOME" ? "Masuk" : intent;
                  return (
                    <button
                      key={intent}
                      type="button"
                      onClick={() => setFilterIntent(intent)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        active
                          ? "bg-[var(--amber)] text-[var(--amber-ink)]"
                          : "bg-[var(--inset)] text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-xs font-semibold text-[var(--amber)] hover:underline px-2 py-1 cursor-pointer"
                >
                  Reset filter
                </button>
              )}
            </div>

            {ov.wallets.length > 0 && (
              <>
                <ScrollTabs
                  fadeColor="var(--surface)"
                  wrapperClassName="xl:hidden pt-2 border-t border-[var(--border-subtle)]"
                  className="gap-1.5"
                >
                  <button
                    type="button"
                    onClick={() => onFilterWalletChange("ALL")}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border flex items-center gap-1.5 cursor-pointer ${
                      filterWallet === "ALL"
                        ? "bg-[var(--active)] text-[var(--text-primary)] border-[var(--border-default)]"
                        : "bg-[var(--inset)] text-[var(--text-muted)] border-[var(--border-subtle)]"
                    }`}
                  >
                    <span>Semua Dana</span>
                    <span className="text-[11px] font-mono tabular-nums">{periodTransactions.length}</span>
                  </button>
                  {ov.wallets.map((w) => {
                    const count = periodTransactions.filter((t) => t.walletId === w.id).length;
                    const active = filterWallet === w.id;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => onFilterWalletChange(w.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border flex items-center gap-1.5 cursor-pointer ${
                          active
                            ? "bg-[var(--active)] text-[var(--text-primary)] border-[var(--border-default)]"
                            : "bg-[var(--inset)] text-[var(--text-muted)] border-[var(--border-subtle)]"
                        }`}
                      >
                        <span>{w.name}</span>
                        <span className="text-[11px] font-mono tabular-nums">{count}</span>
                      </button>
                    );
                  })}
                </ScrollTabs>

                <div className="hidden xl:flex flex-wrap gap-1.5 pt-2 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => onFilterWalletChange("ALL")}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border flex items-center gap-1.5 cursor-pointer transition-colors ${
                      filterWallet === "ALL"
                        ? "bg-[var(--active)] text-[var(--text-primary)] border-[var(--amber-border)] font-semibold"
                        : "bg-[var(--inset)] text-[var(--text-muted)] hover:text-[var(--text-primary)] border-[var(--border-subtle)]"
                    }`}
                  >
                    <span>Semua Dana</span>
                    <span className="text-[11px] font-mono tabular-nums">{periodTransactions.length}</span>
                  </button>
                  {ov.wallets.map((w) => {
                    const count = periodTransactions.filter((t) => t.walletId === w.id).length;
                    const active = filterWallet === w.id;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => onFilterWalletChange(w.id)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium border flex items-center gap-1.5 cursor-pointer transition-colors ${
                          active
                            ? "bg-[var(--active)] text-[var(--text-primary)] border-[var(--amber-border)] font-semibold"
                            : "bg-[var(--inset)] text-[var(--text-muted)] hover:text-[var(--text-primary)] border-[var(--border-subtle)]"
                        }`}
                      >
                        <span>{w.name}</span>
                        <span className="text-[11px] font-mono tabular-nums">{count}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </section>

          {selectedWalletObj && (
            <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--amber)] shrink-0">
                  <Wallet className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    {selectedWalletObj.name}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {filtered.length} tx · Keluar {formatRp(totalOut)}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <span className="text-[11px] text-[var(--text-muted)] block">Saldo Saat Ini</span>
                <span
                  className={`text-sm font-bold font-mono tabular-nums ${
                    selectedWalletObj.balance < 0 ? "text-[var(--coral)]" : "text-[var(--sage)]"
                  }`}
                >
                  {formatRp(selectedWalletObj.balance)}
                </span>
              </div>
            </section>
          )}
        </div>

        {/* GROUPED LIST */}
        <section className="xl:col-span-8 space-y-4 min-w-0">
        {filtered.length === 0 ? (
          <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-6 text-center flex flex-col items-center space-y-2.5">
            <ReceiptText className="w-7 h-7 text-[var(--amber)]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {hasActiveFilters ? "Tidak Ada Transaksi Sesuai Filter" : "Belum Ada Catatan Transaksi"}
            </h2>
            <p className="text-xs text-[var(--text-muted)] max-w-sm">
              {hasActiveFilters
                ? "Ubah kata kunci, periode, atau pilih sumber dana lain."
                : "Catat pengeluaran atau pemasukan dari tombol di bawah."}
            </p>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-4 py-1.5 rounded-xl bg-[var(--inset)] border border-[var(--border-default)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
              >
                Reset Filter
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenQuickLog(filterWallet !== "ALL" ? filterWallet : undefined)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Catat Transaksi</span>
              </button>
            )}
          </div>
        ) : (
          grouped.map(([dateLabel, items]) => {
            const dayOut = items
              .filter((i) => (i.type || "expense") !== "income")
              .reduce((acc, i) => acc + (Number(i.amount) || 0), 0);
            const dayIn = items
              .filter((i) => i.type === "income")
              .reduce((acc, i) => acc + (Number(i.amount) || 0), 0);
            return (
              <div key={dateLabel} className="space-y-2">
                <div className="flex items-center justify-between px-1 text-xs text-[var(--text-muted)]">
                  <span className="px-2.5 py-0.5 rounded-md bg-[var(--surface)] border border-[var(--border-subtle)] font-semibold text-[var(--text-primary)]">
                    {dateLabel}
                  </span>
                  <div className="flex items-center gap-3 font-mono tabular-nums">
                    {dayIn > 0 && <span className="text-[var(--sage)]">+{formatRp(dayIn)}</span>}
                    {dayOut > 0 && <span className="text-[var(--text-secondary)]">{formatRp(dayOut)}</span>}
                  </div>
                </div>

                <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)] overflow-hidden">
                  {items.map((tx) => {
                    const isIncome = tx.type === "income";
                    const isMovingRow = busyTxId === `move_${tx.id}`;
                    const busy = busyTxId === tx.id || isMovingRow;
                    return (
                      <div
                        key={tx.id}
                        className={`p-3 sm:px-4 flex items-center justify-between gap-3 text-xs hover:bg-[var(--inset)] transition-colors ${
                          busy ? "opacity-65" : ""
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => !isIncome && onToggleIntent(tx.id)}
                            disabled={isIncome || busy}
                            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold shrink-0 border disabled:opacity-70 ${
                              isIncome ? "cursor-default" : "cursor-pointer"
                            } ${getIntentBadgeClass(tx.intent, isIncome)}`}
                          >
                            {isIncome ? "MASUK" : tx.intent}
                          </button>

                          <div className="min-w-0">
                            <div className="text-[13px] font-medium text-[var(--text-primary)] truncate">
                              {tx.item}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] flex flex-wrap items-center gap-1.5 mt-0.5">
                              {tx.createdAt && tx.timeKnown !== false && (
                                <>
                                  <span className="text-[var(--text-secondary)] font-mono tabular-nums">
                                    {new Date(tx.createdAt).toLocaleTimeString("id-ID", {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                      timeZone: "Asia/Jakarta",
                                    })}
                                  </span>
                                  <span>·</span>
                                </>
                              )}
                              <span>{tx.category}</span>
                              {!isIncome && isNonDailyQuotaExcluded(tx) && (
                                <span
                                  title="Dikecualikan dari belanja harian hari ini (tetap mengurangi saldo & jatah harian)"
                                  className="px-1.5 py-0.5 rounded bg-[var(--amber-tint)] text-[var(--amber)] border border-[var(--amber-border)] text-[10px] font-semibold"
                                >
                                  Non-Harian
                                </span>
                              )}
                              {ov.wallets.length > 0 && (
                                <>
                                  <span>·</span>
                                  <select
                                    aria-label={`Pindah sumber dana untuk ${tx.item}`}
                                    value={tx.walletId || ""}
                                    disabled={busy}
                                    onChange={(e) => onChangeWallet(tx.id, e.target.value)}
                                    className="bg-[var(--inset)] text-[var(--text-primary)] border border-[var(--border-default)] rounded-md px-1.5 py-0.5 text-[11px] focus:outline-none focus:border-[var(--amber)]"
                                  >
                                    {!tx.walletId && <option value="">Pilih Dana</option>}
                                    {ov.wallets.map((w) => (
                                      <option key={w.id} value={w.id}>{w.name}</option>
                                    ))}
                                  </select>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`font-semibold font-mono tabular-nums text-sm mr-1 ${
                              isIncome ? "text-[var(--sage)]" : "text-[var(--text-primary)]"
                            }`}
                          >
                            {isIncome ? `+${formatRp(tx.amount)}` : formatRp(tx.amount)}
                          </span>
                          {onMoveDate && (
                            <button
                              type="button"
                              onClick={() => openMoveModal(tx)}
                              disabled={busy}
                              title="Pindah tanggal & jam"
                              aria-label="Pindah tanggal & jam"
                              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--amber)] hover:bg-[var(--amber-tint)] disabled:opacity-50 cursor-pointer"
                            >
                              {isMovingRow ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--amber)]" aria-hidden="true" />
                              ) : (
                                <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onDeleteTx(tx.id)}
                            disabled={busy}
                            aria-label="Hapus transaksi"
                            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--coral)] hover:bg-[var(--coral-tint)] disabled:opacity-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
        </section>
      </div>

      <FinanceModal
        isOpen={Boolean(moveTargetTx)}
        onClose={() => {
          if (!isMovingDate) setMoveTargetTx(null);
        }}
        title="Pindah Tanggal & Jam"
        subtitle={
          moveTargetTx
            ? `${moveTargetTx.item} · ${formatRp(moveTargetTx.amount)} (Zona waktu WIB)`
            : ""
        }
      >
        <form onSubmit={handleMoveSubmit} className="space-y-3.5">
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: "Hari ini", days: 0 },
              { label: "Kemarin", days: 1 },
              { label: "2 hari lalu", days: 2 },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                disabled={isMovingDate}
                onClick={() => applyQuickOffsetDays(p.days)}
                className="px-2.5 py-1 rounded-lg bg-[var(--inset)] border border-[var(--border-subtle)] text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--amber-border)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ciel-move-tx-date"
                className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
              >
                Tanggal (WIB)
              </label>
              <MimikyuDatePicker
                id="ciel-move-tx-date"
                value={moveDate}
                onChange={setMoveDate}
                presetMode="past"
                clearable={false}
                fullWidth
                disabled={isMovingDate}
              />
            </div>
            <div>
              <label
                htmlFor="ciel-move-tx-time"
                className="block text-[11px] font-medium text-[var(--text-muted)] mb-1"
              >
                Jam (WIB)
              </label>
              <MimikyuTimePicker
                id="ciel-move-tx-time"
                value={moveTime}
                onChange={setMoveTime}
                presetMode="general"
                fullWidth
                disabled={isMovingDate}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={isMovingDate}
              onClick={() => setMoveTargetTx(null)}
              className="px-3.5 py-1.5 rounded-xl bg-[var(--inset)] border border-[var(--border-default)] text-xs font-medium text-[var(--text-secondary)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={!moveTargetTx || !moveDate || isMovingDate}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isMovingDate ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Memindahkan...</span>
                </>
              ) : (
                "Simpan Waktu"
              )}
            </button>
          </div>
        </form>
      </FinanceModal>
    </div>
  );
}

interface LaporanTabProps {
  ov: FinanceOverview;
  initialPeriodKey: string;
  onNavigate: (
    tab: "beranda" | "tabungan" | "riwayat" | "laporan" | "atur",
    opts?: { periodKey?: string; walletId?: string }
  ) => void;
  onDeleteTx?: (txId: string) => void;
  onRecordMidAudit?: () => void;
}

export function LaporanTab({
  ov,
  initialPeriodKey,
  onNavigate,
  onDeleteTx,
  onRecordMidAudit,
}: LaporanTabProps) {
  const [selectedPeriod, setSelectedPeriod] = useState(initialPeriodKey);
  const [reportTab, setReportTab] = useState<"ringkasan" | "audit" | "sheet">("ringkasan");
  const [simWantCutPct, setSimWantCutPct] = useState(50);
  const [simRokokCutPct, setSimRokokCutPct] = useState(50);
  const [sheetQuery, setSheetQuery] = useState("");
  const [sheetStatus, setSheetStatus] = useState("ALL");
  const [sheetCategory, setSheetCategory] = useState("ALL");
  const [sheetWallet, setSheetWallet] = useState("ALL");
  const refNow = useMemo(() => new Date(ov.referenceIso), [ov.referenceIso]);

  const periods = ov.periods || [];
  const defaultPeriodKey = useMemo(() => {
    if (selectedPeriod && periods.some((p) => p.key === selectedPeriod)) {
      return selectedPeriod;
    }
    if (periods.length > 1 && periods[0].expenseCount === 0 && periods[1].txCount > 0) {
      return periods[1].key;
    }
    return periods[0]?.key || "";
  }, [selectedPeriod, periods]);

  const report = useMemo(
    () => computePeriodReport(ov, ov.transactions, defaultPeriodKey || null, refNow),
    [ov, defaultPeriodKey, refNow]
  );

  const midAudit = useMemo(
    () => computeMidMonthAudit(ov, ov.transactions, defaultPeriodKey || null, refNow),
    [ov, defaultPeriodKey, refNow]
  );

  const customSim = useMemo(
    () =>
      simulateWantSavings(midAudit, {
        cutPct: simWantCutPct,
        rokokCutPct: simRokokCutPct,
      }),
    [midAudit, simWantCutPct, simRokokCutPct]
  );

  const sheetCategories = useMemo(() => {
    const set = new Set<string>();
    for (const tx of report.transactions) {
      if (tx.category) set.add(tx.category);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "id"));
  }, [report.transactions]);

  const sheetWallets = useMemo(() => {
    const set = new Set<string>();
    for (const tx of report.transactions) {
      const w = tx.walletName || tx.paymentMethod;
      if (w) set.add(w);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "id"));
  }, [report.transactions]);

  const activeSheetCategory =
    sheetCategory !== "ALL" && sheetCategories.includes(sheetCategory) ? sheetCategory : "ALL";
  const activeSheetWallet =
    sheetWallet !== "ALL" && sheetWallets.includes(sheetWallet) ? sheetWallet : "ALL";

  const filteredSheetTransactions = useMemo(() => {
    const q = sheetQuery.trim().toLowerCase();
    return report.transactions.filter((tx) => {
      const isInc = tx.type === "income";
      if (sheetStatus === "INCOME" && !isInc) return false;
      if (sheetStatus !== "ALL" && sheetStatus !== "INCOME") {
        if (isInc || String(tx.intent || "WANT").toUpperCase() !== sheetStatus) return false;
      }
      if (activeSheetCategory !== "ALL" && (tx.category || "") !== activeSheetCategory) return false;
      const wLabel = tx.walletName || tx.paymentMethod || "";
      if (activeSheetWallet !== "ALL" && wLabel !== activeSheetWallet) return false;
      if (q) {
        const hay = `${tx.item || ""} ${tx.category || ""} ${wLabel} ${tx.notes || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [report.transactions, sheetQuery, sheetStatus, activeSheetCategory, activeSheetWallet]);

  const hasSheetFilters =
    Boolean(sheetQuery.trim()) ||
    sheetStatus !== "ALL" ||
    activeSheetCategory !== "ALL" ||
    activeSheetWallet !== "ALL";

  const filteredSheetOut = filteredSheetTransactions
    .filter((tx) => (tx.type || "expense") !== "income")
    .reduce((acc, tx) => acc + (Number(tx.amount) || 0), 0);
  const filteredSheetIn = filteredSheetTransactions
    .filter((tx) => tx.type === "income")
    .reduce((acc, tx) => acc + (Number(tx.amount) || 0), 0);

  function downloadCsv() {
    const csv = buildPeriodCsv(report);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ciel-finance-laporan-${report.period.key}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const s = report.summary;
  const i = report.intents;
  const comp = report.comparison;
  const cashflowBase = Math.max(1, s.totalIncome + s.totalExpense);
  const incomeRatioPct = Math.round((s.totalIncome / cashflowBase) * 100);
  const expenseRatioPct = Math.max(0, 100 - incomeRatioPct);
  const hourlySlots = report.hourlyStats.slots;
  const peakSlot = report.hourlyStats.peakSlot;
  const maxSlotSpent = Math.max(1, ...hourlySlots.map((slot) => Number(slot.spent) || 0));
  const varTotal = report.variableBreakdown.reduce((acc, v) => acc + v.total, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-primary)]">Laporan Periode</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            {report.period.label} ({report.period.rangeLabel}) · {s.txCount} transaksi
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {periods.length > 0 && (
            <select
              aria-label="Pilih periode laporan"
              value={report.period.key}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              className="px-3 py-1.5 bg-[var(--surface)] border border-[var(--border-default)] rounded-xl text-xs font-medium text-[var(--text-primary)] focus:outline-none focus:border-[var(--amber)]"
            >
              {periods.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.shortLabel} ({p.txCount} tx){p.isCurrent ? " · Aktif" : ""}
                </option>
              ))}
            </select>
          )}

          <a
            href={`/api/finance?export=audit-pdf&period=${encodeURIComponent(report.period.key)}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] font-semibold text-xs shrink-0 hover:opacity-90"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download PDF Audit</span>
          </a>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--inset)] border border-[var(--border-default)] text-[var(--text-primary)] font-semibold text-xs shrink-0 cursor-pointer hover:border-[var(--amber-border)]"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Cetak</span>
          </button>

          <button
            type="button"
            onClick={downloadCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--sage)] text-white font-semibold text-xs shrink-0 cursor-pointer hover:opacity-90"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download Sheet (.csv)</span>
          </button>
        </div>
      </div>

      {/* KPI Vault */}
      <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3.5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 lg:gap-0 lg:divide-x lg:divide-[var(--border-subtle)]">
          <div className="lg:pr-4">
            <span className="text-[11px] text-[var(--text-muted)] block">Pemasukan</span>
            <div className="text-lg font-bold font-mono tabular-nums text-[var(--sage)] mt-0.5">
              +{formatRp(s.totalIncome)}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{s.incomeCount} transaksi masuk</div>
          </div>

          <div className="lg:px-4">
            <span className="text-[11px] text-[var(--text-muted)] block">Pengeluaran</span>
            <div className="text-lg font-bold font-mono tabular-nums text-[var(--text-primary)] mt-0.5">
              {formatRp(s.totalExpense)}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] mt-0.5 flex items-center gap-1.5 flex-wrap">
              <span>{s.expenseCount}x keluar</span>
              {comp && (
                <span
                  className={`px-1.5 py-0.5 rounded font-semibold ${
                    comp.diff > 0
                      ? "bg-[var(--coral-tint)] text-[var(--coral)]"
                      : comp.diff < 0
                        ? "bg-[var(--sage-tint)] text-[var(--sage)]"
                        : "bg-[var(--track-bg)] text-[var(--text-muted)]"
                  }`}
                >
                  {comp.diff > 0 ? "+" : ""}
                  {comp.diffPercent}% vs {comp.prevLabel}
                </span>
              )}
            </div>
          </div>

          <div className="lg:px-4">
            <span className="text-[11px] text-[var(--text-muted)] block">Arus Kas Bersih</span>
            <div
              className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                s.netCashflow >= 0 ? "text-[var(--sage)]" : "text-[var(--coral)]"
              }`}
            >
              {s.netCashflow >= 0 ? "+" : "-"}
              {formatRp(Math.abs(s.netCashflow))}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
              {report.period.isCurrent
                ? `Hari ke-${report.period.daysElapsed}/${report.period.totalDays}`
                : `${report.period.totalDays} hari penuh`}
            </div>
          </div>

          <div className="lg:pl-4">
            <span className="text-[11px] text-[var(--text-muted)] block">Rata-rata / Hari</span>
            <div className="text-lg font-bold font-mono tabular-nums text-[var(--text-primary)] mt-0.5">
              {formatRp(s.avgDailyExpense)}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
              {report.peakDay
                ? `Puncak ${report.peakDay.label}: ${formatRp(report.peakDay.expense)}`
                : "Belum ada pengeluaran"}
            </div>
          </div>
        </div>

        {(s.totalIncome > 0 || s.totalExpense > 0) && (
          <div className="pt-3 border-t border-[var(--border-subtle)] space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
              <span>Rasio Pemasukan vs Pengeluaran</span>
              <span className="font-mono tabular-nums text-[var(--text-primary)]">
                {incomeRatioPct}% masuk · {expenseRatioPct}% keluar
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[var(--track-bg)] overflow-hidden flex border border-[var(--border-subtle)]">
              {incomeRatioPct > 0 && <div style={{ width: `${incomeRatioPct}%` }} className="bg-[var(--sage)]" />}
              {expenseRatioPct > 0 && <div style={{ width: `${expenseRatioPct}%` }} className="bg-[var(--coral)]" />}
            </div>
          </div>
        )}
      </section>

      {/* Switcher */}
      <div className="inline-flex flex-wrap items-center gap-1 bg-[var(--inset)] p-1 rounded-xl border border-[var(--border-subtle)] print:hidden">
        <button
          type="button"
          onClick={() => setReportTab("ringkasan")}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
            reportTab === "ringkasan"
              ? "bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--amber-border)]"
              : "text-[var(--text-muted)]"
          }`}
        >
          <PieChart className="w-3.5 h-3.5 text-[var(--amber)]" aria-hidden="true" />
          <span>Ringkasan &amp; Pola</span>
        </button>
        <button
          type="button"
          onClick={() => setReportTab("audit")}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
            reportTab === "audit"
              ? "bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--amber-border)]"
              : "text-[var(--text-muted)]"
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5 text-[var(--amber)]" aria-hidden="true" />
          <span>Audit Tgl 14 &amp; Hemat</span>
        </button>
        <button
          type="button"
          onClick={() => setReportTab("sheet")}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
            reportTab === "sheet"
              ? "bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--amber-border)]"
              : "text-[var(--text-muted)]"
          }`}
        >
          <Table2 className="w-3.5 h-3.5 text-[var(--amber)]" aria-hidden="true" />
          <span>Tabel Sheet ({report.transactions.length})</span>
        </button>
      </div>

      {reportTab === "ringkasan" ? (
        <div className="space-y-4">
          <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3.5">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Audit &amp; Komposisi Pengeluaran
              </h2>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                Distribusi prioritas pengeluaran selama {report.period.label}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-5">
              {s.totalExpense > 0 && (
                <IntentDonut
                  size={128}
                  centerLabel={`${i.needsPercent}%`}
                  centerSub="NEED"
                  segments={[
                    { label: "NEED", value: i.needsTotal, tone: "var(--sage)" },
                    { label: "WANT", value: i.wantsTotal, tone: "var(--amber)" },
                    { label: "GIFT", value: i.giftsTotal, tone: "var(--coral)" },
                    { label: "ASSET", value: i.assetsTotal, tone: "var(--tone-2)" },
                  ]}
                />
              )}

              <div className="flex-1 space-y-2.5 min-w-0">
                {s.totalExpense > 0 && (
                  <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-[var(--text-primary)]">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-[var(--sage)] inline-block" />
                      NEED <strong className="font-mono tabular-nums">{i.needsPercent}%</strong> ({formatRp(i.needsTotal)})
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-[var(--amber)] inline-block" />
                      WANT <strong className="font-mono tabular-nums">{i.wantsPercent}%</strong> ({formatRp(i.wantsTotal)})
                    </span>
                    {i.giftsTotal > 0 && (
                      <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[var(--coral)] inline-block" />
                        GIFT <strong className="font-mono tabular-nums">{i.giftsPercent}%</strong> ({formatRp(i.giftsTotal)})
                      </span>
                    )}
                    {i.assetsTotal > 0 && (
                      <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[var(--tone-2)] inline-block" />
                        ASSET <strong className="font-mono tabular-nums">{i.assetsPercent}%</strong> ({formatRp(i.assetsTotal)})
                      </span>
                    )}
                  </div>
                )}

                <ul className="space-y-1 text-xs text-[var(--text-secondary)]">
                  {report.insights.map((line, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-[var(--amber)] font-bold mt-0.5">·</span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>

          <section className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Pengeluaran per Kategori
              </h3>
              {report.categories.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-3">Belum ada pengeluaran pada periode ini.</p>
              ) : (
                <div className="space-y-2.5">
                  {report.categories.map((cat, idx) => (
                    <div key={cat.category} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-medium text-[var(--text-primary)] flex items-center gap-1.5 min-w-0">
                          <span className="truncate">{cat.category}</span>
                          <span className="text-[11px] text-[var(--text-muted)]">({cat.count}x)</span>
                          {idx === 0 && (
                            <span className="px-1.5 py-0.5 rounded text-[11px] font-semibold bg-[var(--amber-tint)] text-[var(--amber)]">
                              Terbesar
                            </span>
                          )}
                        </span>
                        <span className="font-mono tabular-nums font-semibold text-[var(--text-primary)] shrink-0">
                          {formatRp(cat.spent)}{" "}
                          <span className="text-[11px] text-[var(--text-muted)]">({cat.percent}%)</span>
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
                        <div
                          style={{ width: `${Math.max(4, cat.percent)}%` }}
                          className={`h-full rounded-full ${idx === 0 ? "bg-[var(--amber)]" : "bg-[var(--tone-2)]"}`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Top 5 Pengeluaran Terbesar
              </h3>
              {report.topExpenses.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-3">Belum ada pengeluaran pada periode ini.</p>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)]">
                  {report.topExpenses.map((tx, idx) => (
                    <div key={tx.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 h-6 rounded-lg bg-[var(--inset)] border border-[var(--border-subtle)] text-[var(--text-secondary)] font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="font-medium text-[var(--text-primary)] truncate">{tx.item}</div>
                          <div className="text-[11px] text-[var(--text-muted)] truncate">
                            {tx.category} · {formatShortDate(tx.createdAt, tx.timeKnown !== false, refNow)}
                            {tx.walletName ? ` · ${tx.walletName}` : ""}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono tabular-nums font-semibold text-[var(--text-primary)] shrink-0">
                        {formatRp(tx.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[var(--amber)]" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  Pola Jam Belanja ({report.period.shortLabel})
                </h3>
              </div>
              {peakSlot.spent > 0 && (
                <span className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-[var(--amber-tint)] text-[var(--amber)] border border-[var(--amber-border)]">
                  Jam Boros: {peakSlot.label} ({peakSlot.hours})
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
                      isPeak ? "bg-[var(--amber-tint)] border-[var(--amber-border)]" : "bg-[var(--inset)] border-[var(--border-subtle)]"
                    }`}
                  >
                    <div className="text-[11px] font-mono tabular-nums text-center text-[var(--text-secondary)] font-semibold">
                      {slot.percent}%
                    </div>
                    <div className="h-20 w-full flex items-end justify-center px-1 sm:px-3">
                      <div className="w-full h-full rounded-lg bg-[var(--track-bg)] flex items-end overflow-hidden">
                        <div
                          style={{ height: `${heightPct}%` }}
                          className={`w-full rounded-t-md ${isPeak ? "bg-[var(--amber)]" : "bg-[var(--tone-2)]"}`}
                        />
                      </div>
                    </div>
                    <div className="text-center space-y-0.5">
                      <div className={`text-[11px] font-semibold truncate ${isPeak ? "text-[var(--amber)]" : "text-[var(--text-primary)]"}`}>
                        {slot.label}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)] hidden sm:block truncate">{slot.hours}</div>
                      <div className="text-[11px] font-bold font-mono tabular-nums text-[var(--text-primary)] truncate">
                        {formatRp(slot.spent)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {report.variableBreakdown.some((v) => v.total > 0) && (
              <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                      Kebutuhan Rutin Variabel
                    </h3>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Kuota, bensin, listrik, laundry &amp; rokok ({report.period.shortLabel})
                    </p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-md text-xs font-bold font-mono tabular-nums bg-[var(--amber-tint)] text-[var(--amber)] border border-[var(--amber-border)]">
                    {formatRp(varTotal)}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {report.variableBreakdown.map((v) => {
                    const sharePct = varTotal > 0 ? Math.round((v.total / varTotal) * 100) : 0;
                    return (
                      <div key={v.key} className="p-2.5 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-secondary)] truncate">
                            <RoutineIcon bucketKey={v.key} className="w-3.5 h-3.5 text-[var(--amber)] shrink-0" />
                            <span className="truncate">{v.label}</span>
                          </span>
                          {v.total > 0 && (
                            <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">{sharePct}%</span>
                          )}
                        </div>
                        <div className="text-sm font-bold font-mono tabular-nums text-[var(--text-primary)]">
                          {formatRp(v.total)}
                        </div>
                        <div className="h-1 rounded-full bg-[var(--track-bg)] overflow-hidden">
                          <div style={{ width: `${v.total > 0 ? Math.max(6, sharePct) : 0}%` }} className="h-full bg-[var(--amber)] rounded-full" />
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {v.count > 0 ? `${v.count}x · ~${formatRp(Math.round(v.total / v.count))}/x` : "Tidak ada"}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {report.byWallet.length > 0 && (
              <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-[var(--amber)]" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    Aktivitas Sumber Dana ({report.period.shortLabel})
                  </h3>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {report.byWallet.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => onNavigate("riwayat", { periodKey: report.period.key, walletId: w.id })}
                      className="text-left p-2.5 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] hover:border-[var(--border-default)] cursor-pointer"
                    >
                      <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
                        <span className="truncate">{w.name}</span>
                        <ArrowUpRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
                      </div>
                      <div className="text-xs font-mono tabular-nums font-bold text-[var(--text-primary)] mt-1">
                        Keluar: {formatRp(w.expenseTotal)}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                        {w.incomeTotal > 0 ? `Masuk: +${formatRp(w.incomeTotal)} · ` : ""}
                        {w.txCount} tx
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      ) : reportTab === "audit" ? (
        <div className="space-y-4">
          {/* 1. Checklist Pre-Audit Tgl 14 */}
          <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Checklist Pre-Audit Tgl 14
                </h2>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  Hari {midAudit.pacing.daysElapsed}/{midAudit.pacing.totalDays} · Sisa{" "}
                  {midAudit.pacing.daysRemaining} hari ke gajian
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => onNavigate("atur")}
                  className="px-3 py-1.5 rounded-xl bg-[var(--inset)] border border-[var(--border-default)] text-xs font-medium text-[var(--text-primary)] cursor-pointer hover:border-[var(--amber-border)]"
                >
                  Sync Saldo di Atur
                </button>
                {onRecordMidAudit && (
                  <button
                    type="button"
                    onClick={onRecordMidAudit}
                    className="px-3 py-1.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer hover:opacity-90"
                  >
                    Simpan Snapshot Tgl 14
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {midAudit.preAuditChecklist.steps.map((st) => (
                <div
                  key={st.id}
                  className={`p-2.5 rounded-xl border text-xs flex items-start gap-2 ${
                    st.done
                      ? "bg-[var(--sage-tint)] border-[var(--sage-border)]"
                      : "bg-[var(--inset)] border-[var(--border-subtle)]"
                  }`}
                >
                  <CheckCircle2
                    className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                      st.done ? "text-[var(--sage)]" : "text-[var(--text-muted)]"
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--text-primary)]">{st.label}</div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{st.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 2. Daftar Utang, Piutang & Tagihan (Bersih tanpa bracket [UTANG]) */}
          <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Saldo &amp; Daftar Kewajiban
              </h2>
              <span className="text-xs font-mono tabular-nums text-[var(--text-secondary)]">
                Likuid pasca utang: {formatRp(midAudit.obligations.liquidNetAfterDebts)}
              </span>
            </div>

            <ul className="divide-y divide-[var(--border-subtle)] text-xs">
              {midAudit.obligations.openUtang.map((d) => (
                <li key={d.id} className="py-2 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-[var(--coral)] shrink-0" />
                    <span className="font-medium text-[var(--text-primary)] truncate">
                      Utang ke {d.person}
                      {d.note ? ` (${d.note})` : ""}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-[var(--coral)] shrink-0">
                    {d.amount === null ? "?" : formatRp(d.amount)}
                  </span>
                </li>
              ))}
              {midAudit.obligations.openPiutang.map((d) => (
                <li key={d.id} className="py-2 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-[var(--sage)] shrink-0" />
                    <span className="font-medium text-[var(--text-primary)] truncate">
                      Piutang {d.person}
                      {d.note ? ` (${d.note})` : ""}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-[var(--sage)] shrink-0">
                    {d.amount === null ? "?" : formatRp(d.amount)}
                  </span>
                </li>
              ))}
              {midAudit.obligations.openUtang.length === 0 &&
                midAudit.obligations.openPiutang.length === 0 && (
                  <li className="py-2 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[var(--sage)] shrink-0" />
                      <span className="text-[var(--text-secondary)]">Utang &amp; piutang bersih</span>
                    </div>
                    <span className="font-mono tabular-nums font-semibold text-[var(--sage)]">
                      Rp 0
                    </span>
                  </li>
                )}
              <li className="py-2 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      midAudit.wallets.creditDebtTotal > 0 ? "bg-[var(--coral)]" : "bg-[var(--sage)]"
                    }`}
                  />
                  <span className="font-medium text-[var(--text-primary)]">
                    {midAudit.wallets.creditDebtTotal > 0
                      ? "Tagihan SPayLater berjalan"
                      : "SPayLater lunas"}
                  </span>
                </div>
                <span
                  className={`font-mono tabular-nums font-semibold ${
                    midAudit.wallets.creditDebtTotal > 0 ? "text-[var(--coral)]" : "text-[var(--sage)]"
                  }`}
                >
                  {formatRp(midAudit.wallets.creditDebtTotal)}
                </span>
              </li>
              {midAudit.obligations.unpaidBills.map((b) => (
                <li key={b.id} className="py-2 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-[var(--amber)] shrink-0" />
                    <span className="text-[var(--text-secondary)] truncate">
                      {b.name.split("(")[0].trim()} (tgl {b.dueDay || "-"})
                    </span>
                  </div>
                  <span className="font-mono tabular-nums font-medium text-[var(--amber)] shrink-0">
                    {formatRp(b.amount)}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {/* 3. Banding Bulan Lalu (Konteks Tgl 25 - 14 + Makan Pokok) */}
          {midAudit.prevCycleComparison.hasPrevData && (
            <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Banding Bulan Lalu (Konteks Tgl 25 – 14)
                </h2>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {midAudit.period.shortLabel} vs {midAudit.prevCycleComparison.prevWindowRangeLabel}
                </span>
              </div>

              <div
                className={`p-3 rounded-xl border text-xs ${
                  midAudit.prevCycleComparison.makan.isAbovePrevAvg
                    ? "bg-[var(--amber-tint)] border-[var(--amber-border)]"
                    : "bg-[var(--sage-tint)] border-[var(--sage-border)]"
                }`}
              >
                <div className="font-semibold text-[var(--text-primary)]">
                  {midAudit.prevCycleComparison.makan.isAbovePrevAvg
                    ? `Makan Pokok di atas rata-rata bulan lalu (+${midAudit.prevCycleComparison.makan.diffFullAvgPct}%/hari)`
                    : `Makan Pokok masih aman di bawah rata-rata bulan lalu (${midAudit.prevCycleComparison.makan.diffFullAvgPct}%/hari)`}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] mt-1">
                  Siklus ini {formatRp(midAudit.prevCycleComparison.makan.currentTotal)} (
                  {formatRp(midAudit.prevCycleComparison.makan.currentDailyAvg)}/hr) · Tgl 25–14 bln lalu{" "}
                  {formatRp(midAudit.prevCycleComparison.makan.prevWindowTotal)} (
                  {midAudit.prevCycleComparison.makan.diffWinPct >= 0 ? "+" : ""}
                  {midAudit.prevCycleComparison.makan.diffWinPct}%) · Rata-rata full bln lalu{" "}
                  {formatRp(midAudit.prevCycleComparison.makan.prevFullDailyAvg)}/hr
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-[11px] text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                      <th className="text-left py-2 pr-2 font-medium">Pos</th>
                      <th className="text-right py-2 px-2 font-medium">Siklus Ini</th>
                      <th className="text-right py-2 px-2 font-medium">Bln Lalu (25–14)</th>
                      <th className="text-right py-2 px-2 font-medium">Selisih</th>
                      <th className="text-right py-2 pl-2 font-medium">Full Bln Lalu</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {midAudit.prevCycleComparison.rows.map((row) => (
                      <tr key={row.key}>
                        <td className="py-2 pr-2 font-medium text-[var(--text-primary)]">
                          {row.label}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-[var(--text-primary)]">
                          {formatRp(row.current)}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-[var(--text-muted)]">
                          {formatRp(row.prevWindow)}
                        </td>
                        <td
                          className={`py-2 px-2 text-right font-mono tabular-nums font-semibold ${
                            row.diffWindow > 0
                              ? "text-[var(--coral)]"
                              : row.diffWindow < 0
                                ? "text-[var(--sage)]"
                                : "text-[var(--text-muted)]"
                          }`}
                        >
                          {row.diffWindow > 0 ? "+" : ""}
                          {row.diffWindowPct}%
                        </td>
                        <td className="py-2 pl-2 text-right font-mono tabular-nums text-[var(--text-muted)]">
                          {formatRp(row.prevFull)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* 4. Top Pengeluaran: Paling Mahal vs Paling Repetitif (+ Kopi & Rokok) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-2.5">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Top 5 Paling Mahal
              </h2>
              {midAudit.topExpenses.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">Belum ada pengeluaran.</p>
              ) : (
                <div className="space-y-1.5">
                  {midAudit.topExpenses.slice(0, 5).map((tx, idx) => (
                    <div
                      key={tx.id || idx}
                      className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[var(--text-primary)] truncate">
                          {idx + 1}. {tx.item}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {tx.walletName || "-"} · {tx.category || "Lainnya"}
                        </div>
                      </div>
                      <span className="font-mono tabular-nums font-bold text-[var(--text-primary)] shrink-0">
                        {formatRp(tx.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-2.5">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Top 5 Paling Repetitif
              </h2>
              {midAudit.mostRepetitive.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">Belum ada data.</p>
              ) : (
                <div className="space-y-1.5">
                  {midAudit.mostRepetitive.map((r, idx) => (
                    <div
                      key={r.key}
                      className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[var(--text-primary)] truncate">
                          {idx + 1}. {r.label}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {r.count}x · rata-rata {formatRp(r.avgPerTx)} · {r.percentOfExpense}% total
                        </div>
                      </div>
                      <span className="font-mono tabular-nums font-bold text-[var(--amber)] shrink-0">
                        {formatRp(r.total)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <div className="p-2.5 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                    <Coffee className="w-3.5 h-3.5 text-[var(--amber)]" aria-hidden="true" />
                    <span>Kopi ({midAudit.kopiAudit.count}x)</span>
                  </div>
                  <div className="font-mono tabular-nums font-bold text-sm text-[var(--text-primary)] mt-1">
                    {formatRp(midAudit.kopiAudit.total)}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {midAudit.kopiAudit.percentOfExpense}% total · {midAudit.kopiAudit.percentOfWants}% WANT
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                    <Cigarette className="w-3.5 h-3.5 text-[var(--coral)]" aria-hidden="true" />
                    <span>Rokok ({midAudit.rokokAudit.count}x)</span>
                  </div>
                  <div className="font-mono tabular-nums font-bold text-sm text-[var(--text-primary)] mt-1">
                    {formatRp(midAudit.rokokAudit.total)}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {midAudit.rokokAudit.percentOfExpense}% total · proyeksi {formatRp(midAudit.rokokAudit.projectedCycleTotal)}/bln
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* 5. Simulasi Hemat WANT (Simpel) */}
          <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[var(--sage)]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Simulasi Penghematan WANT (Ringkas)
                </h2>
              </div>
              <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                Total WANT: {formatRp(midAudit.wantSimulation.currentWantsTotal)} ({midAudit.wantSimulation.wantsPercent}%)
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {midAudit.wantSimulation.scenarios.map((sc) => (
                <button
                  key={sc.key}
                  type="button"
                  onClick={() => {
                    setSimWantCutPct(sc.cutPct);
                    setSimRokokCutPct(sc.rokokCutPct ?? sc.cutPct);
                  }}
                  className="text-left p-3 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] hover:border-[var(--sage-border)] text-xs cursor-pointer"
                >
                  <div className="font-semibold text-[var(--text-primary)]">{sc.label}</div>
                  <div className="font-mono tabular-nums font-bold text-sm text-[var(--sage)] mt-1">
                    +{formatRp(sc.savedSoFar)}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    Proyeksi hemat {formatRp(sc.savedFullCycle)}/bln
                  </div>
                </button>
              ))}
            </div>

            <div className="p-3 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] space-y-2.5 text-xs print:hidden">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[var(--text-secondary)]">Tahan WANT non-rokok</span>
                    <span className="font-mono font-bold text-[var(--text-primary)]">{simWantCutPct}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={simWantCutPct}
                    onChange={(e) => setSimWantCutPct(Number(e.target.value))}
                    className="w-full accent-[var(--sage)]"
                  />
                </label>
                <label className="block space-y-1">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-[var(--text-secondary)]">Rem Rokok</span>
                    <span className="font-mono font-bold text-[var(--text-primary)]">{simRokokCutPct}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={simRokokCutPct}
                    onChange={(e) => setSimRokokCutPct(Number(e.target.value))}
                    className="w-full accent-[var(--sage)]"
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)] text-[11px]">
                <span className="text-[var(--text-secondary)]">
                  Hemat s/d kini: <strong className="text-[var(--sage)] font-mono">{formatRp(customSim.savedSoFar)}</strong>
                </span>
                <span className="text-[var(--text-secondary)]">
                  Proyeksi akhir siklus: <strong className="text-[var(--sage)] font-mono">{formatRp(customSim.newProjectedSurplus)}</strong>
                </span>
              </div>
            </div>
          </section>

          {/* 6. Anomali Duplikat */}
          {midAudit.integrity.possibleDuplicates.length > 0 && (
            <section className="rounded-2xl bg-[var(--coral-tint)] border border-[var(--coral-border)] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--coral)]">
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    Anomali Duplikat Terdeteksi (selisih {formatRp(midAudit.integrity.duplicateExtraTotal)})
                  </span>
                </div>
              </div>
              <div className="space-y-1.5">
                {midAudit.integrity.possibleDuplicates.map((d) => (
                  <div
                    key={`${d.item}-${d.amount}-${d.dateLabel}-${d.hourLabel}`}
                    className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--surface)] border border-[var(--coral-border)] text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-[var(--text-primary)]">{d.item}</span>{" "}
                      <span className="font-mono text-[var(--text-primary)]">{formatRp(d.amount)}</span>{" "}
                      <span className="text-[var(--text-muted)]">
                        tercatat {d.count}x · {d.dateLabel}
                        {d.sameHour ? ` (jam sama ${d.hourLabel})` : ""}
                      </span>
                    </div>
                    {onDeleteTx && d.ids.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteTx(d.ids[d.ids.length - 1])}
                        className="px-2.5 py-1 rounded-lg bg-[var(--coral-tint)] border border-[var(--coral-border)] text-[11px] font-semibold text-[var(--coral)] cursor-pointer hover:opacity-85"
                      >
                        Hapus 1 Duplikat
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Sheet Transaksi ({hasSheetFilters ? `${filteredSheetTransactions.length}/${report.transactions.length}` : report.transactions.length})
              </h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                Klik &ldquo;Download Sheet (.csv)&rdquo; di atas untuk membuka lengkap di Google Sheets / Excel.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate("riwayat", { periodKey: report.period.key })}
              className="text-xs text-[var(--amber)] hover:underline font-semibold flex items-center gap-0.5 shrink-0 cursor-pointer"
            >
              <span>Kelola di Riwayat</span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {report.transactions.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="text"
                  placeholder="Cari item, kategori, dana..."
                  value={sheetQuery}
                  onChange={(e) => setSheetQuery(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)]"
                />
              </div>
              <select value={sheetStatus} onChange={(e) => setSheetStatus(e.target.value)} className="px-2.5 py-1.5 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)]">
                <option value="ALL">Semua Status</option>
                <option value="INCOME">Masuk</option>
                <option value="NEED">NEED</option>
                <option value="WANT">WANT</option>
                <option value="GIFT">GIFT</option>
                <option value="ASSET">ASSET</option>
              </select>
              {sheetCategories.length > 0 && (
                <select value={activeSheetCategory} onChange={(e) => setSheetCategory(e.target.value)} className="px-2.5 py-1.5 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)]">
                  <option value="ALL">Semua Kategori</option>
                  {sheetCategories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              )}
              {sheetWallets.length > 1 && (
                <select value={activeSheetWallet} onChange={(e) => setSheetWallet(e.target.value)} className="px-2.5 py-1.5 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)]">
                  <option value="ALL">Semua Dana</option>
                  {sheetWallets.map((w) => (
                    <option key={w} value={w}>{w}</option>
                  ))}
                </select>
              )}
            </div>
          )}

          {hasSheetFilters && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
              <span>
                Menampilkan <strong className="text-[var(--text-primary)] font-mono">{filteredSheetTransactions.length}</strong> dari {report.transactions.length} transaksi
                {filteredSheetOut > 0 && <> · Keluar <strong className="text-[var(--text-primary)] font-mono">{formatRp(filteredSheetOut)}</strong></>}
                {filteredSheetIn > 0 && <> · Masuk <strong className="text-[var(--sage)] font-mono">+{formatRp(filteredSheetIn)}</strong></>}
              </span>
              <button
                type="button"
                onClick={() => {
                  setSheetQuery("");
                  setSheetStatus("ALL");
                  setSheetCategory("ALL");
                  setSheetWallet("ALL");
                }}
                className="text-xs font-semibold text-[var(--amber)] hover:underline cursor-pointer"
              >
                Reset filter
              </button>
            </div>
          )}

          {filteredSheetTransactions.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--text-muted)]">
              Belum ada catatan transaksi sesuai filter pada {report.period.label}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-muted)]">
                    <th className="py-2 pr-3">Waktu</th>
                    <th className="py-2 pr-3">Item</th>
                    <th className="py-2 pr-3 hidden sm:table-cell">Kategori</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3 hidden sm:table-cell">Dana</th>
                    <th className="py-2 text-right">Nominal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {filteredSheetTransactions.map((tx) => {
                    const isInc = tx.type === "income";
                    return (
                      <tr key={tx.id} className="hover:bg-[var(--inset)]">
                        <td className="py-2 pr-3 text-[11px] text-[var(--text-muted)] whitespace-nowrap font-mono">
                          {formatShortDate(tx.createdAt, tx.timeKnown !== false, refNow)}
                        </td>
                        <td className="py-2 pr-3 font-medium text-[var(--text-primary)] max-w-[180px] truncate">
                          {tx.item}
                        </td>
                        <td className="py-2 pr-3 text-[11px] text-[var(--text-muted)] hidden sm:table-cell">
                          {tx.category || "-"}
                        </td>
                        <td className="py-2 pr-3">
                          <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${getIntentBadgeClass(tx.intent, isInc)}`}>
                            {isInc ? "MASUK" : tx.intent || "WANT"}
                          </span>
                        </td>
                        <td className="py-2 pr-3 text-[11px] text-[var(--text-muted)] hidden sm:table-cell">
                          {tx.walletName || tx.paymentMethod || "-"}
                        </td>
                        <td className={`py-2 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${isInc ? "text-[var(--sage)]" : "text-[var(--text-primary)]"}`}>
                          {isInc ? `+${formatRp(tx.amount)}` : formatRp(tx.amount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
