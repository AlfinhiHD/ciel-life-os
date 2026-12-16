"use client";

import React, { useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  CreditCard,
  MessageSquare,
  Plus,
  ShieldCheck,
  Trash2,
  User,
  Wallet,
} from "lucide-react";
import { AgentBadge, formatRp } from "./FinanceUi";
import {
  AGENT_STYLE_OPTIONS,
  buildAgentPreview,
  computeNetMonthlySavings,
  normalizeAgent,
  type DiabloAgentStyle,
  type DiabloFixedCost,
  type FinanceOverview,
} from "@/lib/finance";

interface AturTabProps {
  ov: FinanceOverview;
  busy: boolean;
  onSaveProfile: (patch: {
    ownerName: string;
    monthlyIncome: number;
    paydayDate: number;
    fixedCosts: DiabloFixedCost[];
    agent: {
      name: string;
      userCall: string;
      style: DiabloAgentStyle;
      customPrompt: string;
    };
  }) => Promise<boolean>;
}

export function AturTab({ ov, busy, onSaveProfile }: AturTabProps) {
  const [ownerName, setOwnerName] = useState(ov.ownerName || "Alfin");
  const [monthlyIncome, setMonthlyIncome] = useState(String(ov.monthlyIncome || ""));
  const [paydayDate, setPaydayDate] = useState(String(ov.paydayDate || "25"));
  const [fixedCosts, setFixedCosts] = useState<DiabloFixedCost[]>(ov.fixedCosts || []);

  const initAgent = normalizeAgent(ov.agent);
  const [agentName, setAgentName] = useState(initAgent.name);
  const [agentUserCall, setAgentUserCall] = useState(initAgent.userCall);
  const [agentStyle, setAgentStyle] = useState<DiabloAgentStyle>(initAgent.style);
  const [agentCustomPrompt, setAgentCustomPrompt] = useState(initAgent.customPrompt);

  const [newCostName, setNewCostName] = useState("");
  const [newCostAmount, setNewCostAmount] = useState("");
  const [newCostDueDay, setNewCostDueDay] = useState("");
  const [newCostCycle, setNewCostCycle] = useState("1");

  useEffect(() => {
    setOwnerName(ov.ownerName || "Alfin");
    setMonthlyIncome(String(ov.monthlyIncome || ""));
    setPaydayDate(String(ov.paydayDate || "25"));
    setFixedCosts(ov.fixedCosts || []);
    const ag = normalizeAgent(ov.agent);
    setAgentName(ag.name);
    setAgentUserCall(ag.userCall);
    setAgentStyle(ag.style);
    setAgentCustomPrompt(ag.customPrompt);
  }, [ov.ownerName, ov.monthlyIncome, ov.paydayDate, ov.fixedCosts, ov.agent]);

  function handleAddFixedCost() {
    if (!newCostName.trim() || !newCostAmount) return;
    const cycleMonths = Math.max(1, Number(newCostCycle) || 1);
    const dueDayNum = Number(newCostDueDay);
    const newCost: DiabloFixedCost = {
      id: `fc_${Date.now()}`,
      name: newCostName.trim(),
      amount: Number(newCostAmount) || 0,
      dueDay: dueDayNum >= 1 && dueDayNum <= 31 ? dueDayNum : null,
      cycleMonths,
      isSinkingFund: cycleMonths > 1,
    };
    setFixedCosts([...fixedCosts, newCost]);
    setNewCostName("");
    setNewCostAmount("");
    setNewCostDueDay("");
    setNewCostCycle("1");
  }

  const incomeNum = Number(monthlyIncome) || 0;
  const totalFixed = fixedCosts.reduce((acc, c) => acc + (Number(c.amount) || 0), 0);
  const { totalSavings: totalMonthlySavings, excludedSinkingPots } = computeNetMonthlySavings(
    fixedCosts,
    ov.savingsPots || []
  );
  const netDiscretionary = Math.max(0, incomeNum - totalFixed - totalMonthlySavings);
  const estDailySafe = Math.round(netDiscretionary / 30);

  const allocTotal = Math.max(1, incomeNum, totalFixed + totalMonthlySavings + netDiscretionary);
  const fixedPct = Math.round((totalFixed / allocTotal) * 100);
  const savePct = Math.round((totalMonthlySavings / allocTotal) * 100);
  const freePct = Math.max(0, 100 - fixedPct - savePct);

  const displayName = ownerName || ov.ownerName || "Alfin";
  const draftAgent = normalizeAgent({
    name: agentName,
    userCall: agentUserCall,
    style: agentStyle,
    customPrompt: agentCustomPrompt,
  });
  const liveAgentPreview = buildAgentPreview(draftAgent, displayName);

  return (
    <div className="space-y-4 w-full">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-primary)]">Pengaturan Pundi-pundi</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Kelola profil, personalisasi agen AI, pendapatan bulanan, siklus gajian, dan tagihan tetap.
          </p>
        </div>
        <AgentBadge name={draftAgent.name} />
      </div>

      {/* 2-Column Desktop Workspace: Left Form + Right Sticky Live Simulation & Sync */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <form
          id="finance-atur-form"
          onSubmit={async (e) => {
            e.preventDefault();
            await onSaveProfile({
              ownerName: ownerName.trim(),
              monthlyIncome: Number(monthlyIncome) || 0,
              paydayDate: Math.min(28, Math.max(1, Number(paydayDate) || 25)),
              fixedCosts: fixedCosts.map((c) => ({ ...c, amount: Number(c.amount) || 0 })),
              agent: {
                name: draftAgent.name,
                userCall: draftAgent.userCall,
                style: draftAgent.style,
                customPrompt: draftAgent.customPrompt,
              },
            });
          }}
          className="xl:col-span-7 space-y-4 min-w-0"
        >
        {/* Personalisasi Agen AI */}
        <section id="agen" className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 sm:p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[var(--amber)]" aria-hidden="true" />
              <span>Personalisasi Agen AI</span>
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Ubah nama asisten, cara menyapa kamu, dan gaya bahasanya di dashboard maupun advisor AI.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="agent-name" className="block text-xs text-[var(--text-secondary)] font-medium mb-1">
                Nama Agen
              </label>
              <input
                id="agent-name"
                type="text"
                maxLength={32}
                placeholder="Contoh: Diablo, Jarvis, Rina"
                value={agentName}
                onChange={(e) => setAgentName(e.target.value)}
                className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-sm text-[var(--text-primary)] font-medium focus:outline-none focus:border-[var(--amber)]"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {["Diablo", "Ciel", "Jarvis", "Rina", "Kael"].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAgentName(preset)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                      agentName === preset
                        ? "bg-[var(--amber-tint)] text-[var(--amber)] border-[var(--amber-border)]"
                        : "bg-[var(--inset)] text-[var(--text-muted)] border-[var(--border-subtle)]"
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="agent-call" className="block text-xs text-[var(--text-secondary)] font-medium mb-1">
                Panggilan ke Kamu
              </label>
              <input
                id="agent-call"
                type="text"
                maxLength={24}
                placeholder="Contoh: Tuan, Bos, Bro, Kak"
                value={agentUserCall}
                onChange={(e) => setAgentUserCall(e.target.value)}
                className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-sm text-[var(--text-primary)] font-medium focus:outline-none focus:border-[var(--amber)]"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {[
                  { label: "Tuan", val: "Tuan" },
                  { label: "Bos", val: "Bos" },
                  { label: "Bro", val: "Bro" },
                  { label: "Kak", val: "Kak" },
                  { label: "Pakai Nama", val: "{nama}" },
                ].map((chip) => (
                  <button
                    key={chip.val}
                    type="button"
                    onClick={() => setAgentUserCall(chip.val)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer ${
                      agentUserCall === chip.val
                        ? "bg-[var(--amber-tint)] text-[var(--amber)] border-[var(--amber-border)]"
                        : "bg-[var(--inset)] text-[var(--text-muted)] border-[var(--border-subtle)]"
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs text-[var(--text-secondary)] font-medium">Gaya Bicara</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {AGENT_STYLE_OPTIONS.map((opt) => {
                const active = agentStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAgentStyle(opt.id)}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      active
                        ? "bg-[var(--active)] border-[var(--amber)] text-[var(--text-primary)]"
                        : "bg-[var(--inset)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-default)]"
                    }`}
                  >
                    <div className="text-xs font-semibold text-[var(--text-primary)]">{opt.label}</div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">{opt.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="agent-custom-prompt" className="block text-xs text-[var(--text-secondary)] font-medium mb-1">
              Instruksi Gaya Tambahan (Opsional)
            </label>
            <textarea
              id="agent-custom-prompt"
              rows={2}
              maxLength={260}
              placeholder="Misal: pakai bahasa Jawa halus, sering ingatkan target tabungan motor, atau jangan terlalu kaku."
              value={agentCustomPrompt}
              onChange={(e) => setAgentCustomPrompt(e.target.value)}
              className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)] resize-none focus:outline-none focus:border-[var(--amber)]"
            />
          </div>

          <div className="p-3 rounded-xl bg-[var(--inset)] border border-[var(--border-default)] flex items-start gap-3">
            <AgentBadge name={draftAgent.name} />
            <div className="min-w-0">
              <div className="text-[11px] font-semibold text-[var(--amber)]">
                Preview sapaan {draftAgent.name}
              </div>
              <p className="text-xs text-[var(--text-primary)] mt-0.5 leading-relaxed">
                &ldquo;{liveAgentPreview}&rdquo;
              </p>
            </div>
          </div>
        </section>

        {/* Profil & Siklus Gajian */}
        <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 sm:p-5 space-y-4">
          <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
            <User className="w-4 h-4 text-[var(--amber)]" aria-hidden="true" />
            <span>Profil &amp; Siklus Gajian</span>
          </h2>

          <div>
            <label htmlFor="owner-name" className="block text-xs text-[var(--text-secondary)] font-medium mb-1">
              Nama Panggilan
            </label>
            <input
              id="owner-name"
              type="text"
              placeholder="Contoh: Alfin"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              className="w-full px-3 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-sm text-[var(--text-primary)] font-medium"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[var(--border-subtle)]">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="monthly-income" className="text-xs text-[var(--text-secondary)] font-medium flex items-center gap-1.5">
                  <Wallet className="w-3.5 h-3.5 text-[var(--amber)]" aria-hidden="true" />
                  <span>Gaji Bulanan (Rp)</span>
                </label>
                {incomeNum > 0 && (
                  <span className="text-xs text-[var(--sage)] font-mono tabular-nums font-semibold">
                    {formatRp(incomeNum)}
                  </span>
                )}
              </div>

              <div className="relative flex items-center">
                <span className="absolute left-3 text-xs font-mono font-bold text-[var(--text-muted)] pointer-events-none">
                  Rp
                </span>
                <input
                  id="monthly-income"
                  type="number"
                  required
                  value={monthlyIncome}
                  onChange={(e) => setMonthlyIncome(e.target.value)}
                  className="w-full pl-9 pr-16 py-2 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-sm text-[var(--text-primary)] font-mono font-semibold"
                />
                <div className="absolute right-1.5 flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setMonthlyIncome((v) => String(Math.max(0, (Number(v) || 0) - 500000)))}
                    className="w-7 h-7 rounded-lg bg-[var(--surface)] border border-[var(--border-default)] text-[var(--text-secondary)] flex items-center justify-center cursor-pointer"
                    aria-label="Kurangi 500 ribu"
                  >
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setMonthlyIncome((v) => String((Number(v) || 0) + 500000))}
                    className="w-7 h-7 rounded-lg bg-[var(--surface)] border border-[var(--border-default)] text-[var(--text-secondary)] flex items-center justify-center cursor-pointer"
                    aria-label="Tambah 500 ribu"
                  >
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                {[
                  { label: "+500rb", val: 500000 },
                  { label: "+1 Jt", val: 1000000 },
                  { label: "+2 Jt", val: 2000000 },
                  { label: "+5 Jt", val: 5000000 },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => setMonthlyIncome((v) => String((Number(v) || 0) + chip.val))}
                    className="px-2 py-1 rounded-lg bg-[var(--inset)] hover:bg-[var(--amber-tint)] hover:text-[var(--amber)] text-[11px] text-[var(--text-secondary)] font-mono border border-[var(--border-subtle)] cursor-pointer"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="payday-date" className="text-xs text-[var(--text-secondary)] font-medium">
                  Tanggal Gajian (1 - 28)
                </label>
                <span className="text-xs text-[var(--text-muted)] font-mono">Siklus: Tgl {paydayDate}</span>
              </div>

              <div className="flex items-center">
                <button
                  type="button"
                  onClick={() => setPaydayDate((v) => String(Math.max(1, (Number(v) || 25) - 1)))}
                  className="w-9 h-9 rounded-l-xl bg-[var(--inset)] text-[var(--text-primary)] font-bold border-y border-l border-[var(--border-default)] cursor-pointer"
                >
                  -
                </button>
                <input
                  id="payday-date"
                  type="number"
                  min="1"
                  max="28"
                  required
                  value={paydayDate}
                  onChange={(e) => setPaydayDate(e.target.value)}
                  className="w-full h-9 bg-[var(--inset)] border-y border-[var(--border-default)] text-center text-sm text-[var(--text-primary)] font-mono font-bold"
                />
                <button
                  type="button"
                  onClick={() => setPaydayDate((v) => String(Math.min(28, (Number(v) || 25) + 1)))}
                  className="w-9 h-9 rounded-r-xl bg-[var(--inset)] text-[var(--text-primary)] font-bold border-y border-r border-[var(--border-default)] cursor-pointer"
                >
                  +
                </button>
              </div>

              <div className="flex items-center gap-1.5 mt-2">
                {["25", "28", "1"].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setPaydayDate(d)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border cursor-pointer ${
                      String(paydayDate) === d
                        ? "bg-[var(--amber-tint)] text-[var(--amber)] border-[var(--amber-border)] font-semibold"
                        : "bg-[var(--inset)] text-[var(--text-muted)] border-[var(--border-subtle)]"
                    }`}
                  >
                    Tgl {d}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Tagihan Tetap */}
        <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[var(--amber)]" aria-hidden="true" />
              <span>Tagihan Tetap (Fixed Costs)</span>
            </h2>
            <span className="text-xs text-[var(--text-muted)] font-mono">
              Total: <strong className="text-[var(--text-primary)]">{formatRp(totalFixed)}</strong>
            </span>
          </div>

          {fixedCosts.length === 0 ? (
            <div className="p-3.5 text-center text-xs text-[var(--text-muted)] bg-[var(--inset)] border border-[var(--border-subtle)] rounded-xl">
              Belum ada tagihan tetap. Tambahkan di bawah.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)] rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] overflow-hidden">
              {fixedCosts.map((cost) => (
                <div key={cost.id} className="p-3 flex items-center justify-between text-xs gap-2">
                  <div className="min-w-0">
                    <span className="font-semibold text-[var(--text-primary)] block truncate">{cost.name}</span>
                    {(cost.dueDay || cost.nextDueDate || cost.cycleMonths > 1) && (
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {cost.dueDay ? `Tgl ${cost.dueDay}` : ""}
                        {cost.cycleMonths > 1 ? ` · per ${cost.cycleMonths} bln` : " · Bulanan"}
                        {cost.nextDueDate ? ` · Berikutnya ${cost.nextDueDate}` : ""}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="font-mono tabular-nums text-[var(--text-primary)] font-semibold">
                      {formatRp(cost.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setFixedCosts(fixedCosts.filter((c) => c.id !== cost.id))}
                      aria-label={`Hapus tagihan ${cost.name}`}
                      className="text-[var(--text-muted)] hover:text-[var(--coral)] p-1 rounded-lg hover:bg-[var(--coral-tint)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="pt-2.5 border-t border-[var(--border-subtle)] space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-6 gap-2">
              <input
                type="text"
                placeholder="Nama tagihan (misal: Kos, WiFi)"
                value={newCostName}
                onChange={(e) => setNewCostName(e.target.value)}
                className="sm:col-span-3 px-3 py-1.5 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)]"
              />
              <input
                type="number"
                placeholder="Nominal/bln (Rp)"
                value={newCostAmount}
                onChange={(e) => setNewCostAmount(e.target.value)}
                className="sm:col-span-2 px-3 py-1.5 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)] font-mono"
              />
              <input
                type="number"
                min="1"
                max="31"
                placeholder="Tgl (1-28)"
                value={newCostDueDay}
                onChange={(e) => setNewCostDueDay(e.target.value)}
                className="sm:col-span-1 px-2.5 py-1.5 bg-[var(--inset)] border border-[var(--border-default)] rounded-xl text-xs text-[var(--text-primary)] font-mono"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                <span>Siklus:</span>
                {[
                  { v: "1", l: "Bulanan" },
                  { v: "3", l: "Per 3 Bln" },
                  { v: "4", l: "Per 4 Bln" },
                ].map((opt) => (
                  <button
                    key={opt.v}
                    type="button"
                    onClick={() => setNewCostCycle(opt.v)}
                    className={`px-2.5 py-1 rounded-lg border cursor-pointer ${
                      newCostCycle === opt.v
                        ? "bg-[var(--amber-tint)] text-[var(--amber)] border-[var(--amber-border)] font-semibold"
                        : "bg-[var(--inset)] text-[var(--text-muted)] border-[var(--border-subtle)]"
                    }`}
                  >
                    {opt.l}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleAddFixedCost}
                disabled={!newCostName.trim() || !newCostAmount}
                className="px-3.5 py-1.5 bg-[var(--inset)] hover:bg-[var(--elevated)] disabled:opacity-40 text-[var(--text-primary)] border border-[var(--border-default)] text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[var(--amber)]" aria-hidden="true" />
                <span>Tambah Tagihan</span>
              </button>
            </div>
          </div>
        </section>

          <div className="flex justify-end xl:hidden">
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] font-semibold text-xs cursor-pointer disabled:opacity-50"
            >
              {busy ? "Menyimpan..." : "Simpan Pengaturan"}
            </button>
          </div>
        </form>

        {/* Right Sticky Column: Live Allocation Simulation + Save + Sync Status */}
        <aside className="xl:col-span-5 xl:sticky xl:top-4 space-y-4 order-first xl:order-last min-w-0">
          {/* LIVE VISUAL ALLOCATION VAULT */}
          <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Simulasi Alokasi Bulanan
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Estimasi jatah harian normal:{" "}
                  <strong className="font-mono tabular-nums text-[var(--sage)]">
                    ~{formatRp(estDailySafe)}/hari
                  </strong>
                </p>
              </div>
              <div className="text-right">
                <span className="text-[11px] text-[var(--text-muted)] block">Sisa Bebas Pakai</span>
                <span className="text-lg font-bold font-mono tabular-nums text-[var(--sage)]">
                  {formatRp(netDiscretionary)}
                </span>
              </div>
            </div>

            <div className="h-2.5 w-full rounded-full bg-[var(--track-bg)] border border-[var(--border-subtle)] overflow-hidden flex">
              {fixedPct > 0 && <div style={{ width: `${fixedPct}%` }} className="bg-[var(--coral)]" title="Tagihan Tetap" />}
              {savePct > 0 && <div style={{ width: `${savePct}%` }} className="bg-[var(--amber)]" title="Alokasi Tabungan" />}
              {freePct > 0 && <div style={{ width: `${freePct}%` }} className="bg-[var(--sage)]" title="Sisa Bebas Pakai" />}
            </div>

            <div className="flex flex-wrap gap-2 text-xs text-[var(--text-primary)]">
              <span className="px-2.5 py-1 rounded-lg bg-[var(--inset)] border border-[var(--border-subtle)]">
                Gaji: <strong className="font-mono tabular-nums">{formatRp(incomeNum)}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--coral-tint)] border border-[var(--coral-border)]">
                <span className="w-2 h-2 rounded-full bg-[var(--coral)] inline-block" />
                Tagihan {fixedPct}%: <strong className="font-mono tabular-nums text-[var(--coral)]">{formatRp(totalFixed)}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--amber-tint)] border border-[var(--amber-border)]">
                <span className="w-2 h-2 rounded-full bg-[var(--amber)] inline-block" />
                Tabungan {savePct}%: <strong className="font-mono tabular-nums text-[var(--amber)]">{formatRp(totalMonthlySavings)}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--sage-tint)] border border-[var(--sage-border)]">
                <span className="w-2 h-2 rounded-full bg-[var(--sage)] inline-block" />
                Bebas {freePct}%
              </span>
            </div>

            {excludedSinkingPots.length > 0 && (
              <p className="text-[11px] text-[var(--text-muted)]">
                {excludedSinkingPots.map((x) => `${x.potName} (${formatRp(x.monthly)}/bln)`).join(", ")} sudah dihitung di Tagihan Tetap agar tidak terpotong dua kali.
              </p>
            )}

            <div className="hidden xl:flex pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="submit"
                form="finance-atur-form"
                disabled={busy}
                className="w-full py-2.5 px-4 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] font-semibold text-xs cursor-pointer hover:opacity-90 active:scale-[0.98] disabled:opacity-50 transition-all"
              >
                {busy ? "Menyimpan..." : "Simpan Pengaturan"}
              </button>
            </div>
          </section>

          {/* Akun & Koneksi Telegram */}
          <section className="rounded-2xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[var(--amber)]" aria-hidden="true" />
                <span>Akun &amp; Koneksi Diablo Sync</span>
              </h2>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-[var(--sage-tint)] text-[var(--sage)] border border-[var(--sage-border)]">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--sage)]" aria-hidden="true" />
                <span>{ov.isDemo ? "Mode Demo" : "Aktif Terhubung"}</span>
              </span>
            </div>

            <div className="p-3 rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] flex items-center gap-3">
              <AgentBadge name={draftAgent.name} />
              <div>
                <div className="font-semibold text-sm text-[var(--text-primary)] flex items-center gap-2">
                  <span>{displayName}</span>
                  {ov.telegramUsername && (
                    <span className="text-xs text-[var(--text-muted)] font-mono font-normal">
                      (@{ov.telegramUsername})
                    </span>
                  )}
                </div>
                <div className="text-xs text-[var(--text-muted)] font-mono mt-0.5">
                  Siklus: Tgl {paydayDate} · DB: Neon Shared Public
                </div>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
