"use client";

import React, { useState } from "react";
import { CielShell } from "./CielShell";
import { EmptyState } from "./EmptyState";
import { IntentDonut, PaceRing } from "./PaceRing";
import type { FinanceOverview } from "@/lib/finance";

interface FinanceClientProps {
  initialOverview: FinanceOverview;
  initialTheme: string;
}

type FinanceTab = "beranda" | "riwayat" | "tabungan" | "laporan" | "atur";

export function FinanceClient({
  initialOverview,
  initialTheme,
}: FinanceClientProps) {
  const [ov, setOv] = useState<FinanceOverview>(initialOverview);
  const [tab, setTab] = useState<FinanceTab>("beranda");
  const [search, setSearch] = useState("");
  const [intentFilter, setIntentFilter] = useState<string>("ALL");
  const [walletFilter, setWalletFilter] = useState<string>("ALL");
  const [quickTx, setQuickTx] = useState("");
  const [txNotice, setTxNotice] = useState("");

  async function handleQuickTx(e: React.FormEvent) {
    e.preventDefault();
    if (!quickTx.trim()) return;
    const res = await fetch("/api/finance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: quickTx.trim() }),
    });
    const json = (await res.json()) as { reply?: string };
    setTxNotice(json.reply || "Transaksi dicatat.");
    setQuickTx("");
    if (!ov.isDemo) {
      const fresh = await fetch("/api/finance").then((r) => r.json());
      setOv(fresh as FinanceOverview);
    }
  }

  const filteredTx = ov.transactions.filter((t) => {
    if (intentFilter !== "ALL" && t.intent !== intentFilter) return false;
    if (walletFilter !== "ALL" && t.walletId !== walletFilter && t.walletName !== walletFilter)
      return false;
    if (
      search.trim() &&
      !`${t.item} ${t.category} ${t.notes}`
        .toLowerCase()
        .includes(search.trim().toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const needPct = ov.intents.totalExpense
    ? Math.round((ov.intents.need / ov.intents.totalExpense) * 100)
    : 0;
  const wantPct = ov.intents.totalExpense
    ? Math.round((ov.intents.want / ov.intents.totalExpense) * 100)
    : 0;
  const assetPct = ov.intents.totalExpense
    ? Math.round((ov.intents.asset / ov.intents.totalExpense) * 100)
    : 0;
  const giftPct = Math.max(0, 100 - needPct - wantPct - assetPct);

  return (
    <CielShell isDemo={ov.isDemo} initialTheme={initialTheme}>
      {/* Sub-Nav Parity with Diablo 5 Routes */}
      <header className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-bold">Diablo Finance · 5-Route Parity</h1>
          <p className="text-xs text-[var(--text-muted)]">
            {ov.cycleLabel} · Integrasi live DB `public.*` (smooth Mimikyu tonal)
          </p>
        </div>

        <nav
          aria-label="Subnavigasi Finance"
          className="flex flex-wrap gap-1 rounded-full bg-[var(--surface)] border border-[var(--border-subtle)] p-1"
        >
          {(
            [
              { id: "beranda", label: "Beranda" },
              { id: "riwayat", label: "Riwayat" },
              { id: "tabungan", label: "Tabungan" },
              { id: "laporan", label: "Laporan" },
              { id: "atur", label: "Atur" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                tab === item.id
                  ? "bg-[var(--amber)] text-[var(--amber-ink)]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Quick Transaction Input Bar */}
      <form
        onSubmit={handleQuickTx}
        className="mb-5 rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-3.5 flex flex-wrap gap-2 items-center"
      >
        <input
          type="text"
          value={quickTx}
          onChange={(e) => setQuickTx(e.target.value)}
          placeholder="Catat kas cepat ke #finance / Diablo (mis: Kopi susu 22k pakai ShopeePay)..."
          className="flex-1 min-w-[220px] rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3.5 py-2 text-xs"
        />
        <button
          type="submit"
          className="px-4 py-2 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer"
        >
          + Catat Kas
        </button>
        {txNotice ? (
          <span className="text-xs text-[var(--amber)] w-full pt-1">{txNotice}</span>
        ) : null}
      </form>

      {/* TAB 1: BERANDA */}
      {tab === "beranda" ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-7 rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-[var(--text-muted)]">
                    Boleh Dipakai Hari Ini
                  </div>
                  <div className="text-3xl font-bold tabular-nums mt-1">
                    Rp {ov.safeToSpendDaily.toLocaleString("id-ID")}
                  </div>
                </div>
                <PaceRing
                  ratio={ov.usedPct / 100}
                  size={100}
                  valueLabel={`${ov.usedPct}%`}
                  subLabel="terpakai"
                />
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs font-mono pt-1">
                <div className="p-3 rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)]">
                  <div className="text-[var(--text-muted)]">Jatah Normal</div>
                  <div className="font-bold mt-1">
                    Rp {ov.dailyQuota.toLocaleString("id-ID")}/hr
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)]">
                  <div className="text-[var(--text-muted)]">Keluar Hari Ini</div>
                  <div className="font-bold mt-1">
                    Rp {ov.spentToday.toLocaleString("id-ID")}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)]">
                  <div className="text-[var(--text-muted)]">Sisa Siklus</div>
                  <div className="font-bold mt-1">
                    Rp {ov.remainingCycle.toLocaleString("id-ID")}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3.5 text-xs text-[var(--text-secondary)]">
                <strong>Ciel:</strong> {ov.agentReply}
              </div>
            </section>

            {/* Aset Bersih & Tagihan */}
            <section className="lg:col-span-5 rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">Aset Bersih &amp; Utang</h2>
                <span className="text-xs font-mono text-[var(--text-muted)]">
                  Likuid: Rp {ov.liquidNet.toLocaleString("id-ID")}
                </span>
              </div>
              <div className="text-2xl font-bold tabular-nums">
                Rp {ov.netAssets.toLocaleString("id-ID")}
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="font-semibold text-[var(--text-secondary)]">
                  Pengingat Utang &amp; Piutang
                </div>
                {ov.debts.filter((d) => d.status !== "paid").length === 0 ? (
                  <EmptyState
                    compact
                    title="Belum ada utang/piutang aktif"
                    description="Semua catatan pinjaman lunas atau belum ada entri."
                  />
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {ov.debts
                      .filter((d) => d.status !== "paid")
                      .map((d) => (
                        <span
                          key={d.id}
                          className={`px-2.5 py-1 rounded-full font-mono border ${
                            d.type === "piutang"
                              ? "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]"
                              : "bg-[var(--coral-tint)] border-[var(--coral-border)] text-[var(--coral)]"
                          }`}
                        >
                          {d.type === "piutang" ? "+" : "-"}
                          {d.person}: Rp {(d.amount || 0).toLocaleString("id-ID")}
                        </span>
                      ))}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
                <div className="text-xs font-semibold text-[var(--text-secondary)]">
                  Tagihan Terdekat
                </div>
                {ov.fixedCosts.length === 0 ? (
                  <EmptyState
                    compact
                    title="Belum ada tagihan tetap"
                    description="Atur tagihan rutin di tab Atur agar alokasi harian akurat."
                  />
                ) : (
                  ov.fixedCosts.slice(0, 3).map((fc) => (
                    <div
                      key={fc.id}
                      className="flex items-center justify-between gap-2 text-xs rounded-xl bg-[var(--inset)] px-3 py-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-7 h-7 rounded-lg bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)] font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                          {fc.dueDay || "-"}
                        </span>
                        <span className="truncate font-medium">{fc.name}</span>
                      </div>
                      <span className="font-mono font-semibold shrink-0">
                        Rp {fc.amount.toLocaleString("id-ID")}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>

          {/* Sumber Dana Cards */}
          <section className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">
                Sumber Dana · Likuid Bersih Rp {ov.liquidNet.toLocaleString("id-ID")}
              </h2>
            </div>
            {ov.wallets.length === 0 ? (
              <EmptyState
                compact
                title="Dompet belum terdaftar"
                description="Tambahkan rekening atau e-wallet di Diablo agar saldo likuid terbaca live."
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {ov.wallets.map((w) => (
                  <div
                    key={w.id}
                    className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-4 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold truncate">{w.name}</span>
                      <span className="px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-[10px] font-mono uppercase">
                        {w.role}
                      </span>
                    </div>
                    <div
                      className={`text-lg font-bold font-mono tabular-nums ${
                        w.balance < 0 ? "text-[var(--coral)]" : ""
                      }`}
                    >
                      {w.balance < 0 ? "-" : ""}Rp{" "}
                      {Math.abs(w.balance).toLocaleString("id-ID")}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {/* TAB 2: RIWAYAT */}
      {tab === "riwayat" ? (
        <section className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-6 space-y-4">
          <div className="flex flex-wrap gap-2 items-center justify-between">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari item, kategori, catatan..."
              className="flex-1 min-w-[220px] rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3.5 py-2 text-xs"
            />
            <div className="flex flex-wrap gap-1.5">
              {["ALL", "INCOME", "NEED", "WANT", "GIFT", "ASSET"].map((intent) => (
                <button
                  key={intent}
                  type="button"
                  onClick={() => setIntentFilter(intent)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                    intentFilter === intent
                      ? "bg-[var(--amber)] text-[var(--amber-ink)]"
                      : "bg-[var(--inset)] border border-[var(--border-subtle)]"
                  }`}
                >
                  {intent}
                </button>
              ))}
            </div>
            <select
              value={walletFilter}
              onChange={(e) => setWalletFilter(e.target.value)}
              className="rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3 py-2 text-xs"
            >
              <option value="ALL">Semua Dompet</option>
              {ov.wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            {filteredTx.length === 0 ? (
              <EmptyState
                compact
                title="Tidak ada transaksi cocok"
                description="Catat transaksi baru di bar cepat di atas atau ubah filter dompet/intent."
              />
            ) : (
              filteredTx.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] px-4 py-3 text-xs"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="px-2 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-[10px] font-mono">
                      {t.intent}
                    </span>
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{t.item}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {t.category} · {t.walletName || t.paymentMethod} · {t.source}
                      </div>
                    </div>
                  </div>
                  <div
                    className={`font-mono font-bold tabular-nums ${
                      t.type === "income" ? "text-[var(--sage)]" : ""
                    }`}
                  >
                    {t.type === "income" ? "+" : "-"}Rp{" "}
                    {t.amount.toLocaleString("id-ID")}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      ) : null}

      {/* TAB 3: TABUNGAN, UTANG, CICILAN, WISHLIST */}
      {tab === "tabungan" ? (
        <div className="space-y-5">
          <section className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-6 space-y-4">
            <h2 className="text-base font-bold">Pos Tabungan (Savings Pots)</h2>
            {ov.savingsPots.length === 0 ? (
              <EmptyState
                compact
                title="Belum ada Pos Tabungan"
                description="Buat pos tabungan dana darurat, gadget, atau tujuan di Diablo."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {ov.savingsPots.map((pot) => {
                  const ratio = pot.target > 0 ? pot.saved / pot.target : 0;
                  return (
                    <div
                      key={pot.id}
                      className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-4 flex items-center gap-4"
                    >
                      <PaceRing
                        ratio={ratio}
                        size={76}
                        valueLabel={`${Math.round(ratio * 100)}%`}
                      />
                      <div className="min-w-0 text-xs space-y-1">
                        <div className="font-bold truncate">{pot.name}</div>
                        <div className="font-mono text-[var(--text-secondary)]">
                          Rp {pot.saved.toLocaleString("id-ID")} / Rp{" "}
                          {pot.target.toLocaleString("id-ID")}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          +Rp {pot.monthly.toLocaleString("id-ID")}/bln
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <section className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-6 space-y-3">
              <h2 className="text-base font-bold">Cicilan Berjangka</h2>
              {ov.installments.length === 0 ? (
                <EmptyState
                  compact
                  title="Belum ada cicilan berjangka"
                  description="Semua cicilan bersih atau belum ditambahkan."
                />
              ) : (
                ov.installments.map((inst) => (
                  <div
                    key={inst.id}
                    className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-4 space-y-2 text-xs"
                  >
                    <div className="flex justify-between font-bold">
                      <span>{inst.person}</span>
                      <span className="font-mono text-[var(--amber)]">
                        Tgl {inst.dueDay}
                      </span>
                    </div>
                    <div className="font-mono text-[var(--text-secondary)]">
                      Terbayar Rp {inst.paidAmount.toLocaleString("id-ID")} / Rp{" "}
                      {inst.totalAmount.toLocaleString("id-ID")} ({inst.paidCount}/
                      {inst.totalMonths} bln)
                    </div>
                  </div>
                ))
              )}
            </section>

            <section className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-6 space-y-3">
              <h2 className="text-base font-bold">Wishlist Belanja</h2>
              {ov.wishlists.length === 0 ? (
                <EmptyState
                  compact
                  title="Wishlist masih kosong"
                  description="Tambahkan target barang di Diablo agar progres tabungannya terpantau."
                />
              ) : (
                ov.wishlists.map((w) => {
                const pct = w.price > 0 ? Math.min(100, Math.round((w.saved / w.price) * 100)) : 0;
                return (
                  <div
                    key={w.id}
                    className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3.5 space-y-1.5 text-xs"
                  >
                    <div className="flex justify-between font-semibold">
                      <span>{w.name}</span>
                      <span className="font-mono">{pct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--amber)]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
              )}
            </section>
          </div>
        </div>
      ) : null}

      {/* TAB 4: LAPORAN (Strict 5-Slot Dini Hari..Malam + IntentDonut + CSV) */}
      {tab === "laporan" ? (
        <div className="space-y-5">
          <div className="flex justify-end">
            <a
              href="/api/finance?format=csv"
              className="px-4 py-2 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold"
            >
              Download Sheet (.csv)
            </a>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-5 rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-6 space-y-4">
              <h2 className="text-base font-bold">Komposisi Pengeluaran (Intent)</h2>
              <div className="flex justify-center py-1">
                <IntentDonut
                  size={136}
                  centerLabel={`${needPct}%`}
                  centerSub="NEED"
                  segments={[
                    { label: "NEED", value: ov.intents.need, tone: "var(--tone-1)" },
                    { label: "WANT", value: ov.intents.want, tone: "var(--tone-2)" },
                    { label: "ASSET", value: ov.intents.asset, tone: "var(--tone-3)" },
                    { label: "GIFT", value: ov.intents.gift, tone: "var(--tone-4)" },
                  ]}
                />
              </div>
              <div className="space-y-2 text-xs font-mono">
                {[
                  { label: "NEED (Pokok)", val: ov.intents.need, pct: needPct, tone: "var(--tone-1)" },
                  { label: "WANT (Jajan)", val: ov.intents.want, pct: wantPct, tone: "var(--tone-2)" },
                  { label: "ASSET (Invest/Alat)", val: ov.intents.asset, pct: assetPct, tone: "var(--tone-3)" },
                  { label: "GIFT (Berbagi)", val: ov.intents.gift, pct: giftPct, tone: "var(--tone-4)" },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex justify-between items-center rounded-xl bg-[var(--inset)] px-3 py-2.5"
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: row.tone }}
                      />
                      {row.label}
                    </span>
                    <span>
                      {row.pct}% · Rp {row.val.toLocaleString("id-ID")}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="lg:col-span-7 rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-6 space-y-4">
              <h2 className="text-base font-bold">Pola Jam Belanja (5 Slot)</h2>
              <div className="grid grid-cols-5 gap-3 items-end h-44 pt-4">
                {ov.shoppingSlots.map((slot) => (
                  <div
                    key={slot.key}
                    className="flex flex-col items-center gap-2 h-full justify-end"
                  >
                    <span className="text-[11px] font-mono text-[var(--text-muted)]">
                      {slot.percent}%
                    </span>
                    <div
                      className="w-full max-w-[44px] rounded-t-xl bg-[var(--amber)]"
                      style={{ height: `${Math.max(12, slot.percent * 2)}px` }}
                    />
                    <span className="text-[11px] text-center font-medium">
                      {slot.label}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-[var(--border-subtle)] grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                {ov.variableRoutines.map((vr) => (
                  <div
                    key={vr.key}
                    className="rounded-xl bg-[var(--inset)] px-3 py-2 border border-[var(--border-subtle)]"
                  >
                    <div className="text-[11px] text-[var(--text-muted)]">{vr.label}</div>
                    <div className="font-mono font-bold mt-0.5">
                      Rp {vr.spent.toLocaleString("id-ID")}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      ) : null}

      {/* TAB 5: ATUR */}
      {tab === "atur" ? (
        <section className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-6 space-y-4">
          <h2 className="text-base font-bold">Tagihan Tetap &amp; Sinking Fund</h2>
          {ov.fixedCosts.length === 0 ? (
            <EmptyState
              compact
              title="Belum ada tagihan tetap"
              description="Tagihan rutin dari Diablo akan tampil otomatis di sini."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {ov.fixedCosts.map((fc) => (
                <div
                  key={fc.id}
                  className="flex items-center justify-between rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] px-4 py-3"
                >
                  <div>
                    <div className="font-semibold">{fc.name}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      Tgl {fc.dueDay || "-"} · Siklus {fc.cycleMonths} bln
                    </div>
                  </div>
                  <span className="font-mono font-bold">
                    Rp {fc.amount.toLocaleString("id-ID")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}
    </CielShell>
  );
}
