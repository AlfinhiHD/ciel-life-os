"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Play,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
} from "lucide-react";
import type { InteractiveDiagramSpec } from "@/lib/learn-markdown";
import {
  PcAnatomyExplorer,
  PcBottleneckSim,
  PcBuildWishlistWidget,
  PcGpuComparator,
  PcMonitorLab,
  PcMouseLab,
} from "./PcLearnWidgets";

interface GenericNode {
  step?: string;
  title: string;
  summary?: string;
  detail?: string;
  tags?: string[];
  focal?: boolean;
  connector?: string;
  meta?: string;
}

interface GenericBracket {
  label: string;
  from: number;
  to: number;
}

interface GenericFlowStep {
  from: string;
  to: string;
  label: string;
  detail: string;
  meta?: string;
  focal?: boolean;
}

interface GenericLayer {
  code: string;
  name: string;
  pdu?: string;
  detail: string;
  tools?: string;
  focal?: boolean;
}

function Frame({
  title,
  subtitle,
  badge,
  children,
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="my-4 rounded-2xl border border-[var(--border-default)] bg-[var(--inset)] p-4 sm:p-5 space-y-4">
      <header className="pb-3 border-b border-[var(--border-subtle)] flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[var(--surface)] border border-[var(--border-default)] font-mono text-[10px] uppercase tracking-wider text-[var(--amber)] font-semibold">
              <SlidersHorizontal className="w-3 h-3" />
              <span>{badge || "Interaktif"}</span>
            </span>
          </div>
          <h4 className="text-sm sm:text-base font-bold text-[var(--text-primary)] leading-snug">
            {title}
          </h4>
          {subtitle ? (
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {subtitle}
            </p>
          ) : null}
        </div>
      </header>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* 1. Generic Reusable Modes (JSON-driven for any course)                      */
/* -------------------------------------------------------------------------- */

function GenericPipelineExplorer({
  config,
}: {
  config?: Record<string, unknown>;
}) {
  const nodes = useMemo(() => {
    const raw = Array.isArray(config?.nodes) ? config.nodes : [];
    return raw
      .filter((n): n is GenericNode => Boolean(n && typeof (n as GenericNode).title === "string"))
      .map((n, idx) => ({
        step: n.step || String(idx + 1).padStart(2, "0"),
        title: n.title,
        summary: n.summary || "",
        detail: n.detail || "",
        tags: Array.isArray(n.tags) ? n.tags.map(String) : [],
        focal: Boolean(n.focal),
        connector: typeof n.connector === "string" ? n.connector : undefined,
        meta: typeof n.meta === "string" ? n.meta : undefined,
      }));
  }, [config]);

  const brackets = useMemo(() => {
    const raw = Array.isArray(config?.brackets) ? config.brackets : [];
    return raw.filter(
      (b): b is GenericBracket =>
        Boolean(b && typeof (b as GenericBracket).label === "string")
    );
  }, [config]);

  const [selected, setSelected] = useState(0);
  if (nodes.length === 0) return null;
  const safeIdx = Math.min(selected, nodes.length - 1);
  const current = nodes[safeIdx];

  return (
    <div className="space-y-3">
      {brackets.length > 0 ? (
        <div className="flex flex-wrap gap-2 text-[10.5px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
          {brackets.map((b, i) => (
            <span
              key={i}
              className="px-2 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--surface)]"
            >
              {b.label}
            </span>
          ))}
        </div>
      ) : null}

      <div className="flex flex-col sm:flex-row sm:items-stretch gap-2 overflow-x-auto pb-1">
        {nodes.map((node, idx) => {
          const active = idx === safeIdx;
          return (
            <React.Fragment key={`${node.step}-${idx}`}>
              <button
                type="button"
                onClick={() => setSelected(idx)}
                aria-pressed={active}
                className={`flex-1 min-w-[116px] text-left rounded-xl p-3 border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                  active
                    ? "bg-[var(--amber-tint)] border-[var(--amber)]"
                    : node.focal
                    ? "bg-[var(--surface)] border-[var(--amber-border)] hover:border-[var(--amber)]"
                    : "bg-[var(--surface)] border-[var(--border-default)] hover:border-[var(--text-muted)]"
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span
                    className={`font-mono text-[11px] font-bold ${
                      active || node.focal ? "text-[var(--amber)]" : "text-[var(--text-muted)]"
                    }`}
                  >
                    {node.step}
                  </span>
                  {node.focal ? (
                    <span className="font-mono text-[10px] text-[var(--amber)]">Fokus</span>
                  ) : null}
                </div>
                <div className="text-xs font-bold text-[var(--text-primary)] leading-snug">
                  {node.title}
                </div>
                {node.summary ? (
                  <div className="text-[11px] text-[var(--text-secondary)] leading-snug mt-1">
                    {node.summary}
                  </div>
                ) : null}
              </button>
              {idx < nodes.length - 1 ? (
                <div className="hidden sm:flex flex-col items-center justify-center shrink-0 px-0.5 gap-0.5">
                  {node.connector ? (
                    <span className="font-mono text-[10px] text-[var(--text-muted)] whitespace-nowrap">
                      {node.connector}
                    </span>
                  ) : null}
                  <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                </div>
              ) : null}
            </React.Fragment>
          );
        })}
      </div>

      <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono text-xs font-bold text-[var(--amber)]">
              {current.step}
            </span>
            <h5 className="text-sm font-bold text-[var(--text-primary)]">
              {current.title}
            </h5>
            {current.meta ? (
              <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[var(--surface)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
                {current.meta}
              </span>
            ) : null}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelected((i) => Math.max(0, i - 1))}
              disabled={safeIdx === 0}
              aria-label="Tahap sebelumnya"
              className="px-2 py-1 rounded-lg border border-[var(--border-default)] bg-[var(--surface)] text-xs text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setSelected((i) => Math.min(nodes.length - 1, i + 1))}
              disabled={safeIdx >= nodes.length - 1}
              aria-label="Tahap berikutnya"
              className="px-2 py-1 rounded-lg border border-[var(--border-default)] bg-[var(--surface)] text-xs text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          {current.detail || current.summary}
        </p>
        {current.tags.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {current.tags.map((t, ti) => (
              <span
                key={ti}
                className="font-mono text-[11px] px-2 py-0.5 rounded border border-[var(--border-default)] bg-[var(--surface)] text-[var(--text-primary)]"
              >
                {t}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function GenericFlowSimulator({
  config,
}: {
  config?: Record<string, unknown>;
}) {
  const steps = useMemo(() => {
    const raw = Array.isArray(config?.steps) ? config.steps : [];
    return raw.filter(
      (s): s is GenericFlowStep =>
        Boolean(s && typeof (s as GenericFlowStep).label === "string")
    );
  }, [config]);

  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing || steps.length <= 1) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setPlaying(false);
      setStepIdx(steps.length - 1);
      return;
    }
    const timer = window.setInterval(() => {
      setStepIdx((prev) => {
        if (prev >= steps.length - 1) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1100);
    return () => window.clearInterval(timer);
  }, [playing, steps.length]);

  if (steps.length === 0) return null;
  const safeIdx = Math.min(stepIdx, steps.length - 1);
  const current = steps[safeIdx];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] text-[var(--text-muted)]">
          Langkah {safeIdx + 1} / {steps.length}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setStepIdx(0);
              setPlaying(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer hover:opacity-90"
          >
            <Play className="w-3 h-3" />
            <span>{playing ? "Berjalan..." : "Simulasikan"}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setStepIdx((p) => Math.max(0, p - 1));
            }}
            disabled={safeIdx === 0}
            aria-label="Langkah mundur"
            className="px-2 py-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--surface)] text-xs text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setStepIdx((p) => Math.min(steps.length - 1, p + 1));
            }}
            disabled={safeIdx >= steps.length - 1}
            aria-label="Langkah maju"
            className="px-2 py-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--surface)] text-xs text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
        {steps.map((s, idx) => {
          const active = idx === safeIdx;
          const reached = idx <= safeIdx;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setPlaying(false);
                setStepIdx(idx);
              }}
              className={`w-full text-left py-2.5 px-3 flex flex-wrap sm:flex-nowrap items-center gap-3 transition-colors cursor-pointer ${
                active
                  ? "bg-[var(--amber-tint)] border-l-2 border-[var(--amber)]"
                  : reached
                  ? "bg-[var(--surface)]/60"
                  : "opacity-60 hover:opacity-100"
              }`}
            >
              <span className="font-mono text-[11px] font-bold text-[var(--amber)] w-6 shrink-0">
                {String(idx + 1).padStart(2, "0")}
              </span>
              <span className="font-mono text-[11px] text-[var(--text-primary)] shrink-0 min-w-[140px]">
                {s.from} {"->"} {s.to}
              </span>
              <span className="text-xs font-semibold text-[var(--text-primary)] flex-1 min-w-[120px]">
                {s.label}
              </span>
              {s.meta ? (
                <span className="font-mono text-[10.5px] text-[var(--text-muted)] shrink-0">
                  {s.meta}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="rounded-xl bg-[var(--surface)] border border-[var(--border-default)] p-3 text-xs text-[var(--text-secondary)] leading-relaxed">
        <strong className="text-[var(--text-primary)] mr-1.5">{current.label}:</strong>
        {current.detail}
      </div>
    </div>
  );
}

function GenericLayerInspector({
  config,
}: {
  config?: Record<string, unknown>;
}) {
  const layers = useMemo(() => {
    const raw = Array.isArray(config?.layers) ? config.layers : [];
    return raw.filter(
      (l): l is GenericLayer =>
        Boolean(l && typeof (l as GenericLayer).name === "string")
    );
  }, [config]);

  const [selected, setSelected] = useState(0);
  if (layers.length === 0) return null;
  const current = layers[Math.min(selected, layers.length - 1)];

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
      <div className="md:col-span-6 space-y-1.5">
        {layers.map((layer, idx) => {
          const active = idx === selected;
          return (
            <button
              key={`${layer.code}-${idx}`}
              type="button"
              onClick={() => setSelected(idx)}
              aria-pressed={active}
              className={`w-full text-left px-3 py-2 rounded-xl border flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                active
                  ? "bg-[var(--amber-tint)] border-[var(--amber)]"
                  : "bg-[var(--surface)] border-[var(--border-default)] hover:border-[var(--text-muted)]"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="font-mono text-[11px] font-bold text-[var(--amber)] shrink-0">
                  {layer.code}
                </span>
                <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                  {layer.name}
                </span>
              </div>
              {layer.pdu ? (
                <span className="font-mono text-[10.5px] text-[var(--text-muted)] shrink-0">
                  {layer.pdu}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
      <div className="md:col-span-6 rounded-xl bg-[var(--surface)] border border-[var(--border-default)] p-3.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs font-bold text-[var(--amber)]">
            {current.code} · {current.name}
          </span>
          {current.pdu ? (
            <span className="font-mono text-[10.5px] px-2 py-0.5 rounded bg-[var(--inset)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
              PDU: {current.pdu}
            </span>
          ) : null}
        </div>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          {current.detail}
        </p>
        {current.tools ? (
          <div className="pt-2 border-t border-[var(--border-subtle)] font-mono text-[11px] text-[var(--amber)]">
            {current.tools}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Networking Presets (Adaptive 6 themes, crisp editorial, zero overflow)  */
/* -------------------------------------------------------------------------- */

const PHYSICAL_NODES = [
  {
    step: "01",
    title: "Data Center",
    short: "Server global",
    group: "Backbone Global · Mesh · Full-Duplex",
    media: "Cahaya (Fiber)",
    role: "Menyimpan dan melayani aplikasi global sebelum dikirim sebagai paket lewat jaringan optik.",
    tags: ["Server SG / AS / EU", "YouTube, Discord, Roblox", "Cloud VPC"],
    topo: "mesh" as const,
    duplex: "full" as const,
  },
  {
    step: "02",
    title: "Fiber Laut",
    short: "Pulsa cahaya",
    group: "Backbone Global · Mesh · Full-Duplex",
    media: "Cahaya (DWDM)",
    role: "Mengalirkan trafik lintas benua sebagai pulsa cahaya berkecepatan tinggi di dasar samudra.",
    tags: ["Submarine Cable", "DWDM Multi-Gelombang", "Lintas benua"],
    topo: "mesh" as const,
    duplex: "full" as const,
  },
  {
    step: "03",
    title: "ISP & OLT",
    short: "Routing & ODP",
    group: "Backbone Global · Mesh · Full-Duplex",
    media: "Cahaya (FTTH)",
    role: "Merutekan trafik antar-jaringan (BGP/IXP) dan memecah serat optik ke rumah lewat splitter ODP.",
    tags: ["IXP / Peering / BGP", "CGNAT & Routing", "Splitter ODP 1:32"],
    topo: "mesh" as const,
    duplex: "full" as const,
  },
  {
    step: "04",
    title: "ONT / Router",
    short: "Titik konversi",
    group: "Jaringan Rumah · Star · UTP / Wi-Fi",
    media: "Cahaya ke Listrik / Radio",
    role: "Mengubah pulsa cahaya fiber menjadi sinyal listrik kabel UTP (full-duplex) dan radio Wi-Fi.",
    tags: ["NAT + DHCP + AP", "Ujung FTTH rumah", "Fokus konversi media"],
    topo: "star" as const,
    duplex: "full" as const,
    focal: true,
  },
  {
    step: "05",
    title: "Perangkatmu",
    short: "UTP / Wi-Fi",
    group: "Jaringan Rumah · Star · UTP / Wi-Fi",
    media: "Listrik (UTP) / Radio (Wi-Fi)",
    role: "Ujung last-meter: kabel LAN stabil dua arah serentak, sedangkan udara Wi-Fi berbagi giliran.",
    tags: ["Laptop (UTP 1000M)", "HP (Wi-Fi 2.4 / 5 GHz)", "Last-meter link"],
    topo: "star" as const,
    duplex: "half" as const,
  },
];

function NetPhysicalStudio() {
  const [tab, setTab] = useState<"jalur" | "duplex" | "topologi">("jalur");
  const [nodeIdx, setNodeIdx] = useState(3);
  const [simProgress, setSimProgress] = useState<number | null>(null);
  const [simNote, setSimNote] = useState("Bandingkan aliran satu arah, bergantian, dan serentak.");
  const [cuts, setCuts] = useState({ star: false, mesh: false, bus: false });
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  function runDuplexSim() {
    if (rafRef.current !== null) return;
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setSimProgress((p) => (p === null ? 0.5 : null));
      setSimNote("Pratinjau statis: Full-Duplex kirim dan terima bersamaan.");
      return;
    }
    const start = performance.now();
    const duration = 2200;
    setSimNote("Simplex 1 arah, Half-Duplex gantian, Full-Duplex serentak.");
    function tick(now: number) {
      const t = Math.min(1, (now - start) / duration);
      setSimProgress(t);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
        setSimProgress(null);
        setSimNote("Selesai: Full-Duplex tidak perlu menunggu giliran.");
      }
    }
    rafRef.current = requestAnimationFrame(tick);
  }

  const node = PHYSICAL_NODES[nodeIdx];
  const anyCut = cuts.star || cuts.mesh || cuts.bus;

  return (
    <div className="space-y-3.5">
      <div
        role="tablist"
        aria-label="Eksplorasi fisik internet"
        className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl border border-[var(--border-default)] bg-[var(--surface)]"
      >
        {(
          [
            ["jalur", "1. Jalur Fisik"],
            ["duplex", "2. Mode Duplex"],
            ["topologi", "3. Uji Topologi"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              tab === key
                ? "bg-[var(--amber)] text-[var(--amber-ink)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--elevated)] hover:text-[var(--text-primary)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "jalur" ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-5 h-0.5 bg-[var(--amber)]" />
              Cahaya (Fiber)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-5 h-0.5 bg-[var(--text-primary)]" />
              Listrik (UTP)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block w-5 border-t-2 border-dashed border-[var(--text-muted)]" />
              Radio (Wi-Fi)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            {PHYSICAL_NODES.map((n, idx) => {
              const active = idx === nodeIdx;
              return (
                <button
                  key={n.step}
                  type="button"
                  onClick={() => setNodeIdx(idx)}
                  aria-pressed={active}
                  className={`text-left rounded-xl p-2.5 border transition-colors cursor-pointer ${
                    active
                      ? "bg-[var(--amber-tint)] border-[var(--amber)]"
                      : n.focal
                      ? "bg-[var(--surface)] border-[var(--amber-border)] hover:border-[var(--amber)]"
                      : "bg-[var(--surface)] border-[var(--border-default)] hover:border-[var(--text-muted)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="font-mono text-[11px] font-bold text-[var(--amber)]">
                      {n.step}
                    </span>
                    {n.focal ? (
                      <span className="font-mono text-[10px] text-[var(--amber)]">
                        Konversi
                      </span>
                    ) : null}
                  </div>
                  <div className="text-xs font-bold text-[var(--text-primary)] leading-tight">
                    {n.title}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                    {n.short}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="pt-3 border-t border-[var(--border-subtle)] grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-7 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold text-[var(--amber)]">
                  {node.step}
                </span>
                <span className="text-sm font-bold text-[var(--text-primary)]">
                  {node.title}
                </span>
                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-[var(--surface)] border border-[var(--border-default)] text-[var(--amber)]">
                  {node.media}
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {node.role}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {node.tags.map((tag) => (
                  <span
                    key={tag}
                    className="font-mono text-[11px] px-2 py-0.5 rounded bg-[var(--surface)] border border-[var(--border-subtle)] text-[var(--text-primary)]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
            <div className="md:col-span-5 md:border-l md:border-[var(--border-subtle)] md:pl-3 flex flex-col justify-between gap-2">
              <div className="space-y-1.5">
                <div className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--text-muted)]">
                  Konteks Arsitektur
                </div>
                <div className="text-xs text-[var(--text-primary)] font-medium">
                  {node.group}
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setTab("topologi")}
                    className="px-2.5 py-1 rounded-lg border border-[var(--border-default)] bg-[var(--surface)] hover:border-[var(--amber)] text-[11px] font-medium text-[var(--text-primary)] cursor-pointer"
                  >
                    Lihat Topologi: {node.topo === "mesh" ? "Mesh" : "Star"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab("duplex")}
                    className="px-2.5 py-1 rounded-lg border border-[var(--border-default)] bg-[var(--surface)] hover:border-[var(--amber)] text-[11px] font-medium text-[var(--text-primary)] cursor-pointer"
                  >
                    Lihat {node.duplex === "full" ? "Full-Duplex" : "Half-Duplex"}
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setNodeIdx((i) => Math.max(0, i - 1))}
                  disabled={nodeIdx === 0}
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-default)] bg-[var(--surface)] text-xs text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setNodeIdx((i) => Math.min(PHYSICAL_NODES.length - 1, i + 1))
                  }
                  disabled={nodeIdx >= PHYSICAL_NODES.length - 1}
                  className="px-2.5 py-1 rounded-lg border border-[var(--border-default)] bg-[var(--surface)] text-xs text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
                >
                  Berikutnya
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {tab === "duplex" ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[var(--text-secondary)]">{simNote}</p>
            <button
              type="button"
              onClick={runDuplexSim}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer hover:opacity-90"
            >
              <Play className="w-3 h-3" />
              <span>Simulasikan Aliran</span>
            </button>
          </div>
          <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
            {[
              {
                key: "simplex",
                name: "Simplex",
                rule: "1 arah saja",
                ex: "Siaran TV, keyboard ke PC, remote inframerah",
              },
              {
                key: "half",
                name: "Half-Duplex",
                rule: "2 arah bergantian",
                ex: "Walkie-talkie, Hub lama (CSMA/CD), Wi-Fi",
              },
              {
                key: "full",
                name: "Full-Duplex",
                rule: "2 arah serentak (standar modern)",
                ex: "Ethernet ke Switch, link 1000M FD & Fiber",
              },
            ].map((row) => {
              const t = simProgress;
              return (
                <div
                  key={row.key}
                  className="py-3 grid grid-cols-1 sm:grid-cols-12 items-center gap-2"
                >
                  <div className="sm:col-span-3">
                    <div className="text-xs font-bold text-[var(--text-primary)]">
                      {row.name}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      {row.rule}
                    </div>
                  </div>
                  <div className="sm:col-span-5">
                    <svg viewBox="0 0 220 44" className="w-full max-w-[260px] h-11">
                      {row.key === "simplex" ? (
                        <>
                          <line x1="34" y1="22" x2="178" y2="22" stroke="var(--text-muted)" strokeWidth="2" />
                          <polygon points="185,22 175,17 175,27" fill="var(--text-muted)" />
                          {t !== null ? (
                            <circle cx={38 + (174 - 38) * t} cy="22" r="4.5" fill="var(--text-primary)" />
                          ) : null}
                        </>
                      ) : row.key === "half" ? (
                        <>
                          <line x1="42" y1="22" x2="178" y2="22" stroke="var(--text-secondary)" strokeWidth="2" />
                          <polygon points="34,22 44,17 44,27" fill="var(--text-secondary)" />
                          <polygon points="186,22 176,17 176,27" fill="var(--text-secondary)" />
                          <line x1="110" y1="11" x2="110" y2="33" stroke="var(--text-muted)" strokeWidth="1.5" strokeDasharray="3 2.5" />
                          {t !== null && t < 0.5 ? (
                            <circle cx={44 + (174 - 44) * (t / 0.5)} cy="22" r="4.5" fill="var(--text-primary)" />
                          ) : null}
                          {t !== null && t >= 0.5 ? (
                            <circle cx={174 - (174 - 44) * ((t - 0.5) / 0.5)} cy="22" r="4.5" fill="var(--text-primary)" />
                          ) : null}
                        </>
                      ) : (
                        <>
                          <line x1="34" y1="14" x2="178" y2="14" stroke="var(--amber)" strokeWidth="2.2" />
                          <polygon points="186,14 176,9.5 176,18.5" fill="var(--amber)" />
                          <line x1="42" y1="30" x2="186" y2="30" stroke="var(--text-primary)" strokeWidth="2.2" />
                          <polygon points="34,30 44,25.5 44,34.5" fill="var(--text-primary)" />
                          {t !== null ? (
                            <>
                              <circle cx={40 + (174 - 40) * t} cy="14" r="4" fill="var(--amber)" />
                              <circle cx={174 - (174 - 40) * t} cy="30" r="4" fill="var(--text-primary)" />
                            </>
                          ) : null}
                        </>
                      )}
                      <circle
                        cx="18"
                        cy="22"
                        r="12"
                        fill={row.key === "full" ? "var(--amber-tint)" : "var(--surface)"}
                        stroke={row.key === "full" ? "var(--amber)" : "var(--border-default)"}
                        strokeWidth="1.6"
                      />
                      <text x="18" y="26" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--text-primary)">
                        A
                      </text>
                      <circle
                        cx="202"
                        cy="22"
                        r="12"
                        fill={row.key === "full" ? "var(--amber-tint)" : "var(--surface)"}
                        stroke={row.key === "full" ? "var(--amber)" : "var(--border-default)"}
                        strokeWidth="1.6"
                      />
                      <text x="202" y="26" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--text-primary)">
                        B
                      </text>
                    </svg>
                  </div>
                  <div className="sm:col-span-4 text-xs text-[var(--text-secondary)]">
                    {row.ex}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {tab === "topologi" ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[var(--text-secondary)]">
              Klik tombol di tiap kartu untuk melihat dampak saat 1 kabel fisik terputus.
            </p>
            <button
              type="button"
              disabled={!anyCut}
              onClick={() => setCuts({ star: false, mesh: false, bus: false })}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border-default)] bg-[var(--surface)] text-xs text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Pulihkan Semua</span>
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {/* Star */}
            <article className={`rounded-xl border p-3 bg-[var(--surface)] flex flex-col justify-between gap-2.5 ${cuts.star ? "border-[var(--coral)]" : "border-[var(--border-default)]"}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--text-primary)]">Star (LAN)</span>
                <span className={`font-mono text-[11px] font-semibold ${cuts.star ? "text-[var(--coral)]" : "text-[var(--text-muted)]"}`}>
                  {cuts.star ? "1 Mati" : "Normal"}
                </span>
              </div>
              <svg viewBox="0 0 180 96" className="w-full h-24">
                <line x1="90" y1="48" x2="36" y2="20" stroke="var(--text-secondary)" strokeWidth="2" />
                <line x1="90" y1="48" x2="144" y2="20" stroke={cuts.star ? "var(--coral)" : "var(--text-secondary)"} strokeWidth="2" strokeDasharray={cuts.star ? "4 3" : undefined} />
                <line x1="90" y1="48" x2="36" y2="76" stroke="var(--text-secondary)" strokeWidth="2" />
                <line x1="90" y1="48" x2="144" y2="76" stroke="var(--text-secondary)" strokeWidth="2" />
                {cuts.star ? (
                  <g stroke="var(--coral)" strokeWidth="2.4" strokeLinecap="round">
                    <line x1="112" y1="29" x2="122" y2="39" />
                    <line x1="122" y1="29" x2="112" y2="39" />
                  </g>
                ) : null}
                <circle cx="90" cy="48" r="10" fill="var(--amber-tint)" stroke="var(--amber)" strokeWidth="2.2" />
                <circle cx="36" cy="20" r="6" fill="var(--text-primary)" />
                <circle cx="144" cy="20" r="6" fill={cuts.star ? "var(--coral)" : "var(--text-primary)"} />
                <circle cx="36" cy="76" r="6" fill="var(--text-primary)" />
                <circle cx="144" cy="76" r="6" fill="var(--text-primary)" />
              </svg>
              <p className="text-[11.5px] text-[var(--text-secondary)] leading-snug">
                {cuts.star ? "Hanya 1 perangkat terputus; 3 klien lain tetap jalan." : "1 kabel ke switch pusat; standar LAN rumah & kantor."}
              </p>
              <button
                type="button"
                onClick={() => setCuts((c) => ({ ...c, star: !c.star }))}
                className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-default)] hover:border-[var(--amber)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
              >
                <Scissors className="w-3 h-3" />
                <span>{cuts.star ? "Sambungkan Kembali" : "Putuskan 1 Kabel"}</span>
              </button>
            </article>

            {/* Mesh */}
            <article className={`rounded-xl border p-3 bg-[var(--surface)] flex flex-col justify-between gap-2.5 ${cuts.mesh ? "border-[var(--sage)]" : "border-[var(--border-default)]"}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--text-primary)]">Mesh (ISP)</span>
                <span className={`font-mono text-[11px] font-semibold ${cuts.mesh ? "text-[var(--sage)]" : "text-[var(--amber)]"}`}>
                  {cuts.mesh ? "Reroute OK" : "Normal"}
                </span>
              </div>
              <svg viewBox="0 0 180 96" className="w-full h-24">
                <line x1="42" y1="20" x2="138" y2="20" stroke={cuts.mesh ? "var(--coral)" : "var(--amber)"} strokeWidth="2" strokeDasharray={cuts.mesh ? "4 3" : undefined} />
                <line x1="42" y1="20" x2="42" y2="76" stroke="var(--amber)" strokeWidth="2" />
                <line x1="138" y1="20" x2="138" y2="76" stroke={cuts.mesh ? "var(--sage)" : "var(--amber)"} strokeWidth={cuts.mesh ? "2.8" : "2"} />
                <line x1="42" y1="76" x2="138" y2="76" stroke="var(--amber)" strokeWidth="2" />
                <line x1="42" y1="20" x2="138" y2="76" stroke={cuts.mesh ? "var(--sage)" : "var(--amber)"} strokeWidth={cuts.mesh ? "2.8" : "1.4"} opacity={cuts.mesh ? "1" : "0.6"} />
                <line x1="138" y1="20" x2="42" y2="76" stroke="var(--amber)" strokeWidth="1.4" opacity="0.55" />
                {cuts.mesh ? (
                  <g stroke="var(--coral)" strokeWidth="2.4" strokeLinecap="round">
                    <line x1="85" y1="15" x2="95" y2="25" />
                    <line x1="95" y1="15" x2="85" y2="25" />
                  </g>
                ) : null}
                <circle cx="42" cy="20" r="6" fill="var(--text-primary)" />
                <circle cx="138" cy="20" r="6" fill="var(--text-primary)" />
                <circle cx="42" cy="76" r="6" fill="var(--text-primary)" />
                <circle cx="138" cy="76" r="6" fill="var(--text-primary)" />
              </svg>
              <p className="text-[11.5px] text-[var(--text-secondary)] leading-snug">
                {cuts.mesh ? "Trafik otomatis memutar lewat jalur diagonal cadangan." : "Jalur cadangan banyak; standar backbone ISP & BGP."}
              </p>
              <button
                type="button"
                onClick={() => setCuts((c) => ({ ...c, mesh: !c.mesh }))}
                className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-default)] hover:border-[var(--amber)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
              >
                <Scissors className="w-3 h-3" />
                <span>{cuts.mesh ? "Sambungkan Kembali" : "Putuskan 1 Kabel"}</span>
              </button>
            </article>

            {/* Bus */}
            <article className={`rounded-xl border p-3 bg-[var(--surface)] flex flex-col justify-between gap-2.5 ${cuts.bus ? "border-[var(--coral)]" : "border-[var(--border-default)]"}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--text-secondary)]">Bus (Legacy)</span>
                <span className={`font-mono text-[11px] font-semibold ${cuts.bus ? "text-[var(--coral)]" : "text-[var(--text-muted)]"}`}>
                  {cuts.bus ? "Lumpuh Total" : "Warisan"}
                </span>
              </div>
              <svg viewBox="0 0 180 96" className="w-full h-24">
                <line x1="18" y1="48" x2={cuts.bus ? "80" : "162"} y2="48" stroke={cuts.bus ? "var(--coral)" : "var(--text-muted)"} strokeWidth="2.8" strokeLinecap="round" />
                {cuts.bus ? (
                  <>
                    <line x1="100" y1="48" x2="162" y2="48" stroke="var(--coral)" strokeWidth="2.8" strokeLinecap="round" />
                    <g stroke="var(--coral)" strokeWidth="2.4" strokeLinecap="round">
                      <line x1="85" y1="42" x2="95" y2="54" />
                      <line x1="95" y1="42" x2="85" y2="54" />
                    </g>
                  </>
                ) : null}
                <line x1="48" y1="48" x2="48" y2="20" stroke="var(--text-muted)" strokeWidth="2" />
                <line x1="132" y1="48" x2="132" y2="20" stroke="var(--text-muted)" strokeWidth="2" />
                <line x1="90" y1="48" x2="90" y2="76" stroke="var(--text-muted)" strokeWidth="2" strokeDasharray={cuts.bus ? "3 2.5" : undefined} />
                <circle cx="48" cy="20" r="6" fill={cuts.bus ? "var(--coral)" : "var(--text-muted)"} />
                <circle cx="132" cy="20" r="6" fill={cuts.bus ? "var(--coral)" : "var(--text-muted)"} />
                <circle cx="90" cy="76" r="6" fill={cuts.bus ? "var(--coral)" : "var(--text-muted)"} />
              </svg>
              <p className="text-[11.5px] text-[var(--text-secondary)] leading-snug">
                {cuts.bus ? "1 titik putus di kabel utama melumpuhkan semua perangkat." : "1 jalur utama bersama (koaksial Ethernet lama)."}
              </p>
              <button
                type="button"
                onClick={() => setCuts((c) => ({ ...c, bus: !c.bus }))}
                className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-default)] hover:border-[var(--amber)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
              >
                <Scissors className="w-3 h-3" />
                <span>{cuts.bus ? "Sambungkan Kembali" : "Putuskan Kabel Utama"}</span>
              </button>
            </article>
          </div>
        </div>
      ) : null}
    </div>
  );
}

const T568B_PINS = [
  { pin: 1, code: "P-Or", sig: "TX+", feRequired: true },
  { pin: 2, code: "Or", sig: "TX-", feRequired: true },
  { pin: 3, code: "P-Hj", sig: "RX+", feRequired: true },
  { pin: 4, code: "Br", sig: "BI_D+", feRequired: false },
  { pin: 5, code: "P-Br", sig: "BI_D-", feRequired: false },
  { pin: 6, code: "Hj", sig: "RX-", feRequired: true },
  { pin: 7, code: "P-Ck", sig: "BI_D+", feRequired: false },
  { pin: 8, code: "Ck", sig: "BI_D-", feRequired: false },
];

function NetUtpPinoutTester() {
  const [broken, setBroken] = useState<number[]>([]);
  const [port, setPort] = useState<"1000" | "100">("1000");
  const [cable, setCable] = useState<"cat5" | "cat5e" | "cat6">("cat6");

  const feOk = [1, 2, 3, 6].every((p) => !broken.includes(p));
  const allOk = broken.length === 0;

  let result = { speed: "1000 Mbps Full-Duplex", status: "ok" as "ok" | "warn" | "fail", reason: "Ke-8 pin utuh, port GbE, dan kabel mendukung Gigabit." };
  if (!feOk) {
    result = {
      speed: "Link Down (Terputus)",
      status: "fail",
      reason: "Salah satu pin wajib 1, 2, 3, atau 6 putus sehingga Ethernet tidak bisa negosiasi.",
    };
  } else if (port === "100") {
    result = {
      speed: "100 Mbps Full-Duplex (FE)",
      status: "warn",
      reason: "Walaupun kabel Cat5e/Cat6 utuh 8 pin, port perangkat hanya mendukung Fast Ethernet 100M.",
    };
  } else if (cable === "cat5") {
    result = {
      speed: "100 Mbps Full-Duplex",
      status: "warn",
      reason: "Kabel Cat5 lama (tanpa e) tidak memenuhi spesifikasi stabil Gigabit.",
    };
  } else if (!allOk) {
    result = {
      speed: "100 Mbps Full-Duplex (Turun)",
      status: "warn",
      reason: `Pin ${broken.slice().sort((a, b) => a - b).join(", ")} putus. Sisa pin 1-2-3-6 masih jalan, tapi mentok 100 Mbps.`,
    };
  }

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(["cat5", "cat5e", "cat6"] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCable(c)}
              className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] font-semibold cursor-pointer ${
                cable === c
                  ? "bg-[var(--amber)] border-[var(--amber)] text-[var(--amber-ink)]"
                  : "bg-[var(--surface)] border-[var(--border-default)] text-[var(--text-secondary)]"
              }`}
            >
              {c.toUpperCase()}
            </button>
          ))}
          <span className="mx-1 text-[var(--border-default)]">|</span>
          {(
            [
              ["1000", "Port 1000M GbE"],
              ["100", "Port 100M FE"],
            ] as const
          ).map(([val, lbl]) => (
            <button
              key={val}
              type="button"
              onClick={() => setPort(val)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                port === val
                  ? "bg-[var(--amber-tint)] border-[var(--amber)] text-[var(--amber)]"
                  : "bg-[var(--surface)] border-[var(--border-default)] text-[var(--text-secondary)]"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setBroken([])}
          disabled={broken.length === 0}
          className="px-2.5 py-1 rounded-lg border border-[var(--border-default)] bg-[var(--surface)] text-[11px] text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
        >
          Pulihkan 8 Pin
        </button>
      </div>

      <p className="text-[11px] text-[var(--text-muted)]">
        Klik pin 1 sampai 8 untuk mensimulasikan urat kabel putus saat crimping:
      </p>

      <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
        {T568B_PINS.map((p) => {
          const isCut = broken.includes(p.pin);
          return (
            <button
              key={p.pin}
              type="button"
              aria-pressed={isCut}
              onClick={() =>
                setBroken((prev) =>
                  prev.includes(p.pin) ? prev.filter((x) => x !== p.pin) : [...prev, p.pin]
                )
              }
              className={`rounded-xl border p-2 flex flex-col items-center gap-1 transition-colors cursor-pointer ${
                isCut
                  ? "bg-[var(--coral-tint)] border-[var(--coral)]"
                  : p.feRequired
                  ? "bg-[var(--surface)] border-[var(--text-muted)]"
                  : "bg-[var(--amber-tint)]/55 border-[var(--amber-border)]"
              }`}
            >
              <span className={`font-mono text-xs font-bold ${isCut ? "text-[var(--coral)] line-through" : "text-[var(--text-primary)]"}`}>
                {p.pin}
              </span>
              <span className={`font-mono text-[10.5px] ${isCut ? "text-[var(--coral)]" : "text-[var(--text-secondary)]"}`}>
                {isCut ? "PUTUS" : p.code}
              </span>
              <span className="font-mono text-[9.5px] text-[var(--text-muted)]">
                {p.sig}
              </span>
            </button>
          );
        })}
      </div>

      <div
        className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 ${
          result.status === "fail"
            ? "bg-[var(--coral-tint)] border-[var(--coral-border)]"
            : result.status === "warn"
            ? "bg-[var(--amber-tint)]/70 border-[var(--amber-border)]"
            : "bg-[var(--sage-tint)] border-[var(--sage-border)]"
        }`}
      >
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
            {result.status === "ok" ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-[var(--sage)]" />
            ) : (
              <AlertTriangle className={`w-3.5 h-3.5 ${result.status === "fail" ? "text-[var(--coral)]" : "text-[var(--amber)]"}`} />
            )}
            <span>Hasil Negosiasi: {result.speed}</span>
          </div>
          <p className="text-[11.5px] text-[var(--text-secondary)]">{result.reason}</p>
        </div>
      </div>
    </div>
  );
}

function NetGponDbmMeter() {
  const [dbm, setDbm] = useState(-25.69);

  let zone = {
    label: "Ideal",
    tone: "sage" as "sage" | "amber" | "coral",
    advice: "Daya cahaya berada di zona sehat ITU-T G.984.2 Class B+. Koneksi optik stabil jangka panjang.",
  };
  if (dbm > -8) {
    zone = {
      label: "Terlalu Kuat (Overload)",
      tone: "coral",
      advice: "Sinyal melebihi -8 dBm bisa menjenuhkan receiver ONT. Wajib tambah attenuator optik.",
    };
  } else if (dbm > -15) {
    zone = {
      label: "Normal Tinggi",
      tone: "amber",
      advice: "Masih aman untuk link up, namun lebih dekat ke batas atas dibanding zona ideal (-15 s/d -23 dBm).",
    };
  } else if (dbm <= -27) {
    zone = {
      label: "LOS (Putus)",
      tone: "coral",
      advice: "Di bawah batas sensitivitas Class B+ (-27 dBm). Cek tekukan patchcord kuning, konektor SC/APC berdebu, atau lapor ISP.",
    };
  } else if (dbm < -23) {
    zone = {
      label: "Rawan (Margin Tipis)",
      tone: "amber",
      advice: "Masih bisa link up, tetapi sangat rentan putus saat kabel tertekuk sedikit atau ODP lembap. Idealnya minta perbaikan ke ISP.",
    };
  }

  const pct = Math.max(0, Math.min(100, ((-dbm - 6) / (30 - 6)) * 100));
  const marginToLos = +(dbm - -27).toFixed(2);

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap gap-1.5">
        {[
          { lbl: "Ideal (-18.5)", val: -18.5 },
          { lbl: "Kasus Nyata (-25.69)", val: -25.69 },
          { lbl: "Kabel Ketekuk (-27.8)", val: -27.8 },
          { lbl: "Overload (-6.5)", val: -6.5 },
        ].map((p) => (
          <button
            key={p.lbl}
            type="button"
            onClick={() => setDbm(p.val)}
            className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] cursor-pointer ${
              Math.abs(dbm - p.val) < 0.05
                ? "bg-[var(--amber)] border-[var(--amber)] text-[var(--amber-ink)] font-bold"
                : "bg-[var(--surface)] border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {p.lbl}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-[var(--text-secondary)]">Geser daya terima (Rx Optical Power):</span>
          <span className="font-mono font-bold text-[var(--text-primary)] tabular-nums">
            {dbm.toFixed(2)} dBm
          </span>
        </div>
        <input
          type="range"
          min={-30}
          max={-6}
          step={0.1}
          value={dbm}
          onChange={(e) => setDbm(Number(e.target.value))}
          aria-label="Rx Optical Power dalam dBm"
          className="w-full accent-[var(--amber)] cursor-pointer"
        />
        <div className="relative h-6 rounded-lg overflow-hidden border border-[var(--border-default)] flex">
          <div className="h-full bg-[var(--elevated)] border-r border-[var(--border-default)] flex items-center justify-center font-mono text-[9.5px] text-[var(--text-muted)]" style={{ width: "8.3%" }}>
            &gt;-8
          </div>
          <div className="h-full bg-[var(--surface)] border-r border-[var(--border-default)] flex items-center justify-center font-mono text-[9.5px] text-[var(--text-muted)]" style={{ width: "29.2%" }}>
            Normal Tinggi
          </div>
          <div className="h-full bg-[var(--sage-tint)] border-r border-[var(--border-default)] flex items-center justify-center font-mono text-[10px] font-semibold text-[var(--sage)]" style={{ width: "33.3%" }}>
            Ideal (-15..-23)
          </div>
          <div className="h-full bg-[var(--amber-tint)] border-r border-[var(--border-default)] flex items-center justify-center font-mono text-[9.5px] text-[var(--amber)]" style={{ width: "16.7%" }}>
            Rawan
          </div>
          <div className="h-full bg-[var(--coral-tint)] flex items-center justify-center font-mono text-[9.5px] text-[var(--coral)]" style={{ width: "12.5%" }}>
            LOS
          </div>
          <div
            style={{ left: `${pct}%` }}
            className="absolute top-0 bottom-0 w-0.5 bg-[var(--text-primary)] -translate-x-1/2"
          />
        </div>
        <div className="flex justify-between font-mono text-[10px] text-[var(--text-muted)]">
          <span>-6 dBm (kuat)</span>
          <span>-15</span>
          <span>-23</span>
          <span>-27 (LOS)</span>
          <span>-30 dBm (lemah)</span>
        </div>
      </div>

      <div
        className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 ${
          zone.tone === "coral"
            ? "bg-[var(--coral-tint)] border-[var(--coral-border)]"
            : zone.tone === "sage"
            ? "bg-[var(--sage-tint)] border-[var(--sage-border)]"
            : "bg-[var(--amber-tint)]/70 border-[var(--amber-border)]"
        }`}
      >
        <div className="space-y-0.5 min-w-0 flex-1">
          <div className="text-xs font-bold text-[var(--text-primary)]">
            Status: {zone.label}
          </div>
          <p className="text-[11.5px] text-[var(--text-secondary)]">{zone.advice}</p>
        </div>
        <div className="font-mono text-xs font-bold text-[var(--text-primary)] bg-[var(--surface)] border border-[var(--border-default)] px-2.5 py-1.5 rounded-lg shrink-0">
          Margin LOS: {marginToLos >= 0 ? `+${marginToLos}` : marginToLos} dB
        </div>
      </div>
    </div>
  );
}

function NetWifiChannelPlanner() {
  const [ontCh, setOntCh] = useState(1);
  const [apCh, setApCh] = useState(6);
  const [width, setWidth] = useState<20 | 40>(20);
  const [dhcpv4, setDhcpv4] = useState(false);
  const [dhcpv6, setDhcpv6] = useState(false);

  const halfSpan = width === 40 ? 4 : 2;
  const dist = Math.abs(ontCh - apCh);
  const overlaps = dist < halfSpan * 2;
  const nonOverlapSet = new Set([1, 6, 11]);
  const chBad = !nonOverlapSet.has(apCh) || width === 40 || overlaps;

  const chToX = (ch: number) => 40 + ((ch - 1) / 10) * 320;
  const spanPx = width === 40 ? 115 : 64;

  const issues: string[] = [];
  if (dist === 0) issues.push("ONT dan AP berada di channel yang persis sama (co-channel interference).");
  else if (overlaps) issues.push(`Channel ${ontCh} dan ${apCh} saling bertabrakan (adjacent-channel interference).`);
  if (!nonOverlapSet.has(apCh)) issues.push(`Channel ${apCh} bukan kanal bersih (1, 6, 11) sehingga rawan RX discard tinggi.`);
  if (width === 40) issues.push("Lebar 40 MHz di 2.4 GHz memakan hampir seluruh spektrum dan menabrak Wi-Fi tetangga.");
  if (dhcpv4) issues.push("DHCPv4 ON di AP memicu konflik IP ganda (IP conflict / gagal konek).");
  if (dhcpv6) issues.push("DHCPv6 ON di AP menyebarkan DNS fe80::1 ganda yang bikin resolusi domain melambat.");

  return (
    <div className="space-y-3.5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
        <label className="rounded-xl bg-[var(--surface)] border border-[var(--border-default)] p-2.5 space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)] block">
            ONT Utama (2.4 GHz)
          </span>
          <div className="flex gap-1">
            {[1, 6, 11].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setOntCh(c)}
                className={`flex-1 py-1 rounded-md border font-mono text-[11px] cursor-pointer ${
                  ontCh === c ? "bg-[var(--amber)] border-[var(--amber)] text-[var(--amber-ink)] font-bold" : "border-[var(--border-default)] text-[var(--text-secondary)]"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </label>

        <label className="rounded-xl bg-[var(--surface)] border border-[var(--border-default)] p-2.5 space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)] block">
            AP Kamar (2.4 GHz)
          </span>
          <div className="flex gap-1">
            {[1, 4, 6, 11].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setApCh(c)}
                className={`flex-1 py-1 rounded-md border font-mono text-[11px] cursor-pointer ${
                  apCh === c ? "bg-[var(--amber)] border-[var(--amber)] text-[var(--amber-ink)] font-bold" : "border-[var(--border-default)] text-[var(--text-secondary)]"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </label>

        <label className="rounded-xl bg-[var(--surface)] border border-[var(--border-default)] p-2.5 space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)] block">
            Channel Width
          </span>
          <div className="flex gap-1">
            {([20, 40] as const).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setWidth(w)}
                className={`flex-1 py-1 rounded-md border font-mono text-[11px] cursor-pointer ${
                  width === w ? "bg-[var(--amber)] border-[var(--amber)] text-[var(--amber-ink)] font-bold" : "border-[var(--border-default)] text-[var(--text-secondary)]"
                }`}
              >
                {w} MHz
              </button>
            ))}
          </div>
        </label>

        <div className="rounded-xl bg-[var(--surface)] border border-[var(--border-default)] p-2.5 space-y-1.5">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)] block">
            DHCP Server di AP
          </span>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setDhcpv4((v) => !v)}
              className={`flex-1 py-1 rounded-md border font-mono text-[10.5px] cursor-pointer ${
                dhcpv4 ? "bg-[var(--coral-tint)] border-[var(--coral)] text-[var(--coral)] font-bold" : "border-[var(--border-default)] text-[var(--sage)]"
              }`}
            >
              v4 {dhcpv4 ? "ON" : "OFF"}
            </button>
            <button
              type="button"
              onClick={() => setDhcpv6((v) => !v)}
              className={`flex-1 py-1 rounded-md border font-mono text-[10.5px] cursor-pointer ${
                dhcpv6 ? "bg-[var(--coral-tint)] border-[var(--coral)] text-[var(--coral)] font-bold" : "border-[var(--border-default)] text-[var(--sage)]"
              }`}
            >
              v6 {dhcpv6 ? "ON" : "OFF"}
            </button>
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-[var(--surface)] border border-[var(--border-default)] p-3">
        <svg viewBox="0 0 400 116" className="w-full h-28">
          <line x1="16" y1="90" x2="384" y2="90" stroke="var(--border-default)" strokeWidth="1.5" />
          {/* ONT Curve */}
          <path
            d={`M ${chToX(ontCh) - spanPx} 90 Q ${chToX(ontCh)} 14 ${chToX(ontCh) + spanPx} 90`}
            fill="var(--elevated)"
            fillOpacity="0.6"
            stroke="var(--text-primary)"
            strokeWidth="2"
          />
          <text x={chToX(ontCh)} y="62" textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--text-primary)">
            ONT Ch {ontCh}
          </text>
          {/* AP Curve */}
          <path
            d={`M ${chToX(apCh) - spanPx} 90 Q ${chToX(apCh)} 20 ${chToX(apCh) + spanPx} 90`}
            fill={chBad ? "var(--coral-tint)" : "var(--amber-tint)"}
            fillOpacity="0.55"
            stroke={chBad ? "var(--coral)" : "var(--amber)"}
            strokeWidth="2.2"
            strokeDasharray={chBad ? "5 3" : undefined}
          />
          <text x={chToX(apCh)} y="46" textAnchor="middle" fontSize="10" fontWeight="700" fill={chBad ? "var(--coral)" : "var(--amber)"}>
            AP Ch {apCh}
          </text>
          {[1, 4, 6, 11].map((c) => (
            <text key={c} x={chToX(c)} y="106" textAnchor="middle" fontSize="9.5" fill="var(--text-muted)">
              Ch {c}
            </text>
          ))}
        </svg>
      </div>

      <div
        className={`rounded-xl border p-3 text-xs space-y-1 ${
          issues.length === 0
            ? "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]"
            : "bg-[var(--coral-tint)] border-[var(--coral-border)] text-[var(--coral)]"
        }`}
      >
        {issues.length === 0 ? (
          <div className="flex items-center gap-1.5 font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Konfigurasi ideal: 1 subnet datar, spektrum bersih tanpa tabrakan, nol DHCP ganda.</span>
          </div>
        ) : (
          issues.map((msg) => (
            <div key={msg} className="flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>{msg}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

const OSI_LAYERS = [
  { code: "L7", name: "Application", tcp: "Application", pdu: "Data / Payload", desc: "Antarmuka aplikasi pengguna (HTTP, DNS, SSH).", cmd: "curl.exe -v https://..." },
  { code: "L6", name: "Presentation", tcp: "Application", pdu: "Data / TLS", desc: "Format encoding, kompresi, dan enkripsi TLS 1.3.", cmd: "openssl s_client / curl --tls-max 1.2" },
  { code: "L5", name: "Session", tcp: "Application", pdu: "Data / Sesi", desc: "Pembukaan, pemeliharaan, dan penutupan sesi komunikasi.", cmd: "Cek log WebSocket / OP_HELLO timeout" },
  { code: "L4", name: "Transport", tcp: "Transport", pdu: "Segment / Datagram", desc: "Pengiriman ujung-ke-ujung TCP/UDP dan nomor port.", cmd: "Test-NetConnection host -Port 443" },
  { code: "L3", name: "Network", tcp: "Internet", pdu: "Packet", desc: "Pengalamatan IP, routing BGP/OSPF, TTL, dan batas MTU.", cmd: "ping -f -l 1452 1.1.1.1 | tracert -d" },
  { code: "L2", name: "Data Link", tcp: "Network Access", pdu: "Frame (MAC + CRC)", desc: "Komunikasi lokal LAN lewat Switch, VLAN, ARP, dan deteksi bit rusak.", cmd: "arp -a | Get-NetAdapterStatistics" },
  { code: "L1", name: "Physical", tcp: "Network Access", pdu: "Bits (0 / 1)", desc: "Kabel tembaga UTP T568B, pulsa cahaya fiber GPON (dBm), radio Wi-Fi.", cmd: "Get-NetAdapter (LinkSpeed 1 Gbps / 100 Mbps)" },
];

function NetOsiEncapsulation() {
  const [direction, setDirection] = useState<"encap" | "debug">("debug");
  const [idx, setIdx] = useState(6);

  const layer = OSI_LAYERS[idx];
  const stepForward = () => {
    setIdx((cur) =>
      direction === "encap" ? Math.min(6, cur + 1) : Math.max(0, cur - 1)
    );
  };
  const stepBack = () => {
    setIdx((cur) =>
      direction === "encap" ? Math.max(0, cur - 1) : Math.min(6, cur + 1)
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex p-0.5 rounded-lg border border-[var(--border-default)] bg-[var(--surface)]">
          <button
            type="button"
            onClick={() => {
              setDirection("debug");
              setIdx(6);
            }}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
              direction === "debug" ? "bg-[var(--amber)] text-[var(--amber-ink)]" : "text-[var(--text-secondary)]"
            }`}
          >
            Debug Bottom-Up (L1 {"->"} L7)
          </button>
          <button
            type="button"
            onClick={() => {
              setDirection("encap");
              setIdx(0);
            }}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
              direction === "encap" ? "bg-[var(--amber)] text-[var(--amber-ink)]" : "text-[var(--text-secondary)]"
            }`}
          >
            Enkapsulasi Kirim (L7 {"->"} L1)
          </button>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={stepBack}
            className="px-2.5 py-1 rounded-lg border border-[var(--border-default)] bg-[var(--surface)] text-xs text-[var(--text-primary)] cursor-pointer"
          >
            Mundur
          </button>
          <button
            type="button"
            onClick={stepForward}
            className="px-2.5 py-1 rounded-lg bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer"
          >
            Langkah Berikut
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
        <div className="md:col-span-7 space-y-1">
          {OSI_LAYERS.map((l, i) => {
            const active = i === idx;
            return (
              <button
                key={l.code}
                type="button"
                onClick={() => setIdx(i)}
                className={`w-full px-3 py-1.5 rounded-lg border flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                  active
                    ? "bg-[var(--amber-tint)] border-[var(--amber)]"
                    : "bg-[var(--surface)] border-[var(--border-default)] hover:border-[var(--text-muted)]"
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className="font-mono text-[11px] font-bold text-[var(--amber)] w-6 shrink-0">
                    {l.code}
                  </span>
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    {l.name}
                  </span>
                </span>
                <span className="font-mono text-[10.5px] text-[var(--text-muted)] shrink-0">
                  {l.tcp} · {l.pdu}
                </span>
              </button>
            );
          })}
        </div>

        <div className="md:col-span-5 rounded-xl bg-[var(--surface)] border border-[var(--border-default)] p-3.5 space-y-2.5">
          <div className="font-mono text-xs font-bold text-[var(--amber)]">
            {layer.code} · {layer.name}
          </div>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            {layer.desc}
          </p>
          <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Perintah Cek Cepat
            </div>
            <div className="font-mono text-[11px] text-[var(--text-primary)] break-words">
              {layer.cmd}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const CIDR_PRESETS = [
  { prefix: 24, mask: "255.255.255.0", total: 256, usable: 254, range: "192.168.18.1 - .254", bcast: "192.168.18.255", use: "1 LAN rumah / kantor standar" },
  { prefix: 25, mask: "255.255.255.128", total: 128, usable: 126, range: "192.168.18.1 - .126", bcast: "192.168.18.127", use: "Divisi ~100 perangkat" },
  { prefix: 26, mask: "255.255.255.192", total: 64, usable: 62, range: "192.168.18.1 - .62", bcast: "192.168.18.63", use: "Lantai / subnet server 50 host" },
  { prefix: 27, mask: "255.255.255.224", total: 32, usable: 30, range: "192.168.18.1 - .30", bcast: "192.168.18.31", use: "Lab kecil / ruang rapat" },
  { prefix: 28, mask: "255.255.255.240", total: 16, usable: 14, range: "192.168.18.1 - .14", bcast: "192.168.18.15", use: "Klaster mini / DMZ" },
  { prefix: 30, mask: "255.255.255.252", total: 4, usable: 2, range: "192.168.18.1 - .2", bcast: "192.168.18.3", use: "Link point-to-point antar 2 router" },
];

function NetCidrSubnetter() {
  const [prefix, setPrefix] = useState(26);
  const info = CIDR_PRESETS.find((p) => p.prefix === prefix) || CIDR_PRESETS[0];
  const hostBits = 32 - info.prefix;

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap gap-1.5">
        {CIDR_PRESETS.map((p) => (
          <button
            key={p.prefix}
            type="button"
            onClick={() => setPrefix(p.prefix)}
            className={`px-3 py-1.5 rounded-lg border font-mono text-xs font-semibold cursor-pointer ${
              prefix === p.prefix
                ? "bg-[var(--amber)] border-[var(--amber)] text-[var(--amber-ink)]"
                : "bg-[var(--surface)] border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            /{p.prefix}
          </button>
        ))}
      </div>

      <div className="space-y-1.5">
        <div className="flex justify-between font-mono text-[10.5px] text-[var(--text-muted)]">
          <span>{info.prefix} bit Network (terkunci)</span>
          <span>{hostBits} bit Host (bebas)</span>
        </div>
        <div className="grid grid-cols-16 sm:grid-cols-32 gap-0.5">
          {Array.from({ length: 32 }, (_, i) => {
            const isNet = i < info.prefix;
            return (
              <div
                key={i}
                title={`Bit ${i + 1}: ${isNet ? "Network" : "Host"}`}
                className={`h-5 rounded-[2px] border flex items-center justify-center font-mono text-[9px] ${
                  isNet
                    ? "bg-[var(--amber-tint)] border-[var(--amber-border)] text-[var(--amber)]"
                    : "bg-[var(--surface)] border-[var(--border-default)] text-[var(--text-muted)]"
                }`}
              >
                {isNet ? "N" : "H"}
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <div className="rounded-xl bg-[var(--surface)] border border-[var(--border-default)] p-2.5">
          <div className="font-mono text-[10px] text-[var(--text-muted)]">Subnet Mask</div>
          <div className="font-mono font-bold text-[var(--text-primary)] mt-0.5">{info.mask}</div>
        </div>
        <div className="rounded-xl bg-[var(--surface)] border border-[var(--border-default)] p-2.5">
          <div className="font-mono text-[10px] text-[var(--text-muted)]">Total / Host Aktif</div>
          <div className="font-mono font-bold text-[var(--amber)] mt-0.5">{info.total} / {info.usable}</div>
        </div>
        <div className="rounded-xl bg-[var(--surface)] border border-[var(--border-default)] p-2.5">
          <div className="font-mono text-[10px] text-[var(--text-muted)]">Rentang Usable</div>
          <div className="font-mono text-[11px] text-[var(--text-primary)] mt-0.5">{info.range}</div>
        </div>
        <div className="rounded-xl bg-[var(--surface)] border border-[var(--border-default)] p-2.5">
          <div className="font-mono text-[10px] text-[var(--text-muted)]">Broadcast</div>
          <div className="font-mono text-[11px] text-[var(--text-primary)] mt-0.5">{info.bcast}</div>
        </div>
      </div>
      <p className="text-[11.5px] text-[var(--text-secondary)]">
        Cocok untuk: <strong className="text-[var(--text-primary)]">{info.use}</strong> (rumus host aktif: 2^{hostBits} - 2 = {info.usable}).
      </p>
    </div>
  );
}

const HTTPS_STAGES = [
  { key: "dns", code: "01", title: "DNS Resolution", actors: "Browser <-> Resolver", metric: "time_namelookup", detail: "Menerjemahkan nama domain ke IP (A untuk IPv4, AAAA untuk IPv6) lewat cache, Root, TLD, hingga Authoritative.", fail: "Jika lambat: cek DNS fe80::1 ganda atau resolver ISP." },
  { key: "tcp", code: "02", title: "TCP 3-Way Handshake", actors: "Browser <-> Server :443", metric: "time_connect", detail: "SYN -> SYN-ACK -> ACK untuk membuka sesi Layer 4 yang andal dan menyepakati batas MSS.", fail: "Jika timeout: curigai packet loss backbone IPv4 atau firewall." },
  { key: "tls", code: "03", title: "TLS 1.3 (1-RTT)", actors: "Browser <-> Server :443", metric: "time_appconnect", detail: "ClientHello (SNI, Cipher, KeyShare >1200B) dibalas ServerHello + Sertifikat untuk membuat kunci simetris.", fail: "Jika macet setelah TCP OK: cek MTU PPPoE / PMTU blackhole." },
  { key: "http", code: "04", title: "HTTPS Terenkripsi", actors: "Browser <-> Server :443", metric: "time_total", detail: "Request GET/POST dan respons HTTP 200 OK mengalir dua arah serentak di dalam terowongan terenkripsi.", fail: "Jika TLS cepat tapi total lama: bottleneck ada di backend server." },
];

function NetHttpsHandshake({ initialStage }: { initialStage?: string }) {
  const startIdx = Math.max(0, HTTPS_STAGES.findIndex((s) => s.key === initialStage));
  const [idx, setIdx] = useState(startIdx);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setIdx((p) => {
        if (p >= HTTPS_STAGES.length - 1) {
          setPlaying(false);
          return p;
        }
        return p + 1;
      });
    }, 950);
    return () => window.clearInterval(timer);
  }, [playing]);

  const stage = HTTPS_STAGES[idx];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] text-[var(--text-muted)]">
          Tahap aktif: {stage.code} · {stage.metric}
        </span>
        <button
          type="button"
          onClick={() => {
            setIdx(0);
            setPlaying(true);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer"
        >
          <Play className="w-3 h-3" />
          <span>{playing ? "Berjalan..." : "Simulasikan 4 Tahap"}</span>
        </button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {HTTPS_STAGES.map((s, i) => (
          <button
            key={s.key}
            type="button"
            onClick={() => {
              setPlaying(false);
              setIdx(i);
            }}
            className={`text-left rounded-xl border p-2.5 transition-colors cursor-pointer ${
              i === idx
                ? "bg-[var(--amber-tint)] border-[var(--amber)]"
                : i < idx
                ? "bg-[var(--surface)] border-[var(--amber-border)]"
                : "bg-[var(--surface)] border-[var(--border-default)]"
            }`}
          >
            <div className="font-mono text-[11px] font-bold text-[var(--amber)]">{s.code}</div>
            <div className="text-xs font-bold text-[var(--text-primary)] mt-0.5 leading-snug">{s.title}</div>
            <div className="font-mono text-[10px] text-[var(--text-muted)] mt-1">{s.metric}</div>
          </button>
        ))}
      </div>
      <div className="rounded-xl bg-[var(--surface)] border border-[var(--border-default)] p-3.5 space-y-1.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <strong className="text-[var(--text-primary)]">{stage.title}</strong>
          <span className="font-mono text-[10.5px] text-[var(--amber)]">{stage.actors}</span>
        </div>
        <p className="text-[var(--text-secondary)] leading-relaxed">{stage.detail}</p>
        <p className="text-[11.5px] text-[var(--text-muted)] pt-1 border-t border-[var(--border-subtle)]">
          Diagnosa gagal: {stage.fail}
        </p>
      </div>
    </div>
  );
}

function NetMtuPingLab() {
  const [payload, setPayload] = useState(1452);
  const [linkMtu, setLinkMtu] = useState(1480);

  const total = payload + 28; // 20B IP + 8B ICMP
  const ok = total <= linkMtu;
  const maxPayload = linkMtu - 28;

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap gap-1.5">
        {[
          { lbl: "Ethernet (MTU 1500)", val: 1500 },
          { lbl: "PPPoE (MTU 1492)", val: 1492 },
          { lbl: "ISP Tunnel (MTU 1480)", val: 1480 },
        ].map((p) => (
          <button
            key={p.val}
            type="button"
            onClick={() => setLinkMtu(p.val)}
            className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] cursor-pointer ${
              linkMtu === p.val
                ? "bg-[var(--amber)] border-[var(--amber)] text-[var(--amber-ink)] font-bold"
                : "bg-[var(--surface)] border-[var(--border-default)] text-[var(--text-secondary)]"
            }`}
          >
            {p.lbl}
          </button>
        ))}
      </div>

      <div className="space-y-1.5">
        <div className="flex justify-between text-xs">
          <span className="text-[var(--text-secondary)]">Payload ICMP (`-l`):</span>
          <span className="font-mono font-bold text-[var(--text-primary)] tabular-nums">
            {payload}B (+28B header = {total}B)
          </span>
        </div>
        <input
          type="range"
          min={1400}
          max={1484}
          step={4}
          value={payload}
          onChange={(e) => setPayload(Number(e.target.value))}
          aria-label="Payload ICMP dalam byte"
          className="w-full accent-[var(--amber)] cursor-pointer"
        />
        <div className="relative h-7 rounded-lg bg-[var(--surface)] border border-[var(--border-default)] overflow-hidden flex">
          <div
            className={`h-full flex items-center justify-center font-mono text-[10px] font-semibold ${
              ok ? "bg-[var(--sage-tint)] text-[var(--sage)]" : "bg-[var(--coral-tint)] text-[var(--coral)]"
            }`}
            style={{ width: `${Math.min(100, (payload / 1512) * 100)}%` }}
          >
            Payload {payload}B
          </div>
          <div
            className="h-full bg-[var(--amber-tint)] border-l border-[var(--amber-border)] flex items-center justify-center font-mono text-[9px] text-[var(--amber)]"
            style={{ width: `${(28 / 1512) * 100}%` }}
          >
            28
          </div>
          <div
            style={{ left: `${(linkMtu / 1512) * 100}%` }}
            className="absolute top-0 bottom-0 w-0.5 bg-[var(--text-primary)]"
            title={`Batas MTU ${linkMtu}B`}
          />
        </div>
        <div className="flex justify-between font-mono text-[10px] text-[var(--text-muted)]">
          <span>Command: ping -f -l {payload} 1.1.1.1</span>
          <span>Batas efektif: {maxPayload}B payload</span>
        </div>
      </div>

      <div
        className={`rounded-xl border p-3 font-mono text-[11.5px] ${
          ok
            ? "bg-[var(--sage-tint)] border-[var(--sage-border)] text-[var(--sage)]"
            : "bg-[var(--coral-tint)] border-[var(--coral-border)] text-[var(--coral)]"
        }`}
      >
        {ok
          ? `Reply from 1.1.1.1: bytes=${payload} time=24ms (LOLOS <= ${linkMtu}B)`
          : `Packet needs to be fragmented but DF set. (DROP ${total}B > MTU ${linkMtu}B)`}
      </div>
    </div>
  );
}

function NetDualstackDebug({ initialTarget }: { initialTarget?: string }) {
  const [target, setTarget] = useState<"youtube" | "discord" | "roblox">(
    initialTarget === "discord" || initialTarget === "roblox" ? initialTarget : "discord"
  );
  const [warpOn, setWarpOn] = useState(false);

  const isDualStack = target === "youtube";
  const pathHealthy = isDualStack || warpOn;
  const routeText = isDualStack
    ? "Native IPv6 (AAAA) -> Langsung tanpa CGNAT"
    : warpOn
    ? "IPv4 dibungkus Tunnel MASQUE via IPv6 -> Colo Cloudflare SIN"
    : "IPv4 A-only -> CGNAT ISP -> Hop 12-13 Backbone Macet";
  const resultText = isDualStack
    ? "8/8 Sukses · connect 34-41 ms · Streaming 4K lancar"
    : warpOn
    ? "HTTP 200 OK · ~113 ms · Tunnel 24 ms (0% loss)"
    : target === "discord"
    ? "1/8 Sukses · OP_HELLO Timeout 30 detik (40-80% loss)"
    : "0/8 Sukses · HttpError: Timedout (40-80% loss)";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["youtube", "YouTube (A + AAAA)"],
              ["discord", "Discord (A-only)"],
              ["roblox", "Roblox (A-only)"],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTarget(k)}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                target === k
                  ? "bg-[var(--amber)] border-[var(--amber)] text-[var(--amber-ink)]"
                  : "bg-[var(--surface)] border-[var(--border-default)] text-[var(--text-secondary)]"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setWarpOn((w) => !w)}
          className={`px-3 py-1.5 rounded-lg border font-mono text-xs font-semibold cursor-pointer ${
            warpOn
              ? "bg-[var(--sage-tint)] border-[var(--sage)] text-[var(--sage)]"
              : "bg-[var(--surface)] border-[var(--border-default)] text-[var(--text-primary)]"
          }`}
        >
          WARP MASQUE: {warpOn ? "ON" : "OFF"}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
        <div className="rounded-xl bg-[var(--surface)] border border-[var(--border-default)] p-3">
          <div className="font-mono text-[10px] text-[var(--text-muted)]">1. PC &amp; LAN Lokal</div>
          <div className="font-bold text-[var(--text-primary)] mt-1">Sehat (1 ms, 0% loss)</div>
        </div>
        <div
          className={`rounded-xl border p-3 ${
            pathHealthy
              ? "bg-[var(--sage-tint)] border-[var(--sage-border)]"
              : "bg-[var(--coral-tint)] border-[var(--coral-border)]"
          }`}
        >
          <div className="font-mono text-[10px] text-[var(--text-muted)]">2. Jalur ISP</div>
          <div className="font-bold text-[var(--text-primary)] mt-1">{routeText}</div>
        </div>
        <div
          className={`rounded-xl border p-3 ${
            pathHealthy
              ? "bg-[var(--sage-tint)] border-[var(--sage-border)]"
              : "bg-[var(--coral-tint)] border-[var(--coral-border)]"
          }`}
        >
          <div className="font-mono text-[10px] text-[var(--text-muted)]">3. Hasil Akhir</div>
          <div className={`font-bold mt-1 ${pathHealthy ? "text-[var(--sage)]" : "text-[var(--coral)]"}`}>
            {resultText}
          </div>
        </div>
      </div>
    </div>
  );
}

const VPC_NODES = [
  { id: "edge", zone: "Edge", name: "CDN + WAF", phys: "Pos satpam + gudang cabang", detail: "Menyajikan aset statis dekat pengguna dan memblokir DDoS/serangan L7 sebelum menyentuh VPC." },
  { id: "igw", zone: "VPC", name: "IGW", phys: "Gerbang utama kompleks", detail: "Internet Gateway menghubungkan Public Subnet di VPC dengan jaringan internet publik." },
  { id: "alb", zone: "Public", name: "ALB", phys: "Resepsionis pembagi antrean", detail: "Load Balancer membagi trafik HTTPS ke banyak server/ingress sehat dan melakukan terminasi TLS." },
  { id: "nat", zone: "Public", name: "NAT GW", phys: "Pintu keluar satu arah", detail: "Memungkinkan pod dan DB di Private Subnet mengunduh update keluar tanpa bisa ditembak langsung dari internet." },
  { id: "ingress", zone: "K8s", name: "Ingress", phys: "Router URL L7", detail: "Mengarahkan path (/api, /web) ke Service Kubernetes internal yang tepat." },
  { id: "svc", zone: "K8s", name: "Service + CoreDNS", phys: "Nomor telepon kantor stabil", detail: "Memberi IP dan nama DNS stabil di depan Pod yang IP-nya selalu berubah saat restart/scale." },
  { id: "pod", zone: "K8s", name: "Pods + mTLS", phys: "Ruang kerja terenkripsi", detail: "Kontainer aplikasi dengan sidecar Envoy (Zero Trust: verifikasi & enkripsi antar pod)." },
  { id: "db", zone: "Private", name: "PostgreSQL :5432", phys: "Brankas tertutup", detail: "Hanya menerima koneksi port 5432 dari subnet aplikasi lewat aturan Security Group eksplisit." },
];

const VPC_FLOWS: Record<string, string[]> = {
  inbound: ["edge", "igw", "alb", "ingress", "svc", "pod"],
  db: ["pod", "db"],
  outbound: ["pod", "nat", "igw"],
};

function NetCloudVpcExplorer({ initialFlow }: { initialFlow?: string }) {
  const [flow, setFlow] = useState<"inbound" | "db" | "outbound">(
    initialFlow === "db" || initialFlow === "outbound" ? initialFlow : "inbound"
  );
  const [selectedId, setSelectedId] = useState(
    initialFlow === "db" ? "pod" : initialFlow === "outbound" ? "nat" : "ingress"
  );
  const activeSet = new Set(VPC_FLOWS[flow]);
  const current = VPC_NODES.find((n) => n.id === selectedId) || VPC_NODES[0];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ["inbound", "Alur 1: Inbound HTTPS"],
            ["db", "Alur 2: App -> Private DB"],
            ["outbound", "Alur 3: Outbound NAT GW"],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setFlow(k)}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
              flow === k
                ? "bg-[var(--amber)] border-[var(--amber)] text-[var(--amber-ink)]"
                : "bg-[var(--surface)] border-[var(--border-default)] text-[var(--text-secondary)]"
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {VPC_NODES.map((n) => {
          const inFlow = activeSet.has(n.id);
          const selected = n.id === selectedId;
          return (
            <button
              key={n.id}
              type="button"
              onClick={() => setSelectedId(n.id)}
              className={`text-left rounded-xl border p-2.5 transition-colors cursor-pointer ${
                selected
                  ? "bg-[var(--amber-tint)] border-[var(--amber)]"
                  : inFlow
                  ? "bg-[var(--surface)] border-[var(--amber-border)]"
                  : "bg-[var(--surface)]/50 border-[var(--border-subtle)] opacity-55"
              }`}
            >
              <div className="font-mono text-[10px] text-[var(--amber)]">{n.zone}</div>
              <div className="text-xs font-bold text-[var(--text-primary)] mt-0.5 leading-snug">
                {n.name}
              </div>
            </button>
          );
        })}
      </div>

      <div className="rounded-xl bg-[var(--surface)] border border-[var(--border-default)] p-3.5 space-y-1.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <strong className="text-[var(--text-primary)]">{current.name} ({current.zone})</strong>
          <span className="font-mono text-[10.5px] text-[var(--text-muted)]">
            Padanan fisik: {current.phys}
          </span>
        </div>
        <p className="text-[var(--text-secondary)] leading-relaxed">{current.detail}</p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Dispatcher                                                               */
/* -------------------------------------------------------------------------- */

export function InteractiveLessonDiagram({ spec }: { spec: InteractiveDiagramSpec }) {
  const badge = spec.preset ? "Simulasi Interaktif" : "Eksplorasi Interaktif";
  const initialStage =
    typeof spec.config?.initialStage === "string" ? spec.config.initialStage : undefined;
  const initialTarget =
    typeof spec.config?.initialTarget === "string" ? spec.config.initialTarget : undefined;
  const initialFlow =
    typeof spec.config?.initialFlow === "string" ? spec.config.initialFlow : undefined;

  let body: React.ReactNode = null;
  switch (spec.preset) {
    case "net-physical-studio":
      body = <NetPhysicalStudio />;
      break;
    case "net-utp-pinout-tester":
      body = <NetUtpPinoutTester />;
      break;
    case "net-gpon-dbm-meter":
      body = <NetGponDbmMeter />;
      break;
    case "net-wifi-channel-planner":
      body = <NetWifiChannelPlanner />;
      break;
    case "net-osi-encapsulation":
      body = <NetOsiEncapsulation />;
      break;
    case "net-cidr-subnetter":
      body = <NetCidrSubnetter />;
      break;
    case "net-https-handshake":
      body = <NetHttpsHandshake initialStage={initialStage} />;
      break;
    case "net-mtu-ping-lab":
      body = <NetMtuPingLab />;
      break;
    case "net-dualstack-debug":
      body = <NetDualstackDebug initialTarget={initialTarget} />;
      break;
    case "net-cloud-vpc-explorer":
      body = <NetCloudVpcExplorer initialFlow={initialFlow} />;
      break;
    case "pc-anatomy-explorer":
      body = <PcAnatomyExplorer />;
      break;
    case "pc-gpu-comparator":
      body = <PcGpuComparator />;
      break;
    case "pc-bottleneck-sim":
      body = <PcBottleneckSim />;
      break;
    case "pc-monitor-lab":
      body = <PcMonitorLab />;
      break;
    case "pc-mouse-lab":
      body = <PcMouseLab />;
      break;
    case "pc-build-wishlist":
      body = <PcBuildWishlistWidget />;
      break;
    default:
      if (spec.mode === "pipeline-explorer") {
        body = <GenericPipelineExplorer config={spec.config} />;
      } else if (spec.mode === "flow-simulator") {
        body = <GenericFlowSimulator config={spec.config} />;
      } else if (spec.mode === "layer-inspector") {
        body = <GenericLayerInspector config={spec.config} />;
      }
      break;
  }

  if (!body) return null;
  return (
    <Frame title={spec.title} subtitle={spec.subtitle} badge={badge}>
      {body}
    </Frame>
  );
}
