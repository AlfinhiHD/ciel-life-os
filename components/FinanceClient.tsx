"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  BarChart3,
  History,
  Home,
  PiggyBank,
  Plus,
  RefreshCw,
  Send,
  Settings2,
  Wallet,
} from "lucide-react";
import { CielShell } from "./CielShell";
import { showCielToast } from "./CielToast";
import { ScrollTabs } from "./ScrollTabs";
import { AgentBadge, FinanceModal } from "./finance/FinanceUi";
import { BerandaTab } from "./finance/BerandaTab";
import { TabunganTab, type TabunganSubTab } from "./finance/TabunganTab";
import { LaporanTab, RiwayatTab } from "./finance/RiwayatLaporanTabs";
import { AturTab } from "./finance/AturTab";
import {
  buildFinanceOverview,
  fromWib,
  parseFinanceQuickText,
  type DiabloDebt,
  type DiabloTransaction,
  type DiabloWallet,
  type FinanceOverview,
} from "@/lib/finance";

interface FinanceClientProps {
  initialOverview: FinanceOverview;
  initialTheme: string;
}

type FinanceTab = "beranda" | "tabungan" | "riwayat" | "laporan" | "atur";

const NAV_TABS: Array<{
  id: FinanceTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "beranda", label: "Beranda", icon: Home },
  { id: "tabungan", label: "Tabungan", icon: PiggyBank },
  { id: "riwayat", label: "Riwayat", icon: History },
  { id: "laporan", label: "Laporan", icon: BarChart3 },
  { id: "atur", label: "Atur", icon: Settings2 },
];

export function FinanceClient({ initialOverview, initialTheme }: FinanceClientProps) {
  const [ov, setOv] = useState<FinanceOverview>(initialOverview);
  const [tab, setTab] = useState<FinanceTab>("beranda");
  const [tabunganSubTab, setTabunganSubTab] = useState<TabunganSubTab>("dompet");
  const [riwayatWalletFilter, setRiwayatWalletFilter] = useState("ALL");
  const [riwayatPeriodFilter, setRiwayatPeriodFilter] = useState("");
  const [laporanPeriodKey, setLaporanPeriodKey] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const tabParam = sp.get("tab") as FinanceTab | null;
    const subParam = sp.get("subTab") as TabunganSubTab | null;
    const periodParam = sp.get("period") || "";
    const walletParam = sp.get("wallet") || "";
    if (tabParam && ["beranda", "tabungan", "riwayat", "laporan", "atur"].includes(tabParam)) {
      setTab(tabParam);
    }
    if (subParam && ["dompet", "gajian", "tagihan", "cicilan", "wishlist"].includes(subParam)) {
      setTabunganSubTab(subParam);
    }
    if (periodParam) {
      setLaporanPeriodKey(periodParam);
      setRiwayatPeriodFilter(periodParam);
    }
    if (walletParam) {
      setRiwayatWalletFilter(walletParam);
    }
  }, []);

  const [notice, setNotice] = useState("");
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  // Quick Log Modal
  const [quickModalOpen, setQuickModalOpen] = useState(false);
  const [quickText, setQuickText] = useState("");
  const [quickWalletId, setQuickWalletId] = useState("");
  const [quickError, setQuickError] = useState("");
  const [quickSubmitting, setQuickSubmitting] = useState(false);
  const lastSyncRef = useRef<number>(0);

  const reloadLive = useCallback(async (quiet = false) => {
    if (ov.isDemo) return;
    if (!quiet) setSyncing(true);
    try {
      const res = await fetch("/api/finance", { cache: "no-store" });
      if (res.ok) {
        const fresh = (await res.json()) as FinanceOverview;
        setOv(fresh);
        lastSyncRef.current = Date.now();
      }
    } catch {
      // ignore transient offline errors
    } finally {
      if (!quiet) setSyncing(false);
    }
  }, [ov.isDemo]);

  // Auto-sync when switching focus back to Ciel so transactions added via Diablo bot/web appear automatically
  useEffect(() => {
    if (ov.isDemo) return;
    lastSyncRef.current = Date.now();
    function maybeSync() {
      if (document.visibilityState === "hidden") return;
      if (Date.now() - lastSyncRef.current < 12000) return;
      void reloadLive(true);
    }
    window.addEventListener("focus", maybeSync);
    document.addEventListener("visibilitychange", maybeSync);
    return () => {
      window.removeEventListener("focus", maybeSync);
      document.removeEventListener("visibilitychange", maybeSync);
    };
  }, [ov.isDemo, reloadLive]);

  function handleNavigate(
    targetTab: FinanceTab,
    opts?: { walletId?: string; periodKey?: string; subTab?: string; anchorId?: string }
  ) {
    setTab(targetTab);
    if (targetTab === "riwayat") {
      if (opts?.walletId !== undefined) setRiwayatWalletFilter(opts.walletId);
      if (opts?.periodKey !== undefined) setRiwayatPeriodFilter(opts.periodKey);
    }
    if (targetTab === "laporan" && opts?.periodKey !== undefined) {
      setLaporanPeriodKey(opts.periodKey);
    }
    if (targetTab === "tabungan" && opts?.subTab) {
      setTabunganSubTab(opts.subTab as TabunganSubTab);
    }
    if (opts?.anchorId) {
      window.setTimeout(() => {
        document.getElementById(opts.anchorId!)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    }
  }

  function applyDemoMutation(payload: Record<string, unknown>) {
    const action = String(payload.action || "");
    const nextProf: Record<string, unknown> = {
      ownerName: ov.ownerName,
      monthlyIncome: ov.monthlyIncome,
      paydayDate: ov.paydayDate,
      wallets: ov.wallets.map((w) => ({ ...w })),
      fixedCosts: ov.fixedCosts.map((c) => ({ ...c })),
      debts: ov.debts.map((d) => ({ ...d })),
      savingsPots: ov.savingsPots.map((p) => ({ ...p })),
      installments: ov.installments.map((it) => ({ ...it })),
      wishlists: ov.wishlists.map((w) => ({ ...w })),
      paydayPlan: ov.paydayPlan.map((p) => ({ ...p })),
      paydayChecklist: { ...ov.paydayChecklist, doneIds: [...(ov.paydayChecklist.doneIds || [])] },
      agent: { ...ov.agent },
    };
    let nextTxs = [...ov.transactions];
    const wallets = nextProf.wallets as DiabloWallet[];

    if (action === "toggle_intent") {
      const ORDER: DiabloTransaction["intent"][] = ["NEED", "WANT", "GIFT", "ASSET"];
      nextTxs = nextTxs.map((t) => {
        if (t.id !== payload.txId || t.type === "income") return t;
        const idx = ORDER.indexOf(t.intent);
        return { ...t, intent: ORDER[(idx + 1) % ORDER.length] };
      });
    } else if (action === "change_wallet") {
      const targetW = wallets.find((w) => w.id === payload.walletId);
      const tx = nextTxs.find((t) => t.id === payload.txId);
      if (tx && targetW && tx.walletId !== targetW.id) {
        const amt = Number(tx.amount) || 0;
        const isInc = tx.type === "income";
        nextProf.wallets = wallets.map((w) => {
          if (w.id === tx.walletId) return { ...w, balance: w.balance + (isInc ? -amt : amt) };
          if (w.id === targetW.id) return { ...w, balance: w.balance + (isInc ? amt : -amt) };
          return w;
        });
        nextTxs = nextTxs.map((t) =>
          t.id === tx.id ? { ...t, walletId: targetW.id, walletName: targetW.name, paymentMethod: targetW.name } : t
        );
      }
    } else if (action === "delete_tx" || action === "delete_transaction") {
      const tx = nextTxs.find((t) => t.id === payload.txId);
      if (tx) {
        const delta = tx.type === "income" ? -tx.amount : tx.amount;
        nextProf.wallets = wallets.map((w) => (w.id === tx.walletId ? { ...w, balance: w.balance + delta } : w));
        nextTxs = nextTxs.filter((t) => t.id !== tx.id);
      }
    } else if (action === "move_tx_date") {
      const date = typeof payload.date === "string" ? payload.date : "";
      const time = typeof payload.time === "string" ? payload.time : "12:00";
      if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        const [y, m, d] = date.split("-").map(Number);
        const [hh, mm] = /^\d{1,2}:\d{2}$/.test(time) ? time.split(":").map(Number) : [12, 0];
        const nextIso = fromWib(y, m - 1, d, Math.min(23, Math.max(0, hh)), Math.min(59, Math.max(0, mm))).toISOString();
        nextTxs = nextTxs.map((t) => (t.id === payload.txId ? { ...t, createdAt: nextIso, timeKnown: true } : t));
      }
    } else if (action === "record_mid_audit") {
      nextProf.lastAuditAt = new Date().toISOString();
    } else if (action === "transfer_wallet") {
      const amt = Number(payload.amount) || 0;
      nextProf.wallets = wallets.map((w) => {
        if (w.id === payload.fromWalletId) return { ...w, balance: w.balance - amt };
        if (w.id === payload.toWalletId) return { ...w, balance: w.balance + amt };
        return w;
      });
    } else if (action === "audit_apply") {
      const map = new Map(((payload.items as Array<{ walletId: string; actual: number }>) || []).map((i) => [i.walletId, i.actual]));
      nextProf.wallets = wallets.map((w) => (map.has(w.id) ? { ...w, balance: map.get(w.id)! } : w));
    } else if (action === "update_pots") {
      nextProf.savingsPots = payload.pots;
    } else if (action === "add_to_pot") {
      const amt = Number(payload.amount) || 0;
      nextProf.savingsPots = ov.savingsPots.map((p) => (p.id === payload.potId ? { ...p, saved: p.saved + amt } : p));
    } else if (action === "add_debt") {
      const entry: DiabloDebt = {
        id: `debt_${Date.now()}`,
        type: payload.type === "piutang" ? "piutang" : "utang",
        person: String(payload.person || "Anonim"),
        amount: payload.amount ? Number(payload.amount) : null,
        note: String(payload.note || ""),
        status: "open",
        createdAt: new Date().toISOString(),
      };
      nextProf.debts = [entry, ...ov.debts];
    } else if (action === "settle_debt") {
      nextProf.debts = ov.debts.map((d) =>
        d.id === payload.debtId ? { ...d, status: "paid", paidAt: new Date().toISOString() } : d
      );
    } else if (action === "delete_debt") {
      nextProf.debts = ov.debts.filter((d) => d.id !== payload.debtId);
    } else if (action === "adjust_debt") {
      const d = Number(payload.delta) || 0;
      nextProf.debts = ov.debts.map((it) =>
        it.id === payload.debtId ? { ...it, amount: Math.max(0, (Number(it.amount) || 0) + d) } : it
      );
    } else if (action === "update_profile") {
      const patch = (payload.profile || {}) as Record<string, unknown>;
      Object.assign(nextProf, patch);
    } else if (action === "save_payday_plan") {
      nextProf.paydayPlan = payload.items;
    }

    setOv(
      buildFinanceOverview({
        isDemo: true,
        profile: nextProf,
        transactions: nextTxs,
        now: new Date(ov.referenceIso),
      })
    );
  }

  async function executeMutation(
    actionKey: string,
    payload: Record<string, unknown>,
    demoMsg: string
  ): Promise<boolean> {
    setBusyActionId(actionKey);
    try {
      if (ov.isDemo) {
        applyDemoMutation(payload);
        const msg = `Demo: ${demoMsg}`;
        setNotice(msg);
        showCielToast(msg);
        return true;
      }
      const res = await fetch("/api/finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        isDemo?: boolean;
        reply?: string;
        overview?: FinanceOverview;
        error?: string;
      };
      if (res.ok && json.overview) {
        setOv(json.overview);
        const msg = json.reply || demoMsg;
        setNotice(msg);
        showCielToast({ message: msg, tone: json.ok === false ? "amber" : "sage" });
        return json.ok !== false;
      }
      if (res.status === 401) {
        applyDemoMutation(payload);
        const msg = `Demo: ${demoMsg}`;
        setNotice(msg);
        showCielToast(msg);
        return true;
      }
      const errMsg = json.error || json.reply || "Gagal memperbarui data.";
      setNotice(errMsg);
      showCielToast({ message: errMsg, tone: "coral" });
      return false;
    } catch {
      const errMsg = "Koneksi gagal. Coba lagi.";
      setNotice(errMsg);
      showCielToast({ message: errMsg, tone: "coral" });
      return false;
    } finally {
      setBusyActionId(null);
    }
  }

  async function handleQuickSubmit(e: React.FormEvent) {
    e.preventDefault();
    const clean = quickText.trim();
    if (!clean || quickSubmitting) return;
    setQuickSubmitting(true);
    setQuickError("");

    const applyDemoTx = () => {
      const parsed = parseFinanceQuickText(clean, ov.wallets, quickWalletId);
      if (!parsed) {
        setQuickError("Nominal tidak terbaca (contoh: 'kopi 22k via ShopeePay').");
        return false;
      }
      const newTx: DiabloTransaction = {
        id: `demo_${Date.now()}`,
        type: parsed.type,
        amount: parsed.amount,
        item: parsed.item,
        category: parsed.category,
        intent: parsed.intent,
        walletId: parsed.walletId,
        walletName: parsed.walletName,
        paymentMethod: parsed.walletName,
        notes: "",
        source: "web",
        timeKnown: true,
        createdAt: new Date().toISOString(),
      };
      const nextWallets = ov.wallets.map((w) => {
        if (w.id !== parsed.walletId) return w;
        return { ...w, balance: w.balance + (parsed.type === "income" ? parsed.amount : -parsed.amount) };
      });
      setOv(
        buildFinanceOverview({
          isDemo: true,
          profile: {
            ownerName: ov.ownerName,
            monthlyIncome: ov.monthlyIncome,
            paydayDate: ov.paydayDate,
            wallets: nextWallets,
            fixedCosts: ov.fixedCosts,
            debts: ov.debts,
            savingsPots: ov.savingsPots,
            installments: ov.installments,
            wishlists: ov.wishlists,
            paydayPlan: ov.paydayPlan,
            paydayChecklist: ov.paydayChecklist,
            agent: ov.agent,
          },
          transactions: [newTx, ...ov.transactions],
          now: new Date(ov.referenceIso),
        })
      );
      const msg = `Demo: ${parsed.item} (${parsed.walletName}) dicatat.`;
      setNotice(msg);
      showCielToast(msg);
      return true;
    };

    try {
      if (ov.isDemo) {
        if (applyDemoTx()) {
          setQuickText("");
          setQuickWalletId("");
          setQuickModalOpen(false);
        }
        return;
      }

      const res = await fetch("/api/finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "log_transaction",
          text: clean,
          ...(quickWalletId ? { walletId: quickWalletId } : {}),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        reply?: string;
        anomaly?: unknown;
        overview?: FinanceOverview;
        error?: string;
      };
      if (res.ok && json.overview) {
        if (json.ok === false) {
          setQuickError(json.reply || "Nominal tidak terdeteksi.");
          return;
        }
        setOv(json.overview);
        const msg = json.reply || "Transaksi dicatat.";
        setNotice(msg);
        showCielToast({ message: msg, tone: json.anomaly ? "amber" : "sage" });
        setQuickText("");
        setQuickWalletId("");
        setQuickModalOpen(false);
        return;
      }
      if (res.status === 401 && applyDemoTx()) {
        setQuickText("");
        setQuickWalletId("");
        setQuickModalOpen(false);
        return;
      }
      setQuickError(json.error || json.reply || "Gagal mencatat transaksi.");
    } catch {
      setQuickError("Koneksi gagal. Periksa jaringan lalu coba lagi.");
    } finally {
      setQuickSubmitting(false);
    }
  }

  const activeUnlockedWallets = (ov.wallets || []).filter((w) => !w.locked);

  return (
    <CielShell initialTheme={initialTheme} isDemo={ov.isDemo}>
      <div className="w-full max-w-[1440px] mx-auto pt-1 pb-24 md:pb-6 space-y-4">
        {/* Finance Top Header — single-row command bar on desktop, 2-row scroll tabs on mobile */}
        <header className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] px-3.5 py-2.5 lg:px-4 lg:py-2.5 space-y-2.5 lg:space-y-0 lg:flex lg:items-center lg:justify-between lg:gap-4">
          <div className="flex items-center justify-between gap-2 lg:flex-1 lg:min-w-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <AgentBadge name={ov.agent.name} />
              <div className="min-w-0">
                <div className="text-sm font-bold text-[var(--text-primary)] leading-tight truncate">
                  {ov.agent.name} Finance
                </div>
                <div className="text-[11px] text-[var(--text-muted)] truncate">
                  {ov.ownerName} · {ov.cycle?.rangeLabel || ov.cycleLabel}
                </div>
              </div>
            </div>

            {/* Mobile/Tablet Actions */}
            <div className="flex lg:hidden items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setQuickError("");
                  setQuickModalOpen(true);
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-semibold cursor-pointer hover:opacity-90 active:scale-[0.98]"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Catat</span>
              </button>

              {!ov.isDemo ? (
                <button
                  type="button"
                  onClick={() => reloadLive(false)}
                  title="Sinkronkan ulang dari Neon DB"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--sage)] cursor-pointer hover:border-[var(--border-default)]"
                >
                  <RefreshCw className={`w-3 h-3 ${syncing ? "animate-spin" : ""}`} aria-hidden="true" />
                  <span className="hidden sm:inline">Live Sync</span>
                </button>
              ) : (
                <span className="px-2.5 py-1 rounded-xl bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[11px] font-semibold text-[var(--amber)]">
                  Demo
                </span>
              )}
            </div>
          </div>

          {/* Desktop Inline Segmented Nav */}
          <nav
            aria-label="Navigasi Finance Desktop"
            className="hidden lg:inline-flex items-center gap-1 p-1 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] shrink-0"
          >
            {NAV_TABS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? "bg-[var(--surface)] text-[var(--amber)] border border-[var(--amber-border)] shadow-xs"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Desktop Right Actions */}
          <div className="hidden lg:flex items-center justify-end gap-2 lg:flex-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setQuickError("");
                setQuickModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-semibold cursor-pointer hover:opacity-90 active:scale-[0.98] transition-all"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Catat</span>
            </button>

            {!ov.isDemo ? (
              <button
                type="button"
                onClick={() => reloadLive(false)}
                title="Sinkronkan ulang dari Neon DB"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--sage)] cursor-pointer hover:border-[var(--border-default)] transition-colors"
              >
                <RefreshCw className={`w-3 h-3 ${syncing ? "animate-spin" : ""}`} aria-hidden="true" />
                <span>Live Sync</span>
              </button>
            ) : (
              <span className="px-2.5 py-1 rounded-xl bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[11px] font-semibold text-[var(--amber)]">
                Demo
              </span>
            )}
          </div>

          {/* Mobile/Tablet Scroll Tabs */}
          <ScrollTabs
            role="navigation"
            ariaLabel="Navigasi Finance"
            fadeColor="var(--surface)"
            wrapperClassName="lg:hidden pt-1 border-t border-[var(--border-subtle)]"
            className="gap-1.5"
          >
            {NAV_TABS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                    active
                      ? "bg-[var(--amber-tint)] text-[var(--amber)] border border-[var(--amber-border)]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </ScrollTabs>
        </header>

        {notice && (
          <div className="px-3.5 py-2 rounded-xl bg-[var(--amber-tint)] border border-[var(--amber-border)] text-xs text-[var(--text-primary)] flex items-center justify-between gap-2">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice("")}
              className="text-[11px] font-semibold text-[var(--amber)] hover:underline shrink-0 cursor-pointer"
            >
              Tutup
            </button>
          </div>
        )}

        {tab === "beranda" && (
          <BerandaTab
            ov={ov}
            busyActionId={busyActionId}
            onNavigate={handleNavigate}
            onOpenQuickLog={(wId) => {
              setQuickWalletId(wId || "");
              setQuickError("");
              setQuickModalOpen(true);
            }}
            onToggleIntent={(txId) =>
              void executeMutation(txId, { action: "toggle_intent", txId }, "Status transaksi diubah.")
            }
            onDeleteTx={(txId) => {
              if (!confirm("Hapus transaksi ini? Saldo dompet terkait akan disesuaikan otomatis.")) return;
              void executeMutation(txId, { action: "delete_tx", txId }, "Transaksi dihapus.");
            }}
          />
        )}

        {tab === "tabungan" && (
          <TabunganTab
            ov={ov}
            subTab={tabunganSubTab}
            onSubTabChange={setTabunganSubTab}
            busy={busyActionId === "tabungan"}
            onNavigate={handleNavigate}
            onMutate={(payload, demoMsg) => executeMutation("tabungan", payload, demoMsg)}
          />
        )}

        {tab === "riwayat" && (
          <RiwayatTab
            ov={ov}
            filterWallet={riwayatWalletFilter}
            filterPeriod={riwayatPeriodFilter}
            onFilterWalletChange={setRiwayatWalletFilter}
            onFilterPeriodChange={setRiwayatPeriodFilter}
            busyTxId={busyActionId}
            onNavigate={handleNavigate}
            onOpenQuickLog={(wId) => {
              setQuickWalletId(wId || "");
              setQuickError("");
              setQuickModalOpen(true);
            }}
            onToggleIntent={(txId) =>
              void executeMutation(txId, { action: "toggle_intent", txId }, "Status transaksi diubah.")
            }
            onChangeWallet={(txId, walletId) =>
              void executeMutation(txId, { action: "change_wallet", txId, walletId }, "Sumber dana transaksi dipindah.")
            }
            onDeleteTx={(txId) => {
              if (!confirm("Hapus catatan transaksi ini? Saldo dompet terkait akan disesuaikan otomatis.")) return;
              void executeMutation(txId, { action: "delete_tx", txId }, "Transaksi dihapus.");
            }}
            onMoveDate={(txId, date, time) => {
              void executeMutation(
                `move_${txId}`,
                { action: "move_tx_date", txId, date, time },
                "Waktu transaksi dipindah."
              );
            }}
          />
        )}

        {tab === "laporan" && (
          <LaporanTab
            ov={ov}
            initialPeriodKey={laporanPeriodKey}
            onNavigate={handleNavigate}
            onDeleteTx={(txId) => {
              if (!confirm("Hapus transaksi duplikat ini? Saldo dompet terkait akan disesuaikan otomatis.")) return;
              void executeMutation(txId, { action: "delete_tx", txId }, "Duplikat dihapus.");
            }}
            onRecordMidAudit={() => {
              void executeMutation("record_mid_audit", { action: "record_mid_audit" }, "Snapshot Mid-Month Audit tersimpan.");
            }}
          />
        )}

        {tab === "atur" && (
          <AturTab
            ov={ov}
            busy={busyActionId === "atur"}
            onSaveProfile={(patch) =>
              executeMutation("atur", { action: "update_profile", profile: patch }, "Pengaturan pundi-pundi dan agen disimpan.")
            }
          />
        )}
      </div>

      {/* Quick Log Modal (Ctrl+Enter + Wallet Picker) */}
      <FinanceModal
        isOpen={quickModalOpen}
        onClose={() => {
          setQuickModalOpen(false);
          setQuickError("");
        }}
        title="Catat Transaksi Cepat"
        subtitle={`Tulis bebas seperti chat ke ${ov.agent.name}. Otomatis bedakan masuk, keluar, dan kategori.`}
      >
        {quickError && (
          <div className="p-2.5 rounded-xl bg-[var(--coral-tint)] border border-[var(--coral-border)] text-[var(--coral)] text-xs">
            {quickError}
          </div>
        )}
        <form onSubmit={handleQuickSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="quick-log-input" className="block text-xs text-[var(--text-muted)] mb-1">
              Nominal dan keterangan
            </label>
            <textarea
              id="quick-log-input"
              autoFocus
              rows={3}
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              onKeyDown={(e) => {
                if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                  e.preventDefault();
                  void handleQuickSubmit(e);
                }
              }}
              placeholder={"Contoh keluar: makan siang 25k pakai ShopeePay\nContoh masuk: refund talangan 150rb masuk BNI"}
              className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-sm focus:outline-none focus:border-[var(--amber)] resize-none"
            />
            <p className="text-[11px] text-[var(--text-muted)] mt-1">Tekan Ctrl+Enter untuk simpan cepat.</p>
          </div>

          {activeUnlockedWallets.length > 0 && (
            <div>
              <span className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] mb-1.5">
                <Wallet className="w-3.5 h-3.5 text-[var(--amber)]" aria-hidden="true" />
                <span>Sumber / Tujuan Dana</span>
              </span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setQuickWalletId("")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer ${
                    quickWalletId === ""
                      ? "bg-[var(--amber-tint)] text-[var(--amber)] border-[var(--amber-border)]"
                      : "bg-[var(--inset)] text-[var(--text-muted)] border-[var(--border-subtle)]"
                  }`}
                >
                  Auto / Default
                </button>
                {activeUnlockedWallets.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setQuickWalletId(w.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer ${
                      quickWalletId === w.id
                        ? "bg-[var(--amber-tint)] text-[var(--amber)] border-[var(--amber-border)]"
                        : "bg-[var(--inset)] text-[var(--text-muted)] border-[var(--border-subtle)]"
                    }`}
                  >
                    {w.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setQuickModalOpen(false)}
              disabled={quickSubmitting}
              className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={quickSubmitting || !quickText.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{quickSubmitting ? "Mencatat..." : "Simpan Catatan"}</span>
            </button>
          </div>
        </form>
      </FinanceModal>
    </CielShell>
  );
}
