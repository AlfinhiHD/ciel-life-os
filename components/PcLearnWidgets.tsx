"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  Cable,
  CheckCircle2,
  Cpu,
  ExternalLink,
  Gauge,
  Loader2,
  Monitor,
  MousePointerClick,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { showCielToast } from "@/components/CielToast";
import {
  PC_ANATOMY_PARTS,
  PC_BUILD_TIERS,
  PC_CPU_CATALOG,
  PC_GPU_CATALOG,
  PC_MONITOR_PANELS,
  PC_MONITOR_PROFILES,
  PC_MOUSE_GRIPS,
  PC_MOUSE_SENSORS,
  PC_PERIPHERAL_UPGRADES,
  PC_WORKFLOW_SCENARIOS,
  USER_OWNED_GEAR,
  buildBundleWishlistPayload,
  buildWishlistPayload,
  computeBottleneckSimulation,
  computeEdpiMetrics,
  formatIdr,
  summarizeBuildSelection,
  type BuildSlot,
  type PcMonitorProfile,
  type PcWorkflowScenario,
  type WishlistPayload,
} from "@/lib/pc-build-data";

/* -------------------------------------------------------------------------- */
/* 1. PC Anatomy Explorer (8 core parts + 4 data-flow scenarios)               */
/* -------------------------------------------------------------------------- */

export function PcAnatomyExplorer() {
  const [scenarioId, setScenarioId] =
    useState<PcWorkflowScenario["id"]>("gaming-240hz");
  const [selectedPartId, setSelectedPartId] = useState<string>("cpu");

  const scenario = useMemo(
    () =>
      PC_WORKFLOW_SCENARIOS.find((s) => s.id === scenarioId) ||
      PC_WORKFLOW_SCENARIOS[0],
    [scenarioId]
  );

  const selectedPart = useMemo(
    () =>
      PC_ANATOMY_PARTS.find((p) => p.id === selectedPartId) ||
      PC_ANATOMY_PARTS[0],
    [selectedPartId]
  );

  const activeSet = useMemo(
    () => new Set(scenario.activeParts),
    [scenario.activeParts]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {PC_WORKFLOW_SCENARIOS.map((sc) => {
          const active = sc.id === scenarioId;
          return (
            <button
              key={sc.id}
              type="button"
              onClick={() => {
                setScenarioId(sc.id);
                if (!sc.activeParts.includes(selectedPartId)) {
                  setSelectedPartId(sc.activeParts[0] || "cpu");
                }
              }}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors motion-reduce:transition-none ${
                active
                  ? "bg-[var(--amber)] border-[var(--amber)] text-[var(--amber-ink)]"
                  : "bg-[var(--surface)] border-[var(--border-default)] text-[var(--text-secondary)] hover:border-[var(--amber-border)]"
              }`}
            >
              {sc.label}
            </button>
          );
        })}
      </div>

      <div className="rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)] p-3 space-y-2">
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          {scenario.summary}
        </p>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
          {scenario.pathLabels.map((lbl, idx) => (
            <React.Fragment key={lbl}>
              <span className="px-2 py-0.5 rounded-md bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)] font-semibold">
                {lbl}
              </span>
              {idx < scenario.pathLabels.length - 1 ? (
                <ArrowRight
                  aria-hidden="true"
                  className="w-3 h-3 text-[var(--text-muted)] shrink-0"
                />
              ) : null}
            </React.Fragment>
          ))}
        </div>
        <div className="text-[11px] text-[var(--text-muted)]">
          Fokus bottleneck:{" "}
          <span className="text-[var(--text-primary)] font-medium">
            {scenario.bottleneckWatch}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {PC_ANATOMY_PARTS.map((part) => {
          const isSelected = part.id === selectedPartId;
          const isInScenario = activeSet.has(part.id);
          const isConnected = selectedPart.talksTo.includes(part.id);
          return (
            <button
              key={part.id}
              type="button"
              onClick={() => setSelectedPartId(part.id)}
              className={`text-left rounded-xl border p-2.5 cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                isSelected
                  ? "bg-[var(--amber-tint)] border-[var(--amber)]"
                  : isConnected
                    ? "bg-[var(--surface)] border-[var(--amber-border)]"
                    : isInScenario
                      ? "bg-[var(--surface)] border-[var(--border-default)]"
                      : "bg-[var(--surface)]/50 border-[var(--border-subtle)] opacity-60"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono text-[10px] font-bold uppercase text-[var(--amber)]">
                  {part.shortName}
                </span>
                {isConnected && !isSelected ? (
                  <span className="text-[9.5px] font-mono text-[var(--text-muted)]">
                    terhubung
                  </span>
                ) : null}
              </div>
              <div className="text-xs font-bold text-[var(--text-primary)] mt-0.5 leading-snug">
                {part.name}
              </div>
              <div className="text-[10.5px] text-[var(--text-muted)] mt-0.5 line-clamp-2 leading-snug">
                {part.priceGuide}
              </div>
            </button>
          );
        })}
      </div>

      <div className="rounded-xl bg-[var(--surface)] border border-[var(--border-default)] p-3.5 space-y-2 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <strong className="text-[var(--text-primary)] text-sm">
            {selectedPart.name}
          </strong>
          <span className="font-mono text-[10.5px] px-2 py-0.5 rounded-md bg-[var(--inset)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
            {selectedPart.keyMetric}
          </span>
        </div>
        <p className="text-[var(--text-secondary)] leading-relaxed">
          {selectedPart.detail}
        </p>
        <div className="pt-1.5 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-[11px]">
          <span className="text-[var(--coral)]">
            Jika bermasalah: {selectedPart.ifDegraded}
          </span>
        </div>
        <div className="text-[11px] text-[var(--text-muted)]">
          Kisaran harga lokal: <span className="font-mono text-[var(--text-primary)]">{selectedPart.priceGuide}</span>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Dual GPU Tier & Price Comparator                                         */
/* -------------------------------------------------------------------------- */

export function PcGpuComparator() {
  const [gpuAId, setGpuAId] = useState<string>("rtx-5060");
  const [gpuBId, setGpuBId] = useState<string>("rx-9060-xt-16");

  const gpuA = useMemo(
    () => PC_GPU_CATALOG.find((g) => g.id === gpuAId) || PC_GPU_CATALOG[0],
    [gpuAId]
  );
  const gpuB = useMemo(
    () => PC_GPU_CATALOG.find((g) => g.id === gpuBId) || PC_GPU_CATALOG[4],
    [gpuBId]
  );

  const maxEsports = 420;
  const maxAaa = 155;
  const maxBw = 700;
  const priceDiff = gpuB.priceIdr - gpuA.priceIdr;

  const renderBar = (
    label: string,
    valA: number,
    valB: number,
    max: number,
    unit: string
  ) => (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-semibold text-[var(--text-primary)]">{label}</span>
        <span className="font-mono text-[var(--text-muted)] tabular-nums">
          {valA} {unit} vs {valB} {unit}
        </span>
      </div>
      <div className="space-y-1">
        <div className="h-2 rounded-full bg-[var(--track-bg)] overflow-hidden">
          <div
            className="h-full rounded-full bg-[var(--amber)] transition-all duration-300 motion-reduce:transition-none"
            style={{ width: `${Math.min(100, (valA / max) * 100)}%` }}
          />
        </div>
        <div className="h-2 rounded-full bg-[var(--track-bg)] overflow-hidden">
          <div
            className="h-full rounded-full bg-[var(--sage)] transition-all duration-300 motion-reduce:transition-none"
            style={{ width: `${Math.min(100, (valB / max) * 100)}%` }}
          />
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="space-y-1 block">
          <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--amber)] font-semibold">
            GPU A (Bar Kuning)
          </span>
          <select
            value={gpuAId}
            onChange={(e) => setGpuAId(e.target.value)}
            className="w-full rounded-xl bg-[var(--surface)] border border-[var(--border-default)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] focus:outline-none focus:border-[var(--amber)]"
          >
            {PC_GPU_CATALOG.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} - {formatIdr(g.priceIdr)}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 block">
          <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--sage)] font-semibold">
            GPU B (Bar Hijau)
          </span>
          <select
            value={gpuBId}
            onChange={(e) => setGpuBId(e.target.value)}
            className="w-full rounded-xl bg-[var(--surface)] border border-[var(--border-default)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] focus:outline-none focus:border-[var(--sage)]"
          >
            {PC_GPU_CATALOG.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} - {formatIdr(g.priceIdr)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {[
          { g: gpuA, accent: "border-[var(--amber-border)]", tag: "GPU A", tagColor: "text-[var(--amber)]" },
          { g: gpuB, accent: "border-[var(--sage-border)]", tag: "GPU B", tagColor: "text-[var(--sage)]" },
        ].map(({ g, accent, tag, tagColor }) => (
          <div
            key={`${tag}-${g.id}`}
            className={`rounded-xl bg-[var(--surface)] border ${accent} p-3.5 space-y-2 text-xs`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className={`font-mono text-[10px] font-bold uppercase ${tagColor}`}>
                  {tag} · {g.brand} · {g.arch}
                </div>
                <div className="text-sm font-bold text-[var(--text-primary)]">
                  {g.name}
                </div>
              </div>
              <div className="text-right font-mono tabular-nums">
                <div className="text-xs font-bold text-[var(--text-primary)]">
                  {formatIdr(g.priceIdr)}
                </div>
                <div className="text-[10px] text-[var(--text-muted)]">
                  {g.priceRange}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1.5 font-mono text-[10.5px] pt-1 border-t border-[var(--border-subtle)]">
              <div>
                <div className="text-[var(--text-muted)]">VRAM</div>
                <div className="font-bold text-[var(--text-primary)]">
                  {g.vramGb}GB {g.memType}
                </div>
              </div>
              <div>
                <div className="text-[var(--text-muted)]">Bus / BW</div>
                <div className="font-bold text-[var(--text-primary)]">
                  {g.busBit}-bit / {g.bandwidthGbps}
                </div>
              </div>
              <div>
                <div className="text-[var(--text-muted)]">TDP</div>
                <div className="font-bold text-[var(--text-primary)]">
                  {g.tdpW}W
                </div>
              </div>
            </div>
            <div className="text-[11px] text-[var(--text-secondary)]">
              Upscaler: <span className="font-semibold text-[var(--text-primary)]">{g.upscaler}</span>
            </div>
            <div className="text-[11px] text-[var(--text-muted)] leading-snug">
              {g.bestFor}
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-xl bg-[var(--surface)] border border-[var(--border-default)] p-3.5 space-y-3">
        {renderBar("1080p Esports (Valorant/CS2)", gpuA.fps1080Esports, gpuB.fps1080Esports, maxEsports, "FPS")}
        {renderBar("1080p AAA High/Ultra (Rata-rata)", gpuA.fps1080Aaa, gpuB.fps1080Aaa, maxAaa, "FPS")}
        {renderBar("Memory Bandwidth", gpuA.bandwidthGbps, gpuB.bandwidthGbps, maxBw, "GB/s")}
        <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="text-[var(--text-secondary)]">
            Selisih harga:{" "}
            <strong className="font-mono text-[var(--text-primary)]">
              {priceDiff === 0
                ? "Sama"
                : priceDiff > 0
                  ? `${gpuB.name} +${formatIdr(priceDiff)}`
                  : `${gpuA.name} +${formatIdr(Math.abs(priceDiff))}`}
            </strong>
          </span>
          <span className="text-[var(--text-muted)]">
            Data referensi pasar ID Des 2026
          </span>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Bottleneck & 240Hz Balance Simulator                                     */
/* -------------------------------------------------------------------------- */

export function PcBottleneckSim() {
  const [cpuId, setCpuId] = useState<string>("ryzen-5-5600");
  const [gpuId, setGpuId] = useState<string>("rtx-5060");
  const [monitorId, setMonitorId] =
    useState<PcMonitorProfile["id"]>("1080p-240");

  const sim = useMemo(
    () => computeBottleneckSimulation(cpuId, gpuId, monitorId),
    [cpuId, gpuId, monitorId]
  );

  const monitor =
    PC_MONITOR_PROFILES.find((m) => m.id === monitorId) || PC_MONITOR_PROFILES[0];

  const badgeClass =
    sim.verdict === "cpu-bottleneck"
      ? "bg-[var(--coral-tint)] border-[var(--coral-border)] text-[var(--coral)]"
      : sim.verdict === "gpu-bottleneck"
        ? "bg-[var(--amber-tint)] border-[var(--amber-border)] text-[var(--amber)]"
        : "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]";

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        <label className="space-y-1 block">
          <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
            Processor (CPU)
          </span>
          <select
            value={cpuId}
            onChange={(e) => setCpuId(e.target.value)}
            className="w-full rounded-xl bg-[var(--surface)] border border-[var(--border-default)] px-2.5 py-2 text-xs font-semibold text-[var(--text-primary)]"
          >
            {PC_CPU_CATALOG.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.socket})
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 block">
          <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
            VGA / GPU
          </span>
          <select
            value={gpuId}
            onChange={(e) => setGpuId(e.target.value)}
            className="w-full rounded-xl bg-[var(--surface)] border border-[var(--border-default)] px-2.5 py-2 text-xs font-semibold text-[var(--text-primary)]"
          >
            {PC_GPU_CATALOG.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </label>

        <label className="space-y-1 block">
          <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
            Target Monitor
          </span>
          <select
            value={monitorId}
            onChange={(e) =>
              setMonitorId(e.target.value as PcMonitorProfile["id"])
            }
            className="w-full rounded-xl bg-[var(--surface)] border border-[var(--border-default)] px-2.5 py-2 text-xs font-semibold text-[var(--text-primary)]"
          >
            {PC_MONITOR_PROFILES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="rounded-xl bg-[var(--surface)] border border-[var(--border-default)] p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold ${badgeClass}`}
          >
            {sim.verdict === "seimbang" ? (
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{sim.verdictLabel}</span>
          </span>
          <span className="font-mono text-[11px] text-[var(--text-muted)]">
            Frame budget: {monitor.frameBudgetMs} ms/frame
          </span>
        </div>

        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          {sim.detail}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-mono">
              <span className="inline-flex items-center gap-1 text-[var(--text-primary)] font-semibold">
                <Cpu className="w-3.5 h-3.5 text-[var(--amber)]" aria-hidden="true" />
                Beban CPU
              </span>
              <span className="tabular-nums text-[var(--text-primary)] font-bold">
                {sim.cpuLoadPct}%
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--amber)] transition-all duration-300 motion-reduce:transition-none"
                style={{ width: `${sim.cpuLoadPct}%` }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-mono">
              <span className="inline-flex items-center gap-1 text-[var(--text-primary)] font-semibold">
                <Gauge className="w-3.5 h-3.5 text-[var(--sage)]" aria-hidden="true" />
                Beban GPU
              </span>
              <span className="tabular-nums text-[var(--text-primary)] font-bold">
                {sim.gpuLoadPct}%
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--sage)] transition-all duration-300 motion-reduce:transition-none"
                style={{ width: `${sim.gpuLoadPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[var(--border-subtle)] text-xs font-mono tabular-nums">
          <div className="rounded-lg bg-[var(--inset)] border border-[var(--border-subtle)] p-2">
            <div className="text-[10px] text-[var(--text-muted)]">Esports Est.</div>
            <div className="font-bold text-[var(--text-primary)] mt-0.5">
              {sim.estEsportsFps} FPS
            </div>
          </div>
          <div className="rounded-lg bg-[var(--inset)] border border-[var(--border-subtle)] p-2">
            <div className="text-[10px] text-[var(--text-muted)]">AAA Est.</div>
            <div className="font-bold text-[var(--text-primary)] mt-0.5">
              {sim.estAaaFps} FPS
            </div>
          </div>
          <div className="rounded-lg bg-[var(--inset)] border border-[var(--border-subtle)] p-2">
            <div className="text-[10px] text-[var(--text-muted)]">Beban Daya</div>
            <div className="font-bold text-[var(--text-primary)] mt-0.5">
              ~{sim.estSystemWatt}W
            </div>
          </div>
          <div className="rounded-lg bg-[var(--inset)] border border-[var(--border-subtle)] p-2">
            <div className="text-[10px] text-[var(--text-muted)]">PSU Minimal</div>
            <div className="font-bold text-[var(--amber)] mt-0.5">
              {sim.recommendedPsuWatt}W Gold
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Monitor Panel, Refresh Rate & Cable Lab                                  */
/* -------------------------------------------------------------------------- */

const REFRESH_TIERS = [
  { hz: 60, ms: 16.67, label: "60Hz Standar", note: "Kantor & browsing; terasa patah saat geser kamera cepat." },
  { hz: 144, ms: 6.94, label: "144Hz Gaming", note: "Lompatan kejelasan gerak paling kerasa dibanding 60Hz." },
  { hz: 240, ms: 4.17, label: "240Hz Legion 24-10", note: "Standar kompetitif saat ini; milikmu sudah berada di titik ini." },
  { hz: 360, ms: 2.78, label: "360Hz Turnamen", note: "Selisih ke 240Hz sangat tipis, butuh CPU flagship untuk tembus 360 FPS." },
];

export function PcMonitorLab() {
  const [panelId, setPanelId] = useState<string>("ips");
  const [hzIdx, setHzIdx] = useState<number>(2);
  const [cableChoice, setCableChoice] = useState<"dp-gpu" | "hdmi-gpu" | "mobo">(
    "dp-gpu"
  );

  const panel =
    PC_MONITOR_PANELS.find((p) => p.id === panelId) || PC_MONITOR_PANELS[0];
  const hz = REFRESH_TIERS[hzIdx];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {PC_MONITOR_PANELS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPanelId(p.id)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors motion-reduce:transition-none ${
              p.id === panelId
                ? "bg-[var(--amber)] border-[var(--amber)] text-[var(--amber-ink)]"
                : "bg-[var(--surface)] border-[var(--border-default)] text-[var(--text-secondary)]"
            }`}
          >
            {p.id.toUpperCase()}
          </button>
        ))}
      </div>

      <div className="rounded-xl bg-[var(--surface)] border border-[var(--border-default)] p-3.5 space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <strong className="inline-flex items-center gap-1.5 text-sm text-[var(--text-primary)]">
            <Monitor className="w-4 h-4 text-[var(--amber)]" aria-hidden="true" />
            {panel.name}
          </strong>
          <span className="font-mono text-[10.5px] px-2 py-0.5 rounded-md bg-[var(--inset)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
            {panel.priceTier}
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[10.5px]">
          <div className="p-2 rounded-lg bg-[var(--inset)] border border-[var(--border-subtle)]">
            <div className="text-[var(--text-muted)]">Warna</div>
            <div className="font-semibold text-[var(--text-primary)] mt-0.5">{panel.colorAccuracy}</div>
          </div>
          <div className="p-2 rounded-lg bg-[var(--inset)] border border-[var(--border-subtle)]">
            <div className="text-[var(--text-muted)]">Kontras</div>
            <div className="font-semibold text-[var(--text-primary)] mt-0.5">{panel.contrast}</div>
          </div>
          <div className="p-2 rounded-lg bg-[var(--inset)] border border-[var(--border-subtle)]">
            <div className="text-[var(--text-muted)]">Respons</div>
            <div className="font-semibold text-[var(--text-primary)] mt-0.5">{panel.responseTime}</div>
          </div>
          <div className="p-2 rounded-lg bg-[var(--inset)] border border-[var(--border-subtle)]">
            <div className="text-[var(--text-muted)]">Burn-in</div>
            <div className="font-semibold text-[var(--text-primary)] mt-0.5">{panel.burnInRisk}</div>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[11px]">
          <div className="text-[var(--sage)]">Kelebihan: {panel.pros}</div>
          <div className="text-[var(--coral)]">Catatan: {panel.cons}</div>
        </div>
      </div>

      <div className="rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)] p-3.5 space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-[var(--text-primary)]">
            Simulasi Frame Time (Jeda Antar Gambar)
          </span>
          <span className="font-mono text-[var(--amber)] font-bold tabular-nums">
            {hz.hz}Hz = {hz.ms} ms/frame
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {REFRESH_TIERS.map((tier, idx) => (
            <button
              key={tier.hz}
              type="button"
              onClick={() => setHzIdx(idx)}
              className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                idx === hzIdx
                  ? "bg-[var(--amber-tint)] border-[var(--amber)] text-[var(--amber)]"
                  : "bg-[var(--inset)] border-[var(--border-subtle)] text-[var(--text-secondary)]"
              }`}
            >
              {tier.label}
            </button>
          ))}
        </div>
        <div className="h-2.5 rounded-full bg-[var(--track-bg)] overflow-hidden">
          <div
            className="h-full rounded-full bg-[var(--amber)] transition-all duration-300 motion-reduce:transition-none"
            style={{ width: `${Math.min(100, (hz.ms / 16.67) * 100)}%` }}
          />
        </div>
        <p className="text-[11px] text-[var(--text-secondary)]">{hz.note}</p>
      </div>

      <div className="rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)] p-3.5 space-y-2.5 text-xs">
        <div className="font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5">
          <Cable className="w-4 h-4 text-[var(--amber)]" aria-hidden="true" />
          Uji Kabel Lenovo Legion 24-10 (1080p 240Hz)
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "dp-gpu" as const, lbl: "DP 1.4 -> Port GPU" },
            { id: "hdmi-gpu" as const, lbl: "HDMI 2.1 -> Port GPU" },
            { id: "mobo" as const, lbl: "Kabel -> Port Motherboard" },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setCableChoice(opt.id)}
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                cableChoice === opt.id
                  ? "bg-[var(--elevated)] border-[var(--amber)] text-[var(--text-primary)]"
                  : "bg-[var(--inset)] border-[var(--border-subtle)] text-[var(--text-secondary)]"
              }`}
            >
              {opt.lbl}
            </button>
          ))}
        </div>
        <div
          className={`p-2.5 rounded-lg border text-[11px] leading-relaxed ${
            cableChoice === "mobo"
              ? "bg-[var(--coral-tint)] border-[var(--coral-border)] text-[var(--coral)]"
              : "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]"
          }`}
        >
          {cableChoice === "dp-gpu"
            ? "Benar & paling disarankan: DP 1.4 HBR3 membuka 1080p 240Hz penuh plus FreeSync Premium / G-Sync Compatible langsung dari GPU."
            : cableChoice === "hdmi-gpu"
              ? "Bisa 1080p 240Hz di Legion 24-10 karena HDMI 2.1 TMDS mendukung 240Hz FHD, namun DP 1.4 tetap utama untuk Adaptive Sync paling mulus di PC."
              : "Salah colok! GPU tidak dipakai sama sekali. Kalau CPU berakhiran F (seperti 7500F / 14400F), layar bahkan akan No Signal gelap total."}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. Mouse Grip, eDPI Calculator & Sensor Lab                                 */
/* -------------------------------------------------------------------------- */

const DPI_PRESETS = [400, 800, 1600, 3200];

export function PcMouseLab() {
  const [dpi, setDpi] = useState<number>(800);
  const [sens, setSens] = useState<number>(0.35);
  const [gripId, setGripId] = useState<string>("claw");
  const [sensorId, setSensorId] = useState<string>("paw3395");

  const metrics = useMemo(() => computeEdpiMetrics(dpi, sens), [dpi, sens]);
  const grip =
    PC_MOUSE_GRIPS.find((g) => g.id === gripId) || PC_MOUSE_GRIPS[1];
  const sensor =
    PC_MOUSE_SENSORS.find((s) => s.id === sensorId) || PC_MOUSE_SENSORS[1];

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-[var(--surface)] border border-[var(--border-default)] p-3.5 space-y-3 text-xs">
        <div className="font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5">
          <MousePointerClick className="w-4 h-4 text-[var(--amber)]" aria-hidden="true" />
          Kalkulator eDPI &amp; cm/360 (Patokan Valorant Yaw 0.07)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <span className="text-[11px] text-[var(--text-secondary)] block">
              DPI Mouse
            </span>
            <div className="flex flex-wrap gap-1.5">
              {DPI_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDpi(preset)}
                  className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] font-semibold cursor-pointer ${
                    dpi === preset
                      ? "bg-[var(--amber)] border-[var(--amber)] text-[var(--amber-ink)]"
                      : "bg-[var(--inset)] border-[var(--border-subtle)] text-[var(--text-secondary)]"
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <label className="space-y-1.5 block">
            <span className="text-[11px] text-[var(--text-secondary)] flex justify-between">
              <span>Sensitivitas In-Game</span>
              <span className="font-mono font-bold text-[var(--text-primary)]">
                {sens.toFixed(2)}
              </span>
            </span>
            <input
              type="range"
              min={0.1}
              max={1.2}
              step={0.01}
              value={sens}
              onChange={(e) => setSens(Number(e.target.value))}
              className="w-full accent-[var(--amber)] cursor-pointer"
            />
          </label>
        </div>

        <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
          <div className="p-2.5 rounded-lg bg-[var(--inset)] border border-[var(--border-subtle)]">
            <div className="text-[10px] text-[var(--text-muted)]">eDPI</div>
            <div className="text-sm font-bold text-[var(--amber)] mt-0.5">
              {metrics.edpi}
            </div>
          </div>
          <div className="p-2.5 rounded-lg bg-[var(--inset)] border border-[var(--border-subtle)]">
            <div className="text-[10px] text-[var(--text-muted)]">cm / 360</div>
            <div className="text-sm font-bold text-[var(--text-primary)] mt-0.5">
              {metrics.cmPer360Val} cm
            </div>
          </div>
          <div className="p-2.5 rounded-lg bg-[var(--inset)] border border-[var(--border-subtle)]">
            <div className="text-[10px] text-[var(--text-muted)]">Kategori</div>
            <div className="text-[11px] font-sans font-semibold text-[var(--text-primary)] mt-0.5 leading-tight">
              {metrics.category}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)] p-3.5 space-y-2.5 text-xs">
          <div className="font-bold text-[var(--text-primary)]">Gaya Pegang (Grip Style)</div>
          <div className="flex flex-wrap gap-1.5">
            {PC_MOUSE_GRIPS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setGripId(g.id)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                  gripId === g.id
                    ? "bg-[var(--amber-tint)] border-[var(--amber)] text-[var(--amber)]"
                    : "bg-[var(--inset)] border-[var(--border-subtle)] text-[var(--text-secondary)]"
                }`}
              >
                {g.name}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
            {grip.contactPoints}
          </p>
          <div className="space-y-1 text-[11px] pt-1 border-t border-[var(--border-subtle)]">
            <div><span className="text-[var(--text-muted)]">Punuk/Bentuk:</span> {grip.humpStyle}</div>
            <div><span className="text-[var(--text-muted)]">Bobot ideal:</span> <span className="font-mono text-[var(--text-primary)]">{grip.weightIdeal}</span></div>
            <div><span className="text-[var(--text-muted)]">Rekomendasi:</span> {grip.examples}</div>
          </div>
        </div>

        <div className="rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)] p-3.5 space-y-2.5 text-xs">
          <div className="font-bold text-[var(--text-primary)]">Sensor &amp; Polling Rate</div>
          <div className="flex flex-wrap gap-1.5">
            {PC_MOUSE_SENSORS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSensorId(s.id)}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                  sensorId === s.id
                    ? "bg-[var(--sage-tint)] border-[var(--sage)] text-[var(--sage)]"
                    : "bg-[var(--inset)] border-[var(--border-subtle)] text-[var(--text-secondary)]"
                }`}
              >
                {s.name.replace("PixArt ", "")}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-1.5 font-mono text-[10.5px]">
            <div className="p-2 rounded-lg bg-[var(--inset)] border border-[var(--border-subtle)]">
              <div className="text-[var(--text-muted)]">Polling Maks</div>
              <div className="font-bold text-[var(--text-primary)]">{sensor.maxPolling}</div>
            </div>
            <div className="p-2 rounded-lg bg-[var(--inset)] border border-[var(--border-subtle)]">
              <div className="text-[var(--text-muted)]">Tracking</div>
              <div className="font-bold text-[var(--text-primary)]">{sensor.trackingIps} IPS / {sensor.accelG}G</div>
            </div>
          </div>
          <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
            {sensor.verdict}
          </p>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 6. Interactive PC Build Configurator + Add to Wishlist (/api/finance)       */
/* -------------------------------------------------------------------------- */

type BuilderTabId =
  | "tier-a-ddr4-value"
  | "tier-b-ddr4-sweetspot"
  | "tier-c-am5-futureproof"
  | "peripherals";

export function PcBuildWishlistWidget() {
  const [activeTab, setActiveTab] = useState<BuilderTabId>(
    "tier-b-ddr4-sweetspot"
  );
  const [selectedByTab, setSelectedByTab] = useState<
    Record<string, Record<string, string>>
  >(() => {
    const init: Record<string, Record<string, string>> = {};
    for (const tier of PC_BUILD_TIERS) {
      init[tier.id] = Object.fromEntries(
        tier.slots.map((s) => [s.slotId, s.defaultOptionId])
      );
    }
    init.peripherals = Object.fromEntries(
      PC_PERIPHERAL_UPGRADES.map((s) => [s.slotId, s.defaultOptionId])
    );
    return init;
  });

  const [existingWishNames, setExistingWishNames] = useState<Set<string>>(
    () => new Set()
  );
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [bulkProgress, setBulkProgress] = useState<string>("");

  useEffect(() => {
    let active = true;
    fetch("/api/finance", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || !Array.isArray(data.wishlists)) return;
        const names = new Set<string>();
        for (const w of data.wishlists) {
          if (w && typeof w.name === "string" && w.name.trim()) {
            names.add(w.name.trim().toLowerCase());
          }
        }
        setExistingWishNames(names);
      })
      .catch(() => {
        // Silent fallback when unauthenticated or offline
      });
    return () => {
      active = false;
    };
  }, []);

  const currentTier = useMemo(
    () => PC_BUILD_TIERS.find((t) => t.id === activeTab) || null,
    [activeTab]
  );

  const activeSlots: BuildSlot[] = currentTier
    ? currentTier.slots
    : PC_PERIPHERAL_UPGRADES;

  const summary = useMemo(
    () =>
      summarizeBuildSelection(
        activeSlots,
        selectedByTab[activeTab] || {}
      ),
    [activeSlots, activeTab, selectedByTab]
  );

  const postWishlist = async (
    payload: WishlistPayload
  ): Promise<{ ok: boolean; isDemo: boolean; message: string; unauthorized?: boolean }> => {
    try {
      const res = await fetch("/api/finance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        return {
          ok: false,
          isDemo: false,
          unauthorized: true,
          message: "Silakan login ke Ciel dulu untuk menyimpan ke Wishlist Finance.",
        };
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        isDemo?: boolean;
        reply?: string;
        error?: string;
      };
      if (!res.ok || data.ok === false) {
        return {
          ok: false,
          isDemo: Boolean(data.isDemo),
          message: data.error || data.reply || "Gagal menyimpan ke Wishlist Finance.",
        };
      }
      return {
        ok: true,
        isDemo: Boolean(data.isDemo),
        message: data.reply || `Wishlist "${payload.name}" ditambahkan.`,
      };
    } catch {
      return {
        ok: false,
        isDemo: false,
        message: "Koneksi gagal saat menghubungi /api/finance.",
      };
    }
  };

  const handleAddSingle = async (option: BuildSlot["options"][number]) => {
    const payload = buildWishlistPayload({
      name: option.label,
      priceIdr: option.priceIdr,
      priority: option.priority,
      note: option.note,
      url: option.url,
    });
    setBusyKey(option.id);
    const result = await postWishlist(payload);
    setBusyKey(null);

    if (!result.ok) {
      showCielToast({ message: result.message, tone: "coral" });
      return;
    }
    if (result.isDemo) {
      showCielToast({
        message: result.message,
        tone: "amber",
        title: "Ciel Demo",
      });
      return;
    }
    setExistingWishNames((prev) => {
      const next = new Set(prev);
      next.add(payload.name.trim().toLowerCase());
      return next;
    });
    showCielToast({ message: result.message, tone: "sage" });
  };

  const handleAddAllSequential = async () => {
    const pending = summary.selectedItems.filter(
      (item) => !existingWishNames.has(item.option.label.trim().toLowerCase())
    );
    if (pending.length === 0) {
      showCielToast({
        message: "Semua komponen terpilih sudah ada di Wishlist Finance.",
        tone: "amber",
      });
      return;
    }

    setBusyKey("bulk-all");
    let addedCount = 0;
    let demoCount = 0;
    for (let idx = 0; idx < pending.length; idx += 1) {
      const opt = pending[idx].option;
      setBulkProgress(`${idx + 1}/${pending.length}`);
      const payload = buildWishlistPayload({
        name: opt.label,
        priceIdr: opt.priceIdr,
        priority: opt.priority,
        note: opt.note,
        url: opt.url,
      });
      const result = await postWishlist(payload);
      if (result.unauthorized || !result.ok) {
        setBusyKey(null);
        setBulkProgress("");
        showCielToast({ message: result.message, tone: "coral" });
        return;
      }
      if (result.isDemo) {
        demoCount += 1;
      } else {
        addedCount += 1;
        setExistingWishNames((prev) => {
          const next = new Set(prev);
          next.add(payload.name.trim().toLowerCase());
          return next;
        });
      }
    }
    setBusyKey(null);
    setBulkProgress("");

    if (demoCount > 0 && addedCount === 0) {
      showCielToast({
        message: `Simulasi Demo: ${demoCount} item siap ditambahkan saat login akun asli.`,
        tone: "amber",
        title: "Ciel Demo",
      });
      return;
    }
    showCielToast({
      message: `${addedCount} komponen berhasil ditambahkan ke Wishlist Finance.`,
      tone: "sage",
    });
  };

  const handleAddBundle = async () => {
    const title = currentTier
      ? currentTier.title
      : "Upgrade Peripheral (Kursi & Mouse)";
    const payload = buildBundleWishlistPayload(title, summary);
    setBusyKey("bundle");
    const result = await postWishlist(payload);
    setBusyKey(null);
    if (!result.ok) {
      showCielToast({ message: result.message, tone: "coral" });
      return;
    }
    if (result.isDemo) {
      showCielToast({
        message: result.message,
        tone: "amber",
        title: "Ciel Demo",
      });
      return;
    }
    setExistingWishNames((prev) => {
      const next = new Set(prev);
      next.add(payload.name.trim().toLowerCase());
      return next;
    });
    showCielToast({ message: result.message, tone: "sage" });
  };

  const tabs: Array<{ id: BuilderTabId; label: string }> = [
    ...PC_BUILD_TIERS.map((t) => ({ id: t.id as BuilderTabId, label: t.shortLabel })),
    { id: "peripherals", label: "Peripheral (Kursi & Mouse)" },
  ];

  const bundleNameKey = (
    currentTier
      ? `Paket ${currentTier.title}`
      : "Paket Upgrade Peripheral (Kursi & Mouse)"
  )
    .trim()
    .slice(0, 120)
    .toLowerCase();
  const isBundleSaved = existingWishNames.has(bundleNameKey);

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-[var(--surface)] border border-[var(--border-subtle)] p-3 flex flex-wrap items-center gap-2 text-[11px]">
        <span className="font-mono uppercase tracking-wider text-[var(--text-muted)] font-semibold mr-1">
          Gear Kamu:
        </span>
        {USER_OWNED_GEAR.map((item) => (
          <span
            key={item.id}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-medium ${
              item.status === "owned"
                ? "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]"
                : "bg-[var(--amber-tint)] border-[var(--amber-border)] text-[var(--amber)]"
            }`}
          >
            <ShieldCheck className="w-3 h-3" aria-hidden="true" />
            <span>
              {item.name} ({item.status === "owned" ? "Sudah Punya" : "Kandidat Upgrade"})
            </span>
          </span>
        ))}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors motion-reduce:transition-none ${
              activeTab === tab.id
                ? "bg-[var(--amber)] border-[var(--amber)] text-[var(--amber-ink)]"
                : "bg-[var(--surface)] border-[var(--border-default)] text-[var(--text-secondary)] hover:border-[var(--amber-border)]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {currentTier ? (
        <div className="text-xs text-[var(--text-secondary)] space-y-0.5">
          <div className="font-bold text-[var(--text-primary)]">{currentTier.title}</div>
          <p>
            {currentTier.subtitle} Cocok untuk:{" "}
            <span className="text-[var(--text-primary)]">{currentTier.targetUse}</span>.
          </p>
        </div>
      ) : (
        <div className="text-xs text-[var(--text-secondary)] space-y-0.5">
          <div className="font-bold text-[var(--text-primary)]">
            Upgrade Peripheral Prioritas (Pengganti Kursi Plastik &amp; Mouse Fantech Lama)
          </div>
          <p>
            Monitor Lenovo Legion 24-10 dan Keyboard Ajazz AK820 V2 75% sudah solid, jadi dana fokus ke ergonomi &amp; sensor mouse.
          </p>
        </div>
      )}

      <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-default)] bg-[var(--surface)] overflow-hidden">
        {activeSlots.map((slot) => {
          const chosenId =
            selectedByTab[activeTab]?.[slot.slotId] || slot.defaultOptionId;
          const chosen =
            slot.options.find((o) => o.id === chosenId) || slot.options[0];
          const isSaved = existingWishNames.has(
            chosen.label.trim().slice(0, 120).toLowerCase()
          );
          const isBusy = busyKey === chosen.id;

          return (
            <div
              key={slot.slotId}
              className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--amber)] font-semibold">
                    {slot.slotLabel}
                  </span>
                  {chosen.watt > 0 ? (
                    <span className="font-mono text-[10px] text-[var(--text-muted)]">
                      ~{chosen.watt}W
                    </span>
                  ) : null}
                </div>

                {slot.options.length > 1 ? (
                  <select
                    value={chosen.id}
                    aria-label={`Pilih ${slot.slotLabel}`}
                    onChange={(e) =>
                      setSelectedByTab((prev) => ({
                        ...prev,
                        [activeTab]: {
                          ...(prev[activeTab] || {}),
                          [slot.slotId]: e.target.value,
                        },
                      }))
                    }
                    className="w-full sm:max-w-md rounded-lg bg-[var(--inset)] border border-[var(--border-default)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)]"
                  >
                    {slot.options.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label} ({formatIdr(opt.priceIdr)})
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="font-bold text-[var(--text-primary)]">
                    {chosen.label}
                  </div>
                )}

                <div className="text-[11px] text-[var(--text-muted)] leading-snug">
                  {chosen.specs} · {chosen.note}
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                <span className="font-mono font-bold tabular-nums text-[var(--text-primary)]">
                  {formatIdr(chosen.priceIdr)}
                </span>
                <button
                  type="button"
                  disabled={isSaved || isBusy || busyKey === "bulk-all"}
                  onClick={() => handleAddSingle(chosen)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer disabled:cursor-default transition-colors motion-reduce:transition-none ${
                    isSaved
                      ? "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]"
                      : "bg-[var(--inset)] border-[var(--border-default)] text-[var(--text-primary)] hover:border-[var(--amber)] hover:text-[var(--amber)]"
                  }`}
                >
                  {isBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : isSaved ? (
                    <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <BookmarkPlus className="w-3.5 h-3.5 text-[var(--amber)]" aria-hidden="true" />
                  )}
                  <span>{isSaved ? "Di Wishlist" : "+ Wishlist"}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-xl bg-[var(--surface)] border border-[var(--amber-border)] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] text-[var(--text-muted)]">
              Total Harga Aktual Terpilih (Ref. Des 2026)
            </div>
            <div className="text-lg font-bold font-mono tabular-nums text-[var(--amber)]">
              {formatIdr(summary.totalPriceIdr)}
            </div>
          </div>

          {summary.totalWatt > 0 ? (
            <div className="text-right text-xs font-mono tabular-nums">
              <div className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                <Zap className="w-3.5 h-3.5 text-[var(--amber)]" aria-hidden="true" />
                <span>Estimasi beban ~{summary.totalWatt}W</span>
              </div>
              <div className="text-[11px] font-bold text-[var(--sage)]">
                Rekomendasi PSU min: {summary.recommendedPsuWatt}W Gold
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busyKey !== null}
            onClick={handleAddAllSequential}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--amber)] text-[var(--amber-ink)] font-semibold text-xs cursor-pointer disabled:opacity-60 hover:opacity-90"
          >
            {busyKey === "bulk-all" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {busyKey === "bulk-all"
                ? `Menyimpan ${bulkProgress}...`
                : "+ Tambah Semua Part ke Wishlist"}
            </span>
          </button>

          <button
            type="button"
            disabled={busyKey !== null || isBundleSaved}
            onClick={handleAddBundle}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border font-semibold text-xs cursor-pointer disabled:opacity-70 ${
              isBundleSaved
                ? "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]"
                : "bg-[var(--inset)] border-[var(--border-default)] text-[var(--text-primary)] hover:border-[var(--amber)]"
            }`}
          >
            {busyKey === "bundle" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : isBundleSaved ? (
              <BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <BookmarkPlus className="w-3.5 h-3.5 text-[var(--amber)]" aria-hidden="true" />
            )}
            <span>
              {isBundleSaved
                ? "Target Paket Sudah Tersimpan"
                : "+ Simpan 1 Target Paket"}
            </span>
          </button>

          <a
            href="/finance?tab=tabungan&sub=wishlist"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--inset)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--amber)] hover:border-[var(--amber-border)]"
          >
            <span>Lihat Wishlist Finance</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
