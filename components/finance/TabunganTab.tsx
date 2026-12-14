"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Bell,
  Check,
  CheckCircle,
  ChevronRight,
  Clock,
  CreditCard,
  ExternalLink,
  ListChecks,
  Lock,
  Pencil,
  PiggyBank,
  Plus,
  Receipt,
  Scale,
  Search,
  ShoppingBag,
  Terminal,
  Trash2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { PaceRing } from "../PaceRing";
import { ScrollTabs } from "../ScrollTabs";
import { FinanceModal, formatRp } from "./FinanceUi";
import {
  formatShortDate,
  resolveUserCall,
  type DiabloDebt,
  type DiabloInstallment,
  type DiabloPaydayPlanItem,
  type DiabloWishlist,
  type FinanceOverview,
  type UpcomingBillItem,
} from "@/lib/finance";

export type TabunganSubTab = "dompet" | "gajian" | "tagihan" | "cicilan" | "wishlist";

interface TabunganTabProps {
  ov: FinanceOverview;
  subTab: TabunganSubTab;
  onSubTabChange: (t: TabunganSubTab) => void;
  busy: boolean;
  onNavigate: (
    tab: "beranda" | "tabungan" | "riwayat" | "laporan" | "atur",
    opts?: { walletId?: string; periodKey?: string; anchorId?: string }
  ) => void;
  onMutate: (payload: Record<string, unknown>, demoMsg: string) => Promise<boolean>;
}

export function TabunganTab({
  ov,
  subTab,
  onSubTabChange,
  busy,
  onNavigate,
  onMutate,
}: TabunganTabProps) {
  const refNow = useMemo(() => new Date(ov.referenceIso), [ov.referenceIso]);
  const userCall = resolveUserCall(ov.agent, ov.ownerName);

  const wallets = ov.wallets || [];
  const pots = ov.savingsPots || [];
  const paydayChecklist = ov.paydayChecklistComputed;
  const wishlists = ov.wishlists || [];
  const plannedWishlists = wishlists.filter((w) => w.status !== "bought");
  const boughtWishlists = wishlists
    .filter((w) => w.status === "bought")
    .sort((a, b) => new Date(b.boughtAt || b.createdAt || 0).getTime() - new Date(a.boughtAt || a.createdAt || 0).getTime());
  const totalWishlistPlanned = plannedWishlists.reduce((a, w) => a + (Number(w.price) || 0), 0);
  const upcomingBills = ov.reminders?.upcomingBills || [];
  const allDebts = ov.debts || [];
  const openDebts = (ov.reminders?.openDebts || allDebts).filter((d) => d.status !== "paid") as Array<
    DiabloDebt & { ageDays?: number; isSnoozed?: boolean }
  >;
  const paidDebts = allDebts
    .filter((d) => d.status === "paid")
    .sort((a, b) => new Date(b.paidAt || b.createdAt || 0).getTime() - new Date(a.paidAt || a.createdAt || 0).getTime());
  const utangList = openDebts.filter((d) => d.type === "utang");
  const piutangList = openDebts.filter((d) => d.type === "piutang");
  const paidUtangList = paidDebts.filter((d) => d.type === "utang");
  const paidPiutangList = paidDebts.filter((d) => d.type === "piutang");

  // Search & filter state
  const [debtTab, setDebtTab] = useState<"open" | "paid">("open");
  const [debtSearch, setDebtSearch] = useState("");
  const [debtFilterType, setDebtFilterType] = useState<"ALL" | "utang" | "piutang">("ALL");
  const [instTab, setInstTab] = useState<"active" | "paid">("active");
  const [instSearch, setInstSearch] = useState("");
  const [wishlistTab, setWishlistTab] = useState<"planned" | "bought">("planned");
  const [wishSearch, setWishSearch] = useState("");
  const [wishPriorityFilter, setWishPriorityFilter] = useState("ALL");

  // Modals state
  const [isAddPotOpen, setIsAddPotOpen] = useState(false);
  const [newPotName, setNewPotName] = useState("");
  const [newPotTarget, setNewPotTarget] = useState("");
  const [newPotSaved, setNewPotSaved] = useState("");
  const [newPotMonthly, setNewPotMonthly] = useState("");

  const [topUpPotId, setTopUpPotId] = useState<string | null>(null);
  const [topUpAmount, setTopUpAmount] = useState("");

  const [transferOpen, setTransferOpen] = useState(false);
  const [trFrom, setTrFrom] = useState("");
  const [trTo, setTrTo] = useState("");
  const [trAmount, setTrAmount] = useState("");

  const [auditOpen, setAuditOpen] = useState(false);
  const [auditInputs, setAuditInputs] = useState<Record<string, string>>({});

  const [payBillTarget, setPayBillTarget] = useState<UpcomingBillItem | null>(null);
  const [payBillWalletId, setPayBillWalletId] = useState("bni");
  const [payBillAmount, setPayBillAmount] = useState("");

  const [debtModalOpen, setDebtModalOpen] = useState(false);
  const [debtType, setDebtType] = useState<"utang" | "piutang">("piutang");
  const [debtPerson, setDebtPerson] = useState("");
  const [debtAmount, setDebtAmount] = useState("");
  const [debtNote, setDebtNote] = useState("");

  const [settleTarget, setSettleTarget] = useState<DiabloDebt | null>(null);
  const [settleWalletId, setSettleWalletId] = useState("bni");
  const [settleAmount, setSettleAmount] = useState("");

  const [adjustTarget, setAdjustTarget] = useState<DiabloDebt | null>(null);
  const [adjustMode, setAdjustMode] = useState<"sub" | "add">("sub");
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustReason, setAdjustReason] = useState("");

  const [instModalOpen, setInstModalOpen] = useState(false);
  const [editingInst, setEditingInst] = useState<DiabloInstallment | null>(null);
  const [instPerson, setInstPerson] = useState("");
  const [instLabel, setInstLabel] = useState("");
  const [instTotal, setInstTotal] = useState("");
  const [instMonthly, setInstMonthly] = useState("");
  const [instDueDay, setInstDueDay] = useState("27");
  const [instTargetWalletId, setInstTargetWalletId] = useState("saqu_utama");
  const [instNote, setInstNote] = useState("");
  const [payInstTarget, setPayInstTarget] = useState<DiabloInstallment | null>(null);
  const [payInstAmount, setPayInstAmount] = useState("");
  const [payInstWalletId, setPayInstWalletId] = useState("saqu_utama");
  const [payInstNote, setPayInstNote] = useState("");
  const [payInstLogTx, setPayInstLogTx] = useState(true);

  const [wishModalOpen, setWishModalOpen] = useState(false);
  const [editingWish, setEditingWish] = useState<DiabloWishlist | null>(null);
  const [wishName, setWishName] = useState("");
  const [wishPrice, setWishPrice] = useState("");
  const [wishSaved, setWishSaved] = useState("");
  const [wishUrl, setWishUrl] = useState("");
  const [wishPriority, setWishPriority] = useState("medium");
  const [wishNote, setWishNote] = useState("");
  const [buyWishTarget, setBuyWishTarget] = useState<DiabloWishlist | null>(null);
  const [buyWishWalletId, setBuyWishWalletId] = useState("bni");
  const [buyWishAmount, setBuyWishAmount] = useState("");
  const [buyWishLogTx, setBuyWishLogTx] = useState(true);

  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [planDraft, setPlanDraft] = useState<DiabloPaydayPlanItem[]>([]);

  // Filtering
  const debtQ = debtSearch.trim().toLowerCase();
  const matchesDebt = (d: DiabloDebt) => {
    if (!debtQ) return true;
    const wName = d.targetWalletId
      ? wallets.find((w) => w.id === d.targetWalletId)?.name || d.targetWalletId
      : "";
    return `${d.person || ""} ${d.note || ""} ${wName}`.toLowerCase().includes(debtQ);
  };
  const filteredUtangList = utangList.filter(matchesDebt);
  const filteredPiutangList = piutangList.filter(matchesDebt);
  const filteredPaidUtangList = paidUtangList.filter(matchesDebt);
  const filteredPaidPiutangList = paidPiutangList.filter(matchesDebt);
  const hasDebtFilter = Boolean(debtQ) || debtFilterType !== "ALL";

  const activeInstallments =
    ov.reminders?.upcomingInstallments?.length
      ? ov.reminders.upcomingInstallments
      : ov.installments.filter((it) => it.status !== "paid");
  const paidInstallments = ov.installments
    .filter((it) => it.status === "paid")
    .sort((a, b) => new Date(b.paidAt || b.createdAt || 0).getTime() - new Date(a.paidAt || a.createdAt || 0).getTime());
  const instQ = instSearch.trim().toLowerCase();
  const matchesInst = (inst: DiabloInstallment) => {
    if (!instQ) return true;
    const wName = inst.targetWalletId
      ? wallets.find((w) => w.id === inst.targetWalletId)?.name || inst.targetWalletId
      : "";
    return `${inst.label || ""} ${inst.person || ""} ${inst.note || ""} ${wName}`
      .toLowerCase()
      .includes(instQ);
  };
  const filteredActiveInstallments = activeInstallments.filter(matchesInst);
  const filteredPaidInstallments = paidInstallments.filter(matchesInst);
  const totalInstallmentRemaining = activeInstallments.reduce(
    (a, it) => a + Math.max(0, (Number(it.totalAmount) || 0) - (Number(it.paidAmount) || 0)),
    0
  );

  const wishQ = wishSearch.trim().toLowerCase();
  const matchesWish = (w: DiabloWishlist) =>
    !wishQ || `${w.name || ""} ${w.note || ""}`.toLowerCase().includes(wishQ);
  const filteredPlannedWishlists = plannedWishlists.filter(
    (w) => matchesWish(w) && (wishPriorityFilter === "ALL" || (w.priority || "medium") === wishPriorityFilter)
  );
  const filteredBoughtWishlists = boughtWishlists.filter(matchesWish);
  const hasWishFilter = Boolean(wishQ) || (wishlistTab === "planned" && wishPriorityFilter !== "ALL");

  const simplifiableGroups = useMemo(() => {
    const map = new Map<string, DiabloDebt[]>();
    for (const d of openDebts) {
      if (d.amount === null || Number(d.amount) <= 0) continue;
      const key = String(d.person || "").toLowerCase().trim();
      if (!key) continue;
      const arr = map.get(key) || [];
      arr.push(d);
      map.set(key, arr);
    }
    const groups: Array<{
      person: string;
      piutangTotal: number;
      utangTotal: number;
      hasBoth: boolean;
      net: number;
      count: number;
    }> = [];
    for (const items of map.values()) {
      const piutangTotal = items.filter((d) => d.type === "piutang").reduce((a, d) => a + Number(d.amount), 0);
      const utangTotal = items.filter((d) => d.type === "utang").reduce((a, d) => a + Number(d.amount), 0);
      const hasBoth = piutangTotal > 0 && utangTotal > 0;
      if (!hasBoth && items.length <= 1) continue;
      groups.push({
        person: items[0].person,
        piutangTotal,
        utangTotal,
        hasBoth,
        net: piutangTotal - utangTotal,
        count: items.length,
      });
    }
    return groups;
  }, [openDebts]);

  const totalSaved = pots.reduce((acc, p) => acc + (Number(p.saved) || 0), 0);
  const totalTarget = pots.reduce((acc, p) => acc + (Number(p.target) || 0), 0);
  const totalProgress = totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0;

  const pendingPaydayCount = Math.max(
    0,
    (paydayChecklist?.totalCount || 0) - (paydayChecklist?.doneCount || 0)
  );
  const unpaidBillsCount = upcomingBills.filter(
    (b) => b.amount > 0 && !b.paidInCurrentCycle && b.urgency !== "INACTIVE"
  ).length;
  const attentionCount = openDebts.length + activeInstallments.length + pendingPaydayCount;

  const auditDiffTotal = wallets
    .filter((w) => !w.locked)
    .reduce((acc, w) => acc + ((Number(auditInputs[w.id]) || 0) - (Number(w.balance) || 0)), 0);

  const sectionTabs: Array<{
    key: TabunganSubTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge: string | number | null;
  }> = [
    { key: "dompet", label: "Dompet & Pos", icon: Wallet, badge: wallets.length + pots.length },
    {
      key: "gajian",
      label: "Checklist Bagi Gaji",
      icon: ListChecks,
      badge:
        paydayChecklist?.totalCount > 0
          ? `${paydayChecklist.doneCount}/${paydayChecklist.totalCount}`
          : null,
    },
    {
      key: "tagihan",
      label: "Tagihan & Utang",
      icon: Receipt,
      badge: unpaidBillsCount + openDebts.length > 0 ? unpaidBillsCount + openDebts.length : null,
    },
    {
      key: "cicilan",
      label: "Piutang Cicilan",
      icon: Clock,
      badge: activeInstallments.length > 0 ? activeInstallments.length : null,
    },
    {
      key: "wishlist",
      label: "Wishlist Belanja",
      icon: ShoppingBag,
      badge: plannedWishlists.length > 0 ? plannedWishlists.length : null,
    },
  ];

  function openAuditModal() {
    const init: Record<string, string> = {};
    for (const w of wallets.filter((x) => !x.locked)) {
      init[w.id] = String(w.balance);
    }
    setAuditInputs(init);
    setAuditOpen(true);
  }

  function openPlanModal() {
    const existing = ov.paydayPlan || [];
    setPlanDraft(
      existing.length > 0
        ? existing.map((x) => ({ ...x }))
        : [
            {
              id: `pd_${Date.now()}`,
              label: "Tabungan Rutin",
              type: "transfer",
              amount: 1000000,
              fromWalletId: wallets.find((w) => w.role === "daily")?.id || "bni",
              toWalletId: wallets.find((w) => w.role === "saving")?.id || "saqu",
              billId: "",
              note: "",
            },
          ]
    );
    setPlanModalOpen(true);
  }

  return (
    <div className="space-y-4">
      {/* Header + Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-primary)]">Pos Tabungan Fleksibel</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Dompet, alokasi gajian, tagihan, utang, dan target tabungan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {wallets.length > 0 && (
            <button
              type="button"
              onClick={openAuditModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--surface)] hover:bg-[var(--elevated)] text-[var(--text-primary)] font-semibold text-xs border border-[var(--border-default)] cursor-pointer"
            >
              <Scale className="w-3.5 h-3.5 text-[var(--amber)]" aria-hidden="true" />
              <span>Audit Saldo</span>
            </button>
          )}
          {wallets.length >= 2 && (
            <button
              type="button"
              onClick={() => {
                setTrFrom(wallets[0]?.id || "");
                setTrTo(wallets[1]?.id || "");
                setTransferOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--surface)] hover:bg-[var(--elevated)] text-[var(--text-primary)] font-semibold text-xs border border-[var(--border-default)] cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-[var(--amber)]" aria-hidden="true" />
              <span>Pindah Dana</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsAddPotOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] font-semibold text-xs cursor-pointer hover:opacity-90"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tambah Pos</span>
          </button>
        </div>
      </div>

      {/* Summary Vault */}
      <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[var(--border-subtle)]">
        <div className="pb-3 md:pb-0 md:pr-5 flex flex-col justify-center">
          <span className="text-[11px] text-[var(--text-muted)] block">Aset Bersih</span>
          <strong className="text-lg font-bold font-mono tabular-nums text-[var(--sage)] mt-0.5 block">
            {formatRp(ov.walletSummary?.netWorthTotal ?? ov.netAssets)}
          </strong>
          <span className="text-[11px] text-[var(--text-muted)] mt-0.5 block">
            {wallets.length} sumber dana tercatat
          </span>
        </div>

        <div className="py-3 md:py-0 md:px-5 flex items-center justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <span className="text-[11px] text-[var(--text-muted)] block">Pos Tabungan</span>
            <div className="text-base font-bold font-mono tabular-nums text-[var(--text-primary)]">
              {formatRp(totalSaved)}
            </div>
            <span className="text-[11px] text-[var(--text-muted)] block font-mono tabular-nums">
              Target: {formatRp(totalTarget)}
            </span>
          </div>
          <PaceRing
            size={56}
            ratio={Math.max(0, Math.min(1, totalProgress / 100))}
            valueLabel={`${totalProgress}%`}
          />
        </div>

        <div className="pt-3 md:pt-0 md:pl-5 flex flex-col justify-center">
          <span className="text-[11px] text-[var(--text-muted)] block">Perlu Perhatian</span>
          <strong className="text-lg font-bold font-mono tabular-nums text-[var(--text-primary)] mt-0.5 block">
            {attentionCount} item
          </strong>
          <span className="text-[11px] text-[var(--text-muted)] mt-0.5 block">
            {openDebts.length} utang/piutang · {activeInstallments.length} cicilan · {pendingPaydayCount} gajian
          </span>
        </div>
      </section>

      {/* 5-Tab Workspace Navigation Bar */}
      <ScrollTabs
        role="tablist"
        ariaLabel="Bagian tabungan dan kewajiban"
        fadeColor="var(--inset)"
        wrapperClassName="bg-[var(--inset)] px-1.5 py-0.5 rounded-2xl border border-[var(--border-subtle)]"
        className="gap-1.5"
      >
        {sectionTabs.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSubTabChange(t.key)}
              className={`min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                active
                  ? "bg-[var(--surface)] text-[var(--text-primary)] border border-[var(--amber-border)] shadow-xs"
                  : "text-[var(--text-muted)] hover:text-[var(--text-primary)] border border-transparent"
              }`}
            >
              <Icon
                className={`w-3.5 h-3.5 shrink-0 ${active ? "text-[var(--amber)]" : "text-[var(--text-muted)]"}`}
              />
              <span>{t.label}</span>
              {t.badge !== null && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[11px] font-mono tabular-nums ${
                    active ? "bg-[var(--amber-tint)] text-[var(--amber)]" : "bg-[var(--track-bg)] text-[var(--text-muted)]"
                  }`}
                >
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </ScrollTabs>

      {/* TAB 1: DOMPET & POS */}
      {subTab === "dompet" && (
        <div className="space-y-4">
          {wallets.length > 0 && (
            <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-[var(--amber)]" aria-hidden="true" />
                  <span>Sumber Dana &amp; PayLater</span>
                </h2>
                <span className="text-xs font-mono tabular-nums text-[var(--sage)] font-semibold">
                  Bersih: {formatRp(ov.walletSummary?.netWorthTotal ?? ov.netAssets)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {wallets.map((w) => {
                  const isLocked = Boolean(w.locked || w.role === "emergency");
                  const isCredit = w.role === "credit";
                  const hasDebt = isCredit && w.balance < 0;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => onNavigate("riwayat", { walletId: w.id })}
                      className={`text-left p-3 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] hover:border-[var(--border-default)] flex items-center justify-between gap-2 group cursor-pointer ${
                        hasDebt ? "border-t-2 border-t-[var(--coral)]" : ""
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-xs font-semibold text-[var(--text-primary)] truncate" title={w.name}>
                            {w.name}
                          </span>
                          {isLocked && <Lock className="w-3 h-3 text-[var(--amber)] shrink-0" aria-hidden="true" />}
                          {isCredit && <CreditCard className="w-3 h-3 text-[var(--coral)] shrink-0" aria-hidden="true" />}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                          {isLocked
                            ? "Dana Darurat (Terkunci)"
                            : isCredit
                              ? hasDebt
                                ? "Tagihan Berjalan"
                                : "PayLater (Lunas)"
                              : w.role === "daily"
                                ? "Dana Harian"
                                : "Simpanan"}
                        </div>
                      </div>
                      <div className="text-right flex items-center gap-1 shrink-0">
                        <span
                          className={`text-sm font-bold font-mono tabular-nums whitespace-nowrap ${
                            hasDebt ? "text-[var(--coral)]" : isLocked ? "text-[var(--amber)]" : "text-[var(--sage)]"
                          }`}
                        >
                          {formatRp(w.balance)}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <PiggyBank className="w-4 h-4 text-[var(--sage)]" aria-hidden="true" />
                <span>Target Pos Tabungan ({pots.length})</span>
              </h2>
              <button
                type="button"
                onClick={() => setIsAddPotOpen(true)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--inset)] hover:bg-[var(--elevated)] text-[var(--text-primary)] border border-[var(--border-default)] text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[var(--amber)]" aria-hidden="true" />
                <span>Tambah Pos</span>
              </button>
            </div>

            {pots.length === 0 ? (
              <div className="py-8 text-center space-y-3">
                <p className="text-xs text-[var(--text-muted)]">
                  Belum ada pos tabungan khusus. Buat target terpisah untuk dana darurat atau rencana pembelian.
                </p>
                <button
                  type="button"
                  onClick={() => setIsAddPotOpen(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] font-semibold text-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tambah Pos Sekarang</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {pots.map((pot) => {
                  const target = Number(pot.target) || 0;
                  const saved = Number(pot.saved) || 0;
                  const pct = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;

                  return (
                    <div
                      key={pot.id}
                      className="p-3.5 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] space-y-3 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-semibold text-[var(--text-primary)] text-sm">{pot.name}</h3>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!confirm("Hapus pos tabungan ini?")) return;
                              await onMutate(
                                { action: "update_pots", pots: pots.filter((p) => p.id !== pot.id) },
                                `Pos "${pot.name}" dihapus.`
                              );
                            }}
                            aria-label={`Hapus pos ${pot.name}`}
                            className="text-[var(--text-muted)] hover:text-[var(--coral)] p-1 rounded-lg hover:bg-[var(--coral-tint)] transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <div className="mt-2.5 flex items-baseline justify-between text-xs">
                          <span className="text-base font-bold font-mono tabular-nums text-[var(--sage)]">
                            {formatRp(saved)}
                          </span>
                          <span className="text-[var(--text-muted)] text-[11px] font-mono tabular-nums">
                            Target: {formatRp(target)}
                          </span>
                        </div>
                        <div className="mt-1.5 w-full h-1.5 bg-[var(--track-bg)] rounded-full overflow-hidden">
                          <div className="h-full bg-[var(--amber)] rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                        <div className="mt-1 text-right text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
                          {pct}% tercapai
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setTopUpPotId(pot.id);
                          setTopUpAmount("");
                        }}
                        className="w-full py-1.5 px-3 rounded-xl bg-[var(--surface)] hover:bg-[var(--elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <TrendingUp className="w-3.5 h-3.5 text-[var(--amber)]" aria-hidden="true" />
                        <span>+ Isi Tabungan</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <div className="px-4 py-2.5 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <Terminal className="w-4 h-4 text-[var(--amber)] shrink-0" aria-hidden="true" />
            <span>
              Shortcut Telegram: <code className="font-mono text-[var(--text-primary)]">/reminder</code> cek tagihan,{" "}
              <code className="font-mono text-[var(--text-primary)]">/saldo</code> cek surplus, atau{" "}
              <code className="font-mono text-[var(--text-primary)]">audit bni 35k cash 273k</code>.
            </span>
          </div>
        </div>
      )}

      {/* TAB 2: CHECKLIST BAGI GAJI */}
      {subTab === "gajian" && (
        <section id="gajian" className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <ListChecks className="w-4 h-4 text-[var(--sage)]" aria-hidden="true" />
                <span>Alokasi Rutin Gajian</span>
                {paydayChecklist?.totalCount > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                      paydayChecklist.allDone
                        ? "bg-[var(--sage-tint)] text-[var(--sage)] border-[var(--sage-border)]"
                        : "bg-[var(--amber-tint)] text-[var(--amber)] border-[var(--amber-border)]"
                    }`}
                  >
                    {paydayChecklist.doneCount}/{paydayChecklist.totalCount} selesai
                  </span>
                )}
              </h2>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                Panduan transfer tiap gajian ({paydayChecklist?.periodShort || "Siklus Ini"} ·{" "}
                {paydayChecklist?.periodRange || "-"}). Centang agar saldo dompet otomatis berpindah.
              </p>
            </div>
            <button
              type="button"
              onClick={openPlanModal}
              className="px-3 py-1.5 rounded-xl bg-[var(--inset)] hover:bg-[var(--elevated)] text-[var(--text-primary)] border border-[var(--border-default)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-[var(--amber)]" aria-hidden="true" />
              <span>Atur Template</span>
            </button>
          </div>

          {!paydayChecklist || paydayChecklist.items.length === 0 ? (
            <div className="p-4 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] text-xs text-[var(--text-muted)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span>
                Belum ada template bagi gaji. Atur urutan transfer tabungan, kos, dan investasi tiap gajian.
              </span>
              <button
                type="button"
                onClick={openPlanModal}
                className="self-start sm:self-auto px-3.5 py-2 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] font-semibold text-xs shrink-0 cursor-pointer"
              >
                Buat Template
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              {paydayChecklist.totalCount > 0 && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                    <span>Progres alokasi siklus ini</span>
                    <span className="font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                      {Math.round((paydayChecklist.doneCount / paydayChecklist.totalCount) * 100)}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[var(--track-bg)] overflow-hidden">
                    <div
                      style={{
                        width: `${Math.round((paydayChecklist.doneCount / paydayChecklist.totalCount) * 100)}%`,
                      }}
                      className={`h-full rounded-full ${
                        paydayChecklist.allDone ? "bg-[var(--sage)]" : "bg-[var(--amber)]"
                      }`}
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)]">
                  <div className="text-[11px] text-[var(--text-muted)]">Gaji Rutinan</div>
                  <div className="font-mono tabular-nums font-bold text-[var(--text-primary)] mt-0.5 text-sm">
                    {formatRp(paydayChecklist.monthlyIncome)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)]">
                  <div className="text-[11px] text-[var(--text-muted)]">Total Dialokasikan</div>
                  <div className="font-mono tabular-nums font-bold text-[var(--amber)] mt-0.5 text-sm">
                    {formatRp(paydayChecklist.totalPlanned)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[var(--sage-tint)] border border-[var(--sage-border)]">
                  <div className="text-[11px] text-[var(--sage)]">Sisa Dana Harian</div>
                  <div className="font-mono tabular-nums font-bold text-[var(--sage)] mt-0.5 text-sm">
                    {formatRp(paydayChecklist.remainingForDaily)}
                  </div>
                </div>
              </div>

              <div className="divide-y divide-[var(--border-subtle)] rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] overflow-hidden">
                {paydayChecklist.items.map((it) => (
                  <div
                    key={it.id}
                    className={`p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs ${
                      it.done ? "bg-[var(--sage-tint)]" : it.auto ? "bg-[var(--amber-tint)]" : ""
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-[13px] font-semibold ${
                            it.done ? "line-through text-[var(--text-muted)]" : "text-[var(--text-primary)]"
                          }`}
                        >
                          {it.label}
                        </span>
                        {it.type === "transfer" && it.fromWalletName && it.toWalletName && (
                          <span className="px-2 py-0.5 rounded-md bg-[var(--track-bg)] text-[11px] text-[var(--text-secondary)] font-medium">
                            {it.fromWalletName} → {it.toWalletName}
                          </span>
                        )}
                        {it.type === "bill" && it.fromWalletName && (
                          <span className="px-2 py-0.5 rounded-md bg-[var(--track-bg)] text-[11px] text-[var(--text-secondary)] font-medium">
                            via {it.fromWalletName}
                          </span>
                        )}
                        {it.auto && (
                          <span className="px-2 py-0.5 rounded-md bg-[var(--amber-tint)] text-[var(--amber)] border border-[var(--amber-border)] text-[11px] font-semibold">
                            Tagihan Berjalan
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono tabular-nums font-bold text-[var(--text-primary)]">
                          {formatRp(it.amount)}
                        </span>
                        {it.note && <span className="text-[var(--text-muted)]">· {it.note}</span>}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {it.done ? (
                        <>
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--sage-tint)] text-[var(--sage)] border border-[var(--sage-border)] text-[11px] font-semibold">
                            <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Selesai</span>
                          </span>
                          {!it.auto && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => onMutate({ action: "uncheck_payday_step", stepId: it.id }, "Checklist dibatalkan.")}
                              className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-50 px-2 py-1 cursor-pointer"
                            >
                              Batal
                            </button>
                          )}
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              onMutate(
                                { action: "complete_payday_step", stepId: it.id, applyWallet: true },
                                `"${it.label}" selesai & saldo dipindah.`
                              )
                            }
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--amber-tint)] hover:bg-[var(--active)] disabled:opacity-50 text-[var(--amber)] border border-[var(--amber-border)] text-[11px] font-semibold cursor-pointer"
                          >
                            <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{it.type === "bill" ? "Bayar & Centang" : "Transfer & Centang"}</span>
                          </button>
                          {!it.auto && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                onMutate(
                                  { action: "complete_payday_step", stepId: it.id, applyWallet: false },
                                  `"${it.label}" dicentang.`
                                )
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-[var(--surface)] hover:bg-[var(--elevated)] disabled:opacity-50 text-[var(--text-secondary)] border border-[var(--border-subtle)] text-[11px] font-medium cursor-pointer"
                            >
                              Centang saja
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {paydayChecklist.nearestWishlist && (
                <div className="pt-1 flex items-center justify-between gap-2 flex-wrap text-xs text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <ShoppingBag className="w-3.5 h-3.5 text-[var(--amber)]" aria-hidden="true" />
                    <span>
                      Wishlist terdekat:{" "}
                      <strong className="text-[var(--text-primary)]">{paydayChecklist.nearestWishlist.name}</strong> (
                      <span className="font-mono tabular-nums text-[var(--amber)]">
                        {formatRp(paydayChecklist.nearestWishlist.price)}
                      </span>
                      )
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onSubTabChange("wishlist")}
                    className="text-[var(--amber)] hover:underline font-semibold cursor-pointer"
                  >
                    Buka Wishlist →
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: TAGIHAN & UTANG */}
      {subTab === "tagihan" && (
        <div className="space-y-4">
          <section id="tagihan" className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[var(--amber)]" aria-hidden="true" />
                  <span>Tagihan Tetap &amp; Jadwal Reminder</span>
                </h2>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  Pengingat Telegram dikirim otomatis tiap pagi menjelang jatuh tempo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("atur")}
                className="text-xs text-[var(--amber)] hover:underline font-semibold shrink-0 cursor-pointer"
              >
                Edit di Atur
              </button>
            </div>

            {upcomingBills.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                Belum ada tagihan tetap. Tambahkan di tab Atur.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {upcomingBills.map((b) => (
                  <div
                    key={b.id}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-3 text-xs ${
                      b.paidInCurrentCycle
                        ? "bg-[var(--sage-tint)] border-[var(--sage-border)]"
                        : b.urgency === "OVERDUE" || b.urgency === "TODAY"
                          ? "bg-[var(--coral-tint)] border-[var(--coral-border)]"
                          : b.urgency === "SOON"
                            ? "bg-[var(--amber-tint)] border-[var(--amber-border)]"
                            : "bg-[var(--inset)] border-[var(--border-subtle)]"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-[var(--text-primary)] truncate">{b.name}</span>
                        {b.paidInCurrentCycle && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[var(--surface)] text-[var(--sage)] border border-[var(--sage-border)]">
                            <Check className="w-3 h-3" aria-hidden="true" />
                            <span>Sudah Dibayar{b.lastPaidLabel ? ` (${b.lastPaidLabel})` : ""}</span>
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="font-mono tabular-nums font-semibold text-[var(--text-primary)]">
                          {b.amount > 0 ? `${formatRp(b.amount)}/bln` : "Lunas"}
                        </span>
                        {b.nextDueDate && (
                          <>
                            <span>·</span>
                            <span>Jatuh tempo {b.nextDueDate}</span>
                          </>
                        )}
                        <span
                          className={`px-1.5 py-0.5 rounded text-[11px] font-semibold ${
                            b.paidInCurrentCycle
                              ? "bg-[var(--sage-tint)] text-[var(--sage)]"
                              : b.urgency === "OVERDUE" || b.urgency === "TODAY"
                                ? "bg-[var(--coral-tint)] text-[var(--coral)]"
                                : b.urgency === "SOON"
                                  ? "bg-[var(--amber-tint)] text-[var(--amber)]"
                                  : "bg-[var(--track-bg)] text-[var(--text-secondary)]"
                          }`}
                        >
                          {b.dueLabel}
                        </span>
                      </div>
                    </div>

                    {b.amount > 0 && b.urgency !== "INACTIVE" && (
                      b.paidInCurrentCycle ? (
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[var(--surface)] text-[var(--sage)] border border-[var(--sage-border)] text-[11px] font-semibold">
                            <Check className="w-3 h-3" aria-hidden="true" />
                            <span>Lunas</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setPayBillTarget(b);
                              setPayBillAmount(String(b.dueAmount || b.amount));
                              setPayBillWalletId(wallets.find((w) => !w.locked && w.role !== "credit")?.id || "bni");
                            }}
                            className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
                          >
                            Bayar lagi
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setPayBillTarget(b);
                            setPayBillAmount(String(b.dueAmount || b.amount));
                            setPayBillWalletId(wallets.find((w) => !w.locked && w.role !== "credit")?.id || "bni");
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[var(--amber-tint)] hover:bg-[var(--active)] text-[var(--amber)] border border-[var(--amber-border)] text-[11px] font-semibold shrink-0 cursor-pointer"
                        >
                          Tandai Bayar
                        </button>
                      )
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section id="utang" className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <Receipt className="w-4 h-4 text-[var(--amber)]" aria-hidden="true" />
                <span>Catatan Utang &amp; Piutang</span>
              </h2>
              <button
                type="button"
                onClick={() => setDebtModalOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-[var(--inset)] hover:bg-[var(--elevated)] text-[var(--text-primary)] border border-[var(--border-default)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[var(--amber)]" aria-hidden="true" />
                <span>Catat Utang/Piutang</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="inline-flex items-center gap-1 bg-[var(--inset)] p-1 rounded-xl border border-[var(--border-subtle)] self-start">
                <button
                  type="button"
                  onClick={() => setDebtTab("open")}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                    debtTab === "open"
                      ? "bg-[var(--surface)] text-[var(--text-primary)]"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  <span>Belum Dibayar</span>
                  <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-[var(--track-bg)] font-mono tabular-nums">
                    {openDebts.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setDebtTab("paid")}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                    debtTab === "paid"
                      ? "bg-[var(--sage-tint)] text-[var(--sage)] border border-[var(--sage-border)]"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sudah Dibayar</span>
                  <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-[var(--track-bg)] font-mono tabular-nums">
                    {paidDebts.length}
                  </span>
                </button>
              </div>

              {allDebts.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 flex-1 sm:max-w-sm">
                  <div className="relative flex-1 min-w-[150px]">
                    <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                    <input
                      type="text"
                      aria-label="Cari utang atau piutang"
                      placeholder="Cari nama atau catatan..."
                      value={debtSearch}
                      onChange={(e) => setDebtSearch(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--amber)]"
                    />
                  </div>
                  <select
                    aria-label="Filter jenis utang atau piutang"
                    value={debtFilterType}
                    onChange={(e) => setDebtFilterType(e.target.value as "ALL" | "utang" | "piutang")}
                    className="px-2.5 py-1.5 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--amber)]"
                  >
                    <option value="ALL">Semua</option>
                    <option value="utang">Utang</option>
                    <option value="piutang">Piutang</option>
                  </select>
                </div>
              )}
            </div>

            {debtTab === "open" ? (
              <div className="space-y-3">
                {!hasDebtFilter && simplifiableGroups.length > 0 && (
                  <div className="p-3 rounded-xl bg-[var(--amber-tint)] border border-[var(--amber-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-[var(--amber)]">Bisa Disederhanakan (Impas)</div>
                      <div className="space-y-0.5 text-xs text-[var(--text-primary)]">
                        {simplifiableGroups.map((g) => (
                          <div key={g.person}>
                            <strong>{g.person}</strong>: Piutang {formatRp(g.piutangTotal)} − Utang{" "}
                            {formatRp(g.utangTotal)} ={" "}
                            <strong className={g.net >= 0 ? "text-[var(--sage)]" : "text-[var(--coral)]"}>
                              {g.net > 0 ? `Sisa Piutang ${formatRp(g.net)}` : g.net < 0 ? `Sisa Utang ${formatRp(Math.abs(g.net))}` : "Impas Rp 0"}
                            </strong>
                          </div>
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onMutate({ action: "simplify_debts" }, "Utang & piutang disederhanakan.")}
                      className="px-3.5 py-2 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] font-semibold text-xs shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      Sederhanakan
                    </button>
                  </div>
                )}

                <div className={`grid grid-cols-1 ${debtFilterType === "ALL" ? "md:grid-cols-2" : ""} gap-3.5`}>
                  {[
                    {
                      key: "utang" as const,
                      title: `Utang ${userCall}`,
                      list: filteredUtangList,
                      colorClass: "text-[var(--coral)]",
                      emptyText: "Tidak ada utang yang belum dibayar.",
                    },
                    {
                      key: "piutang" as const,
                      title: "Piutang / Uang di Orang",
                      list: filteredPiutangList,
                      colorClass: "text-[var(--sage)]",
                      emptyText: "Tidak ada piutang yang belum dibayar.",
                    },
                  ]
                    .filter((col) => debtFilterType === "ALL" || col.key === debtFilterType)
                    .map((col) => (
                      <div key={col.key} className="space-y-2">
                        <div className="flex items-center justify-between text-xs px-0.5">
                          <span className={`font-semibold ${col.colorClass}`}>
                            {col.title} ({col.list.length})
                          </span>
                          <span className={`font-mono tabular-nums font-bold ${col.colorClass}`}>
                            {formatRp(col.list.reduce((a, d) => a + (Number(d.amount) || 0), 0))}
                          </span>
                        </div>

                        {col.list.length === 0 ? (
                          <p className="text-xs text-[var(--text-muted)] p-3.5 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)]">
                            {col.emptyText}
                          </p>
                        ) : (
                          <div className="divide-y divide-[var(--border-subtle)] rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] overflow-hidden">
                            {col.list.map((d) => (
                              <div key={d.id} className="p-3 space-y-1.5 text-xs">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="font-semibold text-[var(--text-primary)] text-[13px] truncate">
                                      {d.person}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                      <span className={`font-bold font-mono tabular-nums text-xs ${col.colorClass}`}>
                                        {d.amount === null ? "Nominal ?" : formatRp(d.amount)}
                                      </span>
                                      {(d.ageDays ?? 0) > 0 && (
                                        <span className="text-[11px] text-[var(--text-muted)]">· {d.ageDays}h</span>
                                      )}
                                      {d.isSnoozed && (
                                        <span className="text-[11px] text-[var(--amber)] font-medium">· snooze</span>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => onMutate({ action: "snooze_debt", debtId: d.id, days: 3 }, `Pengingat ${d.person} ditunda 3 hari.`)}
                                      title="Tunda reminder 3 hari"
                                      className="p-1.5 rounded-lg bg-[var(--surface)] hover:bg-[var(--elevated)] text-[var(--text-muted)] hover:text-[var(--amber)] cursor-pointer"
                                    >
                                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setAdjustTarget(d);
                                        setAdjustMode("sub");
                                        setAdjustAmount("");
                                        setAdjustReason("");
                                      }}
                                      title="Kurangi / Tambah nominal"
                                      className="p-1.5 rounded-lg bg-[var(--surface)] hover:bg-[var(--elevated)] text-[var(--text-secondary)] hover:text-[var(--amber)] cursor-pointer"
                                    >
                                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSettleTarget(d);
                                        setSettleAmount(d.amount ? String(d.amount) : "");
                                        setSettleWalletId(wallets.find((w) => !w.locked && w.role !== "credit")?.id || "bni");
                                      }}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--amber-tint)] hover:bg-[var(--active)] text-[var(--amber)] border border-[var(--amber-border)] text-[11px] font-semibold cursor-pointer"
                                    >
                                      <CheckCircle className="w-3 h-3" aria-hidden="true" />
                                      <span>Lunas</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        if (!confirm("Hapus catatan utang/piutang ini?")) return;
                                        await onMutate({ action: "delete_debt", debtId: d.id }, `Catatan ${d.person} dihapus.`);
                                      }}
                                      title="Hapus catatan"
                                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--coral)] hover:bg-[var(--coral-tint)] cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                    </button>
                                  </div>
                                </div>
                                {d.note && (
                                  <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed break-words">
                                    {d.note}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            ) : (
              <div className={`grid grid-cols-1 ${debtFilterType === "ALL" ? "md:grid-cols-2" : ""} gap-3.5`}>
                {[
                  { key: "utang", title: "Utang Sudah Dibayar", list: filteredPaidUtangList },
                  { key: "piutang", title: "Piutang Sudah Dibayar", list: filteredPaidPiutangList },
                ]
                  .filter((col) => debtFilterType === "ALL" || col.key === debtFilterType)
                  .map((col) => (
                    <div key={col.key} className="space-y-2">
                      <div className="flex items-center justify-between text-xs px-0.5">
                        <span className="font-semibold text-[var(--text-secondary)]">
                          {col.title} ({col.list.length})
                        </span>
                        <span className="font-mono tabular-nums font-bold text-[var(--text-primary)]">
                          {formatRp(col.list.reduce((a, d) => a + (Number(d.amount) || 0), 0))}
                        </span>
                      </div>
                      {col.list.length === 0 ? (
                        <p className="text-xs text-[var(--text-muted)] p-3.5 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)]">
                          Belum ada riwayat lunas.
                        </p>
                      ) : (
                        <div className="divide-y divide-[var(--border-subtle)] rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] overflow-hidden">
                          {col.list.map((d) => (
                            <div key={d.id} className="p-3 space-y-1 text-xs flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="font-semibold text-[var(--text-primary)] truncate">{d.person}</div>
                                <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                                  <span className="font-mono tabular-nums text-[var(--text-secondary)]">
                                    {d.amount === null ? "Nominal ?" : formatRp(d.amount)}
                                  </span>
                                  {d.paidAt && ` · ${formatShortDate(d.paidAt, false, refNow)}`}
                                </div>
                                {d.note && <p className="text-[11px] text-[var(--text-muted)] mt-1 break-words">{d.note}</p>}
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--sage-tint)] text-[var(--sage)] text-[11px] font-semibold">
                                  <CheckCircle className="w-3 h-3" aria-hidden="true" />
                                  <span>Lunas</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (!confirm("Hapus riwayat ini?")) return;
                                    await onMutate({ action: "delete_debt", debtId: d.id }, `Riwayat ${d.person} dihapus.`);
                                  }}
                                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--coral)] cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: CICILAN BERJANGKA */}
      {subTab === "cicilan" && (
        <section id="cicilan" className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <Clock className="w-4 h-4 text-[var(--sage)]" aria-hidden="true" />
                <span>Cicilan Berjangka</span>
              </h2>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                Terpisah dari utang harian · jatuh tempo bulanan otomatis diingatkan di Telegram
              </p>
            </div>
            <div className="flex items-center gap-2">
              {totalInstallmentRemaining > 0 && (
                <span className="px-2.5 py-1 rounded-lg text-xs font-bold font-mono tabular-nums bg-[var(--sage-tint)] text-[var(--sage)] border border-[var(--sage-border)]">
                  Sisa: {formatRp(totalInstallmentRemaining)}
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setEditingInst(null);
                  setInstPerson("");
                  setInstLabel("");
                  setInstTotal("");
                  setInstMonthly("");
                  setInstDueDay("27");
                  setInstTargetWalletId(wallets.find((w) => w.id === "saqu_utama")?.id || wallets[0]?.id || "");
                  setInstNote("");
                  setInstModalOpen(true);
                }}
                className="px-3 py-1.5 rounded-xl bg-[var(--inset)] hover:bg-[var(--elevated)] text-[var(--text-primary)] border border-[var(--border-default)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[var(--amber)]" aria-hidden="true" />
                <span>Tambah Cicilan</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="inline-flex items-center gap-1 bg-[var(--inset)] p-1 rounded-xl border border-[var(--border-subtle)] self-start">
              <button
                type="button"
                onClick={() => setInstTab("active")}
                className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  instTab === "active" ? "bg-[var(--surface)] text-[var(--text-primary)]" : "text-[var(--text-muted)]"
                }`}
              >
                <span>Berjalan</span>
                <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-[var(--track-bg)] font-mono tabular-nums">
                  {activeInstallments.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setInstTab("paid")}
                className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  instTab === "paid"
                    ? "bg-[var(--sage-tint)] text-[var(--sage)] border border-[var(--sage-border)]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Lunas</span>
                <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-[var(--track-bg)] font-mono tabular-nums">
                  {paidInstallments.length}
                </span>
              </button>
            </div>

            {ov.installments.length > 0 && (
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="text"
                  aria-label="Cari cicilan"
                  placeholder="Cari nama atau label..."
                  value={instSearch}
                  onChange={(e) => setInstSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--amber)]"
                />
              </div>
            )}
          </div>

          {instTab === "active" ? (
            filteredActiveInstallments.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-4">
                Belum ada cicilan berjangka yang sedang berjalan.
              </p>
            ) : (
              <div className="space-y-3">
                {filteredActiveInstallments.map((inst) => {
                  const totalAmt = Number(inst.totalAmount) || 0;
                  const paidAmt = Number(inst.paidAmount) || 0;
                  const remaining = Math.max(0, totalAmt - paidAmt);
                  const pct = totalAmt > 0 ? Math.min(100, Math.round((paidAmt / totalAmt) * 100)) : 0;
                  const targetW = wallets.find((w) => w.id === inst.targetWalletId);
                  const lastHist =
                    Array.isArray(inst.history) && inst.history.length > 0
                      ? inst.history[inst.history.length - 1]
                      : null;

                  return (
                    <div
                      key={inst.id}
                      className="p-3.5 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] space-y-2.5 text-xs"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                        <div className="min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-sm text-[var(--text-primary)]">
                              {inst.label || `Cicilan ${inst.person}`}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-[var(--amber-tint)] text-[var(--amber)] border border-[var(--amber-border)] text-[11px] font-semibold">
                              {inst.person}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-[var(--surface)] border border-[var(--border-default)] text-[11px] font-semibold text-[var(--text-secondary)]">
                              Tgl {inst.dueDay} {"dueLabel" in inst && inst.dueLabel ? `· ${inst.dueLabel}` : ""}
                            </span>
                            {targetW && (
                              <span className="px-2 py-0.5 rounded-md bg-[var(--track-bg)] text-[var(--text-secondary)] text-[11px] font-medium">
                                → {targetW.name}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                            <span>
                              Cicilan:{" "}
                              <strong className="font-mono tabular-nums text-[var(--sage)]">
                                {formatRp(inst.monthlyAmount)}/bln
                              </strong>
                            </span>
                            <span>·</span>
                            <span>
                              Sisa:{" "}
                              <strong className="font-mono tabular-nums text-[var(--text-primary)]">
                                {formatRp(remaining)}
                              </strong>{" "}
                              <span className="text-[var(--text-muted)]">/ {formatRp(totalAmt)}</span>
                            </span>
                            {inst.nextDueDate && (
                              <>
                                <span>·</span>
                                <span className="text-[var(--text-muted)]">Jatuh tempo {inst.nextDueDate}</span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              const rem = Math.max(0, totalAmt - paidAmt);
                              const sug = Math.min(rem, Number(inst.monthlyAmount) || rem);
                              setPayInstTarget(inst);
                              setPayInstAmount(sug > 0 ? String(sug) : "");
                              setPayInstWalletId(
                                inst.targetWalletId ||
                                  wallets.find((w) => w.id === "saqu_utama")?.id ||
                                  wallets.find((w) => !w.locked && w.role !== "credit")?.id ||
                                  "bni"
                              );
                              setPayInstNote("");
                              setPayInstLogTx(true);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--amber-tint)] hover:bg-[var(--active)] text-[var(--amber)] border border-[var(--amber-border)] text-xs font-semibold cursor-pointer"
                          >
                            <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Terima Cicilan</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingInst(inst);
                              setInstPerson(inst.person || "");
                              setInstLabel(inst.label || "");
                              setInstTotal(inst.totalAmount ? String(inst.totalAmount) : "");
                              setInstMonthly(inst.monthlyAmount ? String(inst.monthlyAmount) : "");
                              setInstDueDay(inst.dueDay ? String(inst.dueDay) : "27");
                              setInstTargetWalletId(inst.targetWalletId || "");
                              setInstNote(inst.note || "");
                              setInstModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg bg-[var(--surface)] hover:bg-[var(--elevated)] text-[var(--text-secondary)] hover:text-[var(--amber)] cursor-pointer"
                            title="Edit cicilan"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!confirm("Hapus catatan cicilan ini?")) return;
                              await onMutate({ action: "delete_installment", installmentId: inst.id }, "Cicilan dihapus.");
                            }}
                            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--coral)] cursor-pointer"
                            title="Hapus cicilan"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                          <span>
                            Progress:{" "}
                            <strong className="text-[var(--text-primary)] font-mono tabular-nums">
                              {inst.paidCount}/{inst.totalMonths} bln
                            </strong>{" "}
                            · {pct}%
                          </span>
                          <span className="font-mono tabular-nums text-[var(--sage)]">
                            Masuk: {formatRp(paidAmt)}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
                          <div className="h-full bg-[var(--sage)]" style={{ width: `${pct}%` }} />
                        </div>
                      </div>

                      {(inst.note || lastHist) && (
                        <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                          <span>{inst.note || ""}</span>
                          {lastHist && (
                            <span className="text-[var(--sage)] font-mono tabular-nums">
                              Terakhir masuk {formatShortDate(lastHist.paidAt, false, refNow)}: +
                              {formatRp(lastHist.amount)}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )
          ) : filteredPaidInstallments.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-4">Belum ada cicilan berjangka yang lunas.</p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)] rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] overflow-hidden">
              {filteredPaidInstallments.map((inst) => (
                <div key={inst.id} className="p-3 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-semibold text-[var(--text-primary)]">
                      {inst.label || `Cicilan ${inst.person}`} ({inst.paidCount}/{inst.totalMonths} bln)
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Total diterima:{" "}
                      <span className="font-mono tabular-nums text-[var(--sage)]">{formatRp(inst.paidAmount)}</span>
                      {inst.paidAt && ` · Lunas ${formatShortDate(inst.paidAt, false, refNow)}`}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!confirm("Hapus riwayat cicilan ini?")) return;
                      await onMutate({ action: "delete_installment", installmentId: inst.id }, "Riwayat cicilan dihapus.");
                    }}
                    className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--coral)] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 5: WISHLIST BELANJA */}
      {subTab === "wishlist" && (
        <section id="wishlist" className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-[var(--amber)]" aria-hidden="true" />
                <span>Daftar Barang Incaran</span>
              </h2>
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                Pantau harga dan progres tabungan barang sebelum checkout.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {plannedWishlists.length > 0 && (
                <span className="px-2.5 py-1 rounded-lg text-xs font-bold font-mono tabular-nums bg-[var(--amber-tint)] text-[var(--amber)] border border-[var(--amber-border)]">
                  Total: {formatRp(totalWishlistPlanned)}
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setEditingWish(null);
                  setWishName("");
                  setWishPrice("");
                  setWishSaved("");
                  setWishUrl("");
                  setWishPriority("medium");
                  setWishNote("");
                  setWishModalOpen(true);
                }}
                className="px-3 py-1.5 rounded-xl bg-[var(--inset)] hover:bg-[var(--elevated)] text-[var(--text-primary)] border border-[var(--border-default)] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[var(--amber)]" aria-hidden="true" />
                <span>Tambah Item</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="inline-flex items-center gap-1 bg-[var(--inset)] p-1 rounded-xl border border-[var(--border-subtle)] self-start">
              <button
                type="button"
                onClick={() => setWishlistTab("planned")}
                className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  wishlistTab === "planned" ? "bg-[var(--surface)] text-[var(--text-primary)]" : "text-[var(--text-muted)]"
                }`}
              >
                <span>Direncanakan</span>
                <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-[var(--track-bg)] font-mono tabular-nums">
                  {plannedWishlists.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setWishlistTab("bought")}
                className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  wishlistTab === "bought"
                    ? "bg-[var(--sage-tint)] text-[var(--sage)] border border-[var(--sage-border)]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sudah Dibeli</span>
                <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-[var(--track-bg)] font-mono tabular-nums">
                  {boughtWishlists.length}
                </span>
              </button>
            </div>

            {wishlists.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 flex-1 sm:max-w-sm">
                <div className="relative flex-1 min-w-[150px]">
                  <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="text"
                    aria-label="Cari barang incaran"
                    placeholder="Cari barang atau catatan..."
                    value={wishSearch}
                    onChange={(e) => setWishSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--amber)]"
                  />
                </div>
                {wishlistTab === "planned" && (
                  <select
                    aria-label="Filter prioritas barang"
                    value={wishPriorityFilter}
                    onChange={(e) => setWishPriorityFilter(e.target.value)}
                    className="px-2.5 py-1.5 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--amber)]"
                  >
                    <option value="ALL">Semua</option>
                    <option value="high">Prioritas</option>
                    <option value="medium">Sedang</option>
                    <option value="low">Santai</option>
                  </select>
                )}
              </div>
            )}
          </div>

          {wishlistTab === "planned" ? (
            filteredPlannedWishlists.length === 0 ? (
              <div className="py-6 text-center text-xs text-[var(--text-muted)] space-y-2">
                <p>{hasWishFilter ? "Tidak ada barang sesuai filter." : "Belum ada barang incaran."}</p>
                {hasWishFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setWishSearch("");
                      setWishPriorityFilter("ALL");
                    }}
                    className="px-3 py-1 rounded-lg bg-[var(--inset)] border border-[var(--border-default)] text-[var(--text-primary)] font-semibold cursor-pointer"
                  >
                    Reset filter
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredPlannedWishlists.map((w) => {
                  const pct = w.price > 0 ? Math.min(100, Math.round(((w.saved || 0) / w.price) * 100)) : 0;
                  return (
                    <div
                      key={w.id}
                      className="p-3.5 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] space-y-2.5 text-xs flex flex-col justify-between"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-semibold text-[var(--text-primary)] text-[13px] truncate">
                              {w.name}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                                w.priority === "high"
                                  ? "bg-[var(--coral-tint)] text-[var(--coral)] border border-[var(--coral-border)]"
                                  : w.priority === "low"
                                    ? "bg-[var(--track-bg)] text-[var(--text-muted)]"
                                    : "bg-[var(--amber-tint)] text-[var(--amber)] border border-[var(--amber-border)]"
                              }`}
                            >
                              {w.priority === "high" ? "Prioritas" : w.priority === "low" ? "Santai" : "Sedang"}
                            </span>
                          </div>
                          <div className="font-mono tabular-nums font-bold text-sm text-[var(--sage)] mt-1">
                            {w.price > 0 ? formatRp(w.price) : "Harga belum diisi"}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingWish(w);
                              setWishName(w.name || "");
                              setWishPrice(w.price ? String(w.price) : "");
                              setWishSaved(w.saved ? String(w.saved) : "");
                              setWishUrl(w.url || "");
                              setWishPriority(w.priority || "medium");
                              setWishNote(w.note || "");
                              setWishModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--amber)] cursor-pointer"
                            title="Edit item"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setBuyWishTarget(w);
                              setBuyWishAmount(w.price ? String(w.price) : "");
                              setBuyWishWalletId(wallets.find((x) => !x.locked && x.role !== "credit")?.id || "bni");
                              setBuyWishLogTx(true);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--sage-tint)] hover:bg-[var(--active)] text-[var(--sage)] border border-[var(--sage-border)] text-[11px] font-semibold cursor-pointer"
                          >
                            <CheckCircle className="w-3 h-3" aria-hidden="true" />
                            <span>Beli</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!confirm("Hapus item ini dari daftar incaran?")) return;
                              await onMutate({ action: "delete_wishlist", wishlistId: w.id }, `Wishlist "${w.name}" dihapus.`);
                            }}
                            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--coral)] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      {w.saved > 0 && w.price > 0 && (
                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] text-[var(--text-muted)]">
                            <span>Terkumpul {formatRp(w.saved)}</span>
                            <span className="font-mono tabular-nums text-[var(--amber)]">{pct}%</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
                            <div style={{ width: `${pct}%` }} className="h-full bg-[var(--amber)] rounded-full" />
                          </div>
                        </div>
                      )}

                      {(w.url || w.note) && (
                        <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          {w.note ? <span className="text-[var(--text-muted)] truncate">{w.note}</span> : <span />}
                          {w.url && /^https?:\/\//i.test(w.url) && (
                            <a
                              href={w.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[var(--amber)] hover:underline font-semibold shrink-0"
                            >
                              <span>Buka Link</span>
                              <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )
          ) : filteredBoughtWishlists.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-4">Belum ada item yang sudah dibeli.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredBoughtWishlists.map((w) => (
                <div
                  key={w.id}
                  className="p-3.5 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--text-primary)] truncate">{w.name}</div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5 flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono tabular-nums text-[var(--text-secondary)]">{formatRp(w.price)}</span>
                      {w.boughtAt && <span>· {formatShortDate(w.boughtAt, false, refNow)}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--sage-tint)] text-[var(--sage)] text-[11px] font-semibold">
                      <CheckCircle className="w-3 h-3" aria-hidden="true" />
                      <span>Dibeli</span>
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!confirm("Hapus item ini?")) return;
                        await onMutate({ action: "delete_wishlist", wishlistId: w.id }, `Wishlist "${w.name}" dihapus.`);
                      }}
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--coral)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ================= MODALS ================= */}
      <FinanceModal
        isOpen={auditOpen}
        onClose={() => setAuditOpen(false)}
        title="Audit Saldo (Cek Surplus / Gap)"
        subtitle="Masukkan saldo aktual tiap sumber dana (isi negatif untuk tagihan PayLater, misal -500000)."
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const items = wallets
              .filter((w) => !w.locked && auditInputs[w.id] !== undefined && auditInputs[w.id] !== "")
              .map((w) => ({ walletId: w.id, actual: Number(auditInputs[w.id]) || 0 }));
            const ok = await onMutate({ action: "audit_apply", items }, "Audit saldo diterapkan.");
            if (ok) setAuditOpen(false);
          }}
          className="space-y-3"
        >
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {wallets
              .filter((w) => !w.locked)
              .map((w) => {
                const val = Number(auditInputs[w.id]) || 0;
                const diff = val - (Number(w.balance) || 0);
                return (
                  <div key={w.id} className="p-2.5 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--text-primary)]">{w.name}</span>
                      <span
                        className={`text-[11px] font-mono tabular-nums font-bold ${
                          diff === 0 ? "text-[var(--text-muted)]" : diff > 0 ? "text-[var(--sage)]" : "text-[var(--coral)]"
                        }`}
                      >
                        {diff === 0 ? "KLOP" : `${diff > 0 ? "Surplus +" : "Gap "}${formatRp(diff)}`}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-[var(--text-muted)] shrink-0 font-mono tabular-nums">
                        Cat: {formatRp(w.balance)} →
                      </span>
                      <input
                        type="number"
                        aria-label={`Saldo aktual ${w.name}`}
                        value={auditInputs[w.id] ?? ""}
                        onChange={(e) => setAuditInputs({ ...auditInputs, [w.id]: e.target.value })}
                        className="w-full px-2.5 py-1.5 bg-[var(--surface)] border border-[var(--border-default)] rounded-lg text-xs text-[var(--text-primary)] font-mono focus:outline-none focus:border-[var(--amber)]"
                      />
                    </div>
                  </div>
                );
              })}
          </div>
          <div className="p-2.5 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] flex items-center justify-between text-xs">
            <span className="text-[var(--text-muted)]">Total Selisih (Real - Catatan):</span>
            <span
              className={`font-bold font-mono tabular-nums ${
                auditDiffTotal === 0 ? "text-[var(--text-primary)]" : auditDiffTotal > 0 ? "text-[var(--sage)]" : "text-[var(--coral)]"
              }`}
            >
              {auditDiffTotal === 0 ? "Rp 0 (KLOP)" : `${auditDiffTotal > 0 ? "+" : ""}${formatRp(auditDiffTotal)}`}
            </span>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setAuditOpen(false)} className="px-3 py-1.5 text-xs text-[var(--text-muted)] cursor-pointer">
              Tutup
            </button>
            <button type="submit" disabled={busy} className="px-4 py-1.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] font-semibold text-xs cursor-pointer disabled:opacity-50">
              {busy ? "Menyimpan..." : "Sesuaikan Saldo"}
            </button>
          </div>
        </form>
      </FinanceModal>

      <FinanceModal
        isOpen={Boolean(payBillTarget)}
        onClose={() => setPayBillTarget(null)}
        title={payBillTarget ? `Bayar Tagihan: ${payBillTarget.name.split("(")[0].trim()}` : "Bayar Tagihan"}
        maxWidth="max-w-sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!payBillTarget) return;
            const amt = Number(payBillAmount) || payBillTarget.dueAmount || payBillTarget.amount;
            const ok = await onMutate(
              { action: "pay_bill", billId: payBillTarget.id, walletId: payBillWalletId, amount: amt },
              `Tagihan "${payBillTarget.name}" dibayar.`
            );
            if (ok) setPayBillTarget(null);
          }}
          className="space-y-3"
        >
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Nominal Bayar (Rp)</label>
            <input
              type="number"
              required
              value={payBillAmount}
              onChange={(e) => setPayBillAmount(e.target.value)}
              className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)] font-mono"
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Potong dari Dana</label>
            <select
              value={payBillWalletId}
              onChange={(e) => setPayBillWalletId(e.target.value)}
              className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)]"
            >
              {wallets.filter((w) => !w.locked).map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({formatRp(w.balance)})
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setPayBillTarget(null)} className="px-3 py-1.5 text-xs text-[var(--text-muted)] cursor-pointer">
              Batal
            </button>
            <button type="submit" disabled={busy} className="px-4 py-1.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] font-semibold text-xs cursor-pointer disabled:opacity-50">
              {busy ? "Memproses..." : "Konfirmasi Bayar"}
            </button>
          </div>
        </form>
      </FinanceModal>

      <FinanceModal isOpen={isAddPotOpen} onClose={() => setIsAddPotOpen(false)} title="Tambah Pos Tabungan Baru">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newPotName.trim()) return;
            const newPot = {
              id: `pot_${Date.now()}`,
              name: newPotName.trim(),
              target: Number(newPotTarget) || 0,
              saved: Number(newPotSaved) || 0,
              monthly: Number(newPotMonthly) || 0,
            };
            const ok = await onMutate({ action: "update_pots", pots: [...pots, newPot] }, `Pos "${newPot.name}" dibuat.`);
            if (ok) {
              setNewPotName("");
              setNewPotTarget("");
              setNewPotSaved("");
              setNewPotMonthly("");
              setIsAddPotOpen(false);
            }
          }}
          className="space-y-3"
        >
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Nama Pos</label>
            <input
              type="text"
              required
              placeholder="Misal: Tabungan Kos, Gadget"
              value={newPotName}
              onChange={(e) => setNewPotName(e.target.value)}
              className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Target (Rp)</label>
              <input
                type="number"
                required
                placeholder="5000000"
                value={newPotTarget}
                onChange={(e) => setNewPotTarget(e.target.value)}
                className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)] font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Saldo Awal (Rp)</label>
              <input
                type="number"
                placeholder="0"
                value={newPotSaved}
                onChange={(e) => setNewPotSaved(e.target.value)}
                className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)] font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Alokasi Bulanan (Opsional)</label>
            <input
              type="number"
              placeholder="Rp"
              value={newPotMonthly}
              onChange={(e) => setNewPotMonthly(e.target.value)}
              className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)] font-mono"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setIsAddPotOpen(false)} className="px-3 py-1.5 text-xs text-[var(--text-muted)] cursor-pointer">
              Batal
            </button>
            <button type="submit" disabled={busy} className="px-4 py-1.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] font-semibold text-xs cursor-pointer disabled:opacity-50">
              {busy ? "Menyimpan..." : "Simpan Pos"}
            </button>
          </div>
        </form>
      </FinanceModal>

      <FinanceModal
        isOpen={Boolean(topUpPotId)}
        onClose={() => setTopUpPotId(null)}
        title={`Isi Tabungan: ${pots.find((p) => p.id === topUpPotId)?.name || ""}`}
        maxWidth="max-w-sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!topUpPotId || !topUpAmount) return;
            const ok = await onMutate(
              { action: "add_to_pot", potId: topUpPotId, amount: Number(topUpAmount) || 0 },
              "Saldo pos tabungan ditambah."
            );
            if (ok) {
              setTopUpPotId(null);
              setTopUpAmount("");
            }
          }}
          className="space-y-3"
        >
          <input
            type="number"
            required
            placeholder="500000"
            value={topUpAmount}
            onChange={(e) => setTopUpAmount(e.target.value)}
            className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-sm text-[var(--text-primary)] font-mono"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTopUpPotId(null)} className="px-3 py-1.5 text-xs text-[var(--text-muted)] cursor-pointer">
              Batal
            </button>
            <button type="submit" disabled={busy || !topUpAmount} className="px-4 py-1.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] font-semibold text-xs cursor-pointer disabled:opacity-50">
              {busy ? "Menyetor..." : "Setor"}
            </button>
          </div>
        </form>
      </FinanceModal>

      <FinanceModal
        isOpen={transferOpen}
        onClose={() => setTransferOpen(false)}
        title="Pindah Dana / Bayar PayLater"
        maxWidth="max-w-sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!trFrom || !trTo || !trAmount) return;
            const ok = await onMutate(
              { action: "transfer_wallet", fromWalletId: trFrom, toWalletId: trTo, amount: Number(trAmount) || 0 },
              "Transfer antar dompet berhasil."
            );
            if (ok) {
              setTransferOpen(false);
              setTrAmount("");
            }
          }}
          className="space-y-3"
        >
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Dari Dana</label>
            <select value={trFrom} onChange={(e) => setTrFrom(e.target.value)} className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)]">
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({formatRp(w.balance)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Ke Dana / Bayar Tagihan</label>
            <select value={trTo} onChange={(e) => setTrTo(e.target.value)} className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)]">
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({formatRp(w.balance)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Nominal (Rp)</label>
            <input
              type="number"
              required
              placeholder="100000"
              value={trAmount}
              onChange={(e) => setTrAmount(e.target.value)}
              className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)] font-mono"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setTransferOpen(false)} className="px-3 py-1.5 text-xs text-[var(--text-muted)] cursor-pointer">
              Batal
            </button>
            <button type="submit" disabled={busy} className="px-4 py-1.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] font-semibold text-xs cursor-pointer disabled:opacity-50">
              {busy ? "Memindahkan..." : "Pindahkan"}
            </button>
          </div>
        </form>
      </FinanceModal>

      <FinanceModal isOpen={debtModalOpen} onClose={() => setDebtModalOpen(false)} title="Catat Utang / Piutang" maxWidth="max-w-sm">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!debtPerson.trim()) return;
            const ok = await onMutate(
              {
                action: "add_debt",
                type: debtType,
                person: debtPerson.trim(),
                amount: debtAmount ? Number(debtAmount) : null,
                note: debtNote.trim(),
              },
              `${debtType === "piutang" ? "Piutang" : "Utang"} ${debtPerson.trim()} dicatat.`
            );
            if (ok) {
              setDebtPerson("");
              setDebtAmount("");
              setDebtNote("");
              setDebtModalOpen(false);
            }
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-2 gap-2">
            {(["utang", "piutang"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setDebtType(t)}
                className={`py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                  debtType === t
                    ? "bg-[var(--amber-tint)] text-[var(--amber)] border-[var(--amber-border)]"
                    : "bg-[var(--inset)] text-[var(--text-muted)] border-[var(--border-subtle)]"
                }`}
              >
                {t === "utang" ? `Utang ${userCall}` : "Piutang (Di Orang)"}
              </button>
            ))}
          </div>
          <input
            type="text"
            required
            placeholder="Nama Orang / Tempat"
            value={debtPerson}
            onChange={(e) => setDebtPerson(e.target.value)}
            className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)]"
          />
          <input
            type="number"
            placeholder="Nominal Rp (kosongkan jika belum jelas)"
            value={debtAmount}
            onChange={(e) => setDebtAmount(e.target.value)}
            className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)] font-mono"
          />
          <input
            type="text"
            placeholder="Catatan (opsional)"
            value={debtNote}
            onChange={(e) => setDebtNote(e.target.value)}
            className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)]"
          />
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setDebtModalOpen(false)} className="px-3 py-1.5 text-xs text-[var(--text-muted)] cursor-pointer">
              Batal
            </button>
            <button type="submit" disabled={busy} className="px-4 py-1.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] font-semibold text-xs cursor-pointer disabled:opacity-50">
              {busy ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </form>
      </FinanceModal>

      <FinanceModal
        isOpen={Boolean(settleTarget)}
        onClose={() => setSettleTarget(null)}
        title={
          settleTarget
            ? `${settleTarget.type === "piutang" ? "Terima Pembayaran Piutang" : "Bayar Utang"}: ${settleTarget.person}`
            : ""
        }
        maxWidth="max-w-sm"
      >
        {settleTarget && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await onMutate(
                {
                  action: "settle_debt",
                  debtId: settleTarget.id,
                  walletId: settleWalletId,
                  amount: settleAmount ? Number(settleAmount) : settleTarget.amount,
                },
                `Pelunasan ${settleTarget.person} dicatat.`
              );
              if (ok) {
                setSettleTarget(null);
                setSettleAmount("");
              }
            }}
            className="space-y-3"
          >
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Nominal (Rp)</label>
              <input
                type="number"
                required
                value={settleAmount}
                onChange={(e) => setSettleAmount(e.target.value)}
                className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)] font-mono"
              />
            </div>
            {wallets.length > 0 && (
              <div>
                <label className="block text-xs text-[var(--text-muted)] mb-1">
                  {settleTarget.type === "piutang" ? "Masuk ke Dana" : "Bayar Pakai Dana"}
                </label>
                <select
                  value={settleWalletId}
                  onChange={(e) => setSettleWalletId(e.target.value)}
                  className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)]"
                >
                  {wallets
                    .filter((w) => !w.locked && (settleTarget.type !== "piutang" || w.role !== "credit"))
                    .map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({formatRp(w.balance)})
                      </option>
                    ))}
                </select>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setSettleTarget(null)} className="px-3 py-1.5 text-xs text-[var(--text-muted)] cursor-pointer">
                Batal
              </button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] font-semibold text-xs cursor-pointer disabled:opacity-50">
                {busy ? "Memproses..." : "Konfirmasi Lunas"}
              </button>
            </div>
          </form>
        )}
      </FinanceModal>

      <FinanceModal
        isOpen={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title={adjustTarget ? `Sesuaikan ${adjustTarget.type === "piutang" ? "Piutang" : "Utang"}: ${adjustTarget.person}` : ""}
        subtitle={adjustTarget ? `Nominal saat ini: ${formatRp(Number(adjustTarget.amount) || 0)}` : ""}
        maxWidth="max-w-sm"
      >
        {adjustTarget && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!adjustAmount) return;
              const signedDelta = (adjustMode === "sub" ? -1 : 1) * (Number(adjustAmount) || 0);
              const ok = await onMutate(
                { action: "adjust_debt", debtId: adjustTarget.id, delta: signedDelta, reason: adjustReason.trim() },
                `Nominal ${adjustTarget.person} disesuaikan.`
              );
              if (ok) {
                setAdjustTarget(null);
                setAdjustAmount("");
                setAdjustReason("");
              }
            }}
            className="space-y-3"
          >
            <div className="grid grid-cols-2 gap-2">
              {([
                { id: "sub", label: "− Kurangi" },
                { id: "add", label: "+ Tambah" },
              ] as const).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setAdjustMode(m.id)}
                  className={`py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                    adjustMode === m.id
                      ? "bg-[var(--amber-tint)] text-[var(--amber)] border-[var(--amber-border)]"
                      : "bg-[var(--inset)] text-[var(--text-muted)] border-[var(--border-subtle)]"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <input
              type="number"
              min="1"
              required
              placeholder="Nominal (Rp)"
              value={adjustAmount}
              onChange={(e) => setAdjustAmount(e.target.value)}
              className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)] font-mono"
            />
            <input
              type="text"
              placeholder="Catatan / Alasan (opsional)"
              value={adjustReason}
              onChange={(e) => setAdjustReason(e.target.value)}
              className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)]"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setAdjustTarget(null)} className="px-3 py-1.5 text-xs text-[var(--text-muted)] cursor-pointer">
                Batal
              </button>
              <button type="submit" disabled={busy || !(Number(adjustAmount) > 0)} className="px-4 py-1.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] font-semibold text-xs cursor-pointer disabled:opacity-50">
                Simpan Perubahan
              </button>
            </div>
          </form>
        )}
      </FinanceModal>

      <FinanceModal
        isOpen={planModalOpen}
        onClose={() => setPlanModalOpen(false)}
        title="Template Alokasi Gajian"
        subtitle={`Total alokasi: ${formatRp(planDraft.reduce((a, x) => a + (Number(x.amount) || 0), 0))} · Sisa harian: ${formatRp(
          Math.max(0, ov.monthlyIncome - planDraft.reduce((a, x) => a + (Number(x.amount) || 0), 0))
        )}`}
        maxWidth="max-w-2xl"
      >
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() =>
              setPlanDraft([
                ...planDraft,
                {
                  id: `pd_${Date.now()}_${planDraft.length}`,
                  label: "",
                  type: "transfer",
                  amount: 0,
                  fromWalletId: "bni",
                  toWalletId: "saqu",
                  billId: "",
                  note: "",
                },
              ])
            }
            className="px-3 py-1 rounded-lg bg-[var(--inset)] border border-[var(--border-default)] text-[var(--text-primary)] text-xs font-semibold cursor-pointer"
          >
            + Tambah Baris
          </button>
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const cleanItems = planDraft
              .filter((it) => String(it.label || "").trim())
              .map((it) => ({ ...it, amount: Math.max(0, Number(it.amount) || 0) }));
            const ok = await onMutate({ action: "save_payday_plan", items: cleanItems }, "Template alokasi gajian disimpan.");
            if (ok) setPlanModalOpen(false);
          }}
          className="space-y-3"
        >
          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {planDraft.map((row, idx) => (
              <div key={row.id || idx} className="p-2.5 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] space-y-2 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Nama pos (mis. Dana Darurat)"
                    value={row.label}
                    onChange={(e) => {
                      const next = [...planDraft];
                      next[idx] = { ...row, label: e.target.value };
                      setPlanDraft(next);
                    }}
                    className="sm:col-span-5 px-2.5 py-1.5 bg-[var(--surface)] border border-[var(--border-default)] rounded-lg text-[var(--text-primary)]"
                  />
                  <select
                    value={row.type}
                    onChange={(e) => {
                      const next = [...planDraft];
                      next[idx] = { ...row, type: e.target.value as DiabloPaydayPlanItem["type"] };
                      setPlanDraft(next);
                    }}
                    className="sm:col-span-3 px-2 py-1.5 bg-[var(--surface)] border border-[var(--border-default)] rounded-lg text-[var(--text-primary)]"
                  >
                    <option value="transfer">Transfer Dompet</option>
                    <option value="bill">Bayar Tagihan</option>
                    <option value="note">Catatan Saja</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    placeholder="Nominal"
                    value={row.amount}
                    onChange={(e) => {
                      const next = [...planDraft];
                      next[idx] = { ...row, amount: Number(e.target.value) || 0 };
                      setPlanDraft(next);
                    }}
                    className="sm:col-span-3 px-2.5 py-1.5 bg-[var(--surface)] border border-[var(--border-default)] rounded-lg text-[var(--text-primary)] font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setPlanDraft(planDraft.filter((_, i) => i !== idx))}
                    className="sm:col-span-1 p-1.5 text-[var(--text-muted)] hover:text-[var(--coral)] flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={row.fromWalletId || ""}
                    onChange={(e) => {
                      const next = [...planDraft];
                      next[idx] = { ...row, fromWalletId: e.target.value };
                      setPlanDraft(next);
                    }}
                    className="px-2 py-1.5 bg-[var(--surface)] border border-[var(--border-default)] rounded-lg text-[var(--text-secondary)]"
                  >
                    <option value="">Dari: (opsional)</option>
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>Dari: {w.name}</option>
                    ))}
                  </select>
                  {row.type === "bill" ? (
                    <select
                      value={row.billId || ""}
                      onChange={(e) => {
                        const next = [...planDraft];
                        next[idx] = { ...row, billId: e.target.value };
                        setPlanDraft(next);
                      }}
                      className="px-2 py-1.5 bg-[var(--surface)] border border-[var(--border-default)] rounded-lg text-[var(--text-secondary)]"
                    >
                      <option value="">Pilih Tagihan</option>
                      {ov.fixedCosts.map((fc) => (
                        <option key={fc.id} value={fc.id}>{fc.name}</option>
                      ))}
                    </select>
                  ) : (
                    <select
                      value={row.toWalletId || ""}
                      onChange={(e) => {
                        const next = [...planDraft];
                        next[idx] = { ...row, toWalletId: e.target.value };
                        setPlanDraft(next);
                      }}
                      className="px-2 py-1.5 bg-[var(--surface)] border border-[var(--border-default)] rounded-lg text-[var(--text-secondary)]"
                    >
                      <option value="">Ke: (opsional)</option>
                      {wallets.map((w) => (
                        <option key={w.id} value={w.id}>Ke: {w.name}</option>
                      ))}
                    </select>
                  )}
                  <input
                    type="text"
                    placeholder="Catatan singkat"
                    value={row.note || ""}
                    onChange={(e) => {
                      const next = [...planDraft];
                      next[idx] = { ...row, note: e.target.value };
                      setPlanDraft(next);
                    }}
                    className="px-2.5 py-1.5 bg-[var(--surface)] border border-[var(--border-default)] rounded-lg text-[var(--text-secondary)]"
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setPlanModalOpen(false)} className="px-3 py-1.5 text-xs text-[var(--text-muted)] cursor-pointer">
              Batal
            </button>
            <button type="submit" disabled={busy} className="px-4 py-1.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] font-semibold text-xs cursor-pointer disabled:opacity-50">
              {busy ? "Menyimpan..." : "Simpan Template"}
            </button>
          </div>
        </form>
      </FinanceModal>

      <FinanceModal
        isOpen={instModalOpen}
        onClose={() => setInstModalOpen(false)}
        title={editingInst ? "Edit Cicilan Berjangka" : "Tambah Cicilan Berjangka"}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!instPerson.trim() && !instLabel.trim()) return;
            const totalNum = Math.max(0, Number(instTotal) || 0);
            const monthlyNum = Math.max(0, Number(instMonthly) || 0);
            const computedMonths =
              monthlyNum > 0 && totalNum > 0 ? Math.max(1, Math.ceil(totalNum / monthlyNum)) : 1;
            const payload = editingInst
              ? {
                  action: "update_installment",
                  installmentId: editingInst.id,
                  patch: {
                    person: instPerson.trim() || editingInst.person,
                    label: instLabel.trim() || `Cicilan ${instPerson.trim() || editingInst.person}`,
                    totalAmount: totalNum,
                    monthlyAmount: monthlyNum,
                    totalMonths: computedMonths,
                    dueDay: Math.min(28, Math.max(1, Number(instDueDay) || 27)),
                    targetWalletId: instTargetWalletId,
                    note: instNote.trim(),
                  },
                }
              : {
                  action: "add_installment",
                  person: instPerson.trim() || instLabel.trim(),
                  label: instLabel.trim() || `Cicilan ${instPerson.trim()}`,
                  totalAmount: totalNum,
                  monthlyAmount: monthlyNum,
                  totalMonths: computedMonths,
                  dueDay: Math.min(28, Math.max(1, Number(instDueDay) || 27)),
                  targetWalletId: instTargetWalletId,
                  note: instNote.trim(),
                };
            const ok = await onMutate(payload, "Cicilan berjangka disimpan.");
            if (ok) {
              setInstModalOpen(false);
              setEditingInst(null);
            }
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Nama Orang</label>
              <input type="text" required placeholder="Misal: Budi" value={instPerson} onChange={(e) => setInstPerson(e.target.value)} className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)]" />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Label Cicilan</label>
              <input type="text" placeholder="Cicilan Laptop" value={instLabel} onChange={(e) => setInstLabel(e.target.value)} className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)]" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Total Pokok (Rp)</label>
              <input type="number" min="1" required placeholder="10000000" value={instTotal} onChange={(e) => setInstTotal(e.target.value)} className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)] font-mono" />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Cicilan / Bulan (Rp)</label>
              <input type="number" min="1" required placeholder="1000000" value={instMonthly} onChange={(e) => setInstMonthly(e.target.value)} className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)] font-mono" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Tanggal Jatuh Tempo</label>
              <input type="number" min="1" max="28" required value={instDueDay} onChange={(e) => setInstDueDay(e.target.value)} className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)] font-mono" />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Masuk ke Dompet</label>
              <select value={instTargetWalletId} onChange={(e) => setInstTargetWalletId(e.target.value)} className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)]">
                <option value="">Pilih Dompet Tujuan</option>
                {wallets.filter((w) => !w.locked && w.role !== "credit").map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
            </div>
          </div>
          <input type="text" placeholder="Catatan (opsional)" value={instNote} onChange={(e) => setInstNote(e.target.value)} className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)]" />
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setInstModalOpen(false)} className="px-3 py-1.5 text-xs text-[var(--text-muted)] cursor-pointer">
              Batal
            </button>
            <button type="submit" disabled={busy} className="px-4 py-1.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] font-semibold text-xs cursor-pointer disabled:opacity-50">
              Simpan Cicilan
            </button>
          </div>
        </form>
      </FinanceModal>

      <FinanceModal
        isOpen={Boolean(payInstTarget)}
        onClose={() => setPayInstTarget(null)}
        title={payInstTarget ? `Terima Cicilan: ${payInstTarget.label || payInstTarget.person}` : ""}
        maxWidth="max-w-sm"
      >
        {payInstTarget && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const ok = await onMutate(
                {
                  action: "pay_installment",
                  installmentId: payInstTarget.id,
                  amount: Number(payInstAmount) || payInstTarget.monthlyAmount || 0,
                  walletId: payInstWalletId,
                  logTx: payInstLogTx,
                  note: payInstNote.trim(),
                },
                `Cicilan ${payInstTarget.label || payInstTarget.person} diterima.`
              );
              if (ok) {
                setPayInstTarget(null);
                setPayInstAmount("");
                setPayInstNote("");
              }
            }}
            className="space-y-3"
          >
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Nominal Diterima (Rp)</label>
              <input type="number" min="1" required value={payInstAmount} onChange={(e) => setPayInstAmount(e.target.value)} className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)] font-mono" />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">Masuk ke Sumber Dana</label>
              <select value={payInstWalletId} onChange={(e) => setPayInstWalletId(e.target.value)} className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)]">
                {wallets.filter((w) => !w.locked && w.role !== "credit").map((w) => (
                  <option key={w.id} value={w.id}>{w.name} ({formatRp(w.balance)})</option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
              <input type="checkbox" checked={payInstLogTx} onChange={(e) => setPayInstLogTx(e.target.checked)} />
              <span>Catat pemasukan &amp; tambah saldo dompet</span>
            </label>
            <input type="text" placeholder="Catatan (opsional)" value={payInstNote} onChange={(e) => setPayInstNote(e.target.value)} className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)]" />
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setPayInstTarget(null)} className="px-3 py-1.5 text-xs text-[var(--text-muted)] cursor-pointer">
                Batal
              </button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 rounded-xl bg-[var(--sage)] text-white font-semibold text-xs cursor-pointer disabled:opacity-50">
                Catat Cicilan Masuk
              </button>
            </div>
          </form>
        )}
      </FinanceModal>

      <FinanceModal
        isOpen={wishModalOpen}
        onClose={() => setWishModalOpen(false)}
        title={editingWish ? "Edit Barang Incaran" : "Tambah Barang Incaran"}
        maxWidth="max-w-sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!wishName.trim()) return;
            const payload = editingWish
              ? {
                  action: "update_wishlist",
                  wishlistId: editingWish.id,
                  patch: {
                    name: wishName.trim(),
                    price: Number(wishPrice) || 0,
                    saved: Number(wishSaved) || 0,
                    url: wishUrl.trim(),
                    priority: wishPriority,
                    note: wishNote.trim(),
                  },
                }
              : {
                  action: "add_wishlist",
                  name: wishName.trim(),
                  price: Number(wishPrice) || 0,
                  saved: Number(wishSaved) || 0,
                  url: wishUrl.trim(),
                  priority: wishPriority,
                  note: wishNote.trim(),
                };
            const ok = await onMutate(payload, `Wishlist "${wishName.trim()}" disimpan.`);
            if (ok) {
              setWishModalOpen(false);
              setEditingWish(null);
            }
          }}
          className="space-y-3"
        >
          <input type="text" required placeholder="Nama Barang" value={wishName} onChange={(e) => setWishName(e.target.value)} className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)]" />
          <div className="grid grid-cols-2 gap-2">
            <input type="number" min="0" placeholder="Harga (Rp)" value={wishPrice} onChange={(e) => setWishPrice(e.target.value)} className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)] font-mono" />
            <input type="number" min="0" placeholder="Sudah Terkumpul" value={wishSaved} onChange={(e) => setWishSaved(e.target.value)} className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)] font-mono" />
          </div>
          <select value={wishPriority} onChange={(e) => setWishPriority(e.target.value)} className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)]">
            <option value="high">Prioritas Tinggi</option>
            <option value="medium">Sedang</option>
            <option value="low">Santai</option>
          </select>
          <input type="url" placeholder="Link Produk (opsional)" value={wishUrl} onChange={(e) => setWishUrl(e.target.value)} className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)]" />
          <input type="text" placeholder="Catatan (opsional)" value={wishNote} onChange={(e) => setWishNote(e.target.value)} className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)]" />
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setWishModalOpen(false)} className="px-3 py-1.5 text-xs text-[var(--text-muted)] cursor-pointer">
              Batal
            </button>
            <button type="submit" disabled={busy} className="px-4 py-1.5 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] font-semibold text-xs cursor-pointer disabled:opacity-50">
              Simpan Item
            </button>
          </div>
        </form>
      </FinanceModal>

      <FinanceModal
        isOpen={Boolean(buyWishTarget)}
        onClose={() => setBuyWishTarget(null)}
        title={buyWishTarget ? `Beli Item: ${buyWishTarget.name}` : ""}
        maxWidth="max-w-sm"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!buyWishTarget) return;
            const ok = await onMutate(
              {
                action: "buy_wishlist",
                wishlistId: buyWishTarget.id,
                walletId: buyWishLogTx ? buyWishWalletId : "",
                amount: Number(buyWishAmount) || buyWishTarget.price || 0,
                logTx: buyWishLogTx,
              },
              `Wishlist "${buyWishTarget.name}" ditandai dibeli.`
            );
            if (ok) setBuyWishTarget(null);
          }}
          className="space-y-3"
        >
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">Nominal Beli (Rp)</label>
            <input type="number" min="1" required value={buyWishAmount} onChange={(e) => setBuyWishAmount(e.target.value)} className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)] font-mono" />
          </div>
          <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <input type="checkbox" checked={buyWishLogTx} onChange={(e) => setBuyWishLogTx(e.target.checked)} />
            <span>Catat pengeluaran &amp; potong saldo dompet</span>
          </label>
          {buyWishLogTx && (
            <select value={buyWishWalletId} onChange={(e) => setBuyWishWalletId(e.target.value)} className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)]">
              {wallets.filter((w) => !w.locked).map((w) => (
                <option key={w.id} value={w.id}>{w.name} ({formatRp(w.balance)})</option>
              ))}
            </select>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setBuyWishTarget(null)} className="px-3 py-1.5 text-xs text-[var(--text-muted)] cursor-pointer">
              Batal
            </button>
            <button type="submit" disabled={busy} className="px-4 py-1.5 rounded-xl bg-[var(--sage)] text-white font-semibold text-xs cursor-pointer disabled:opacity-50">
              Konfirmasi Dibeli
            </button>
          </div>
        </form>
      </FinanceModal>
    </div>
  );
}
