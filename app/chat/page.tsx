"use client";

import React, { useEffect, useState } from "react";
import { CielShell } from "@/components/CielShell";
import { EmptyState } from "@/components/EmptyState";
import type { ChatMessageRecord, ChatTopic } from "@/lib/types";

const TOPICS: Array<{ id: ChatTopic | "all"; label: string; desc: string }> = [
  { id: "all", label: "Semua Topic", desc: "Gabungan Ciel HQ" },
  { id: "briefing", label: "#briefing", desc: "EOD, Sholat & Agenda" },
  { id: "health", label: "#health", desc: "TKPI, Habit & Craving" },
  { id: "finance", label: "#finance", desc: "Diablo Ledger Bridge" },
  { id: "learn", label: "#learn", desc: "Progress & Tutor" },
  { id: "general", label: "#general", desc: "Chat Bebas & Cross-Log" },
];

export default function ChatPage() {
  const [topic, setTopic] = useState<ChatTopic | "all">("all");
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [input, setInput] = useState("");
  const [imageB64, setImageB64] = useState("");
  const [imageMime, setImageMime] = useState("image/jpeg");
  const [sending, setSending] = useState(false);
  const [warning, setWarning] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/chat?topic=${topic}`)
      .then((r) => r.json())
      .then((json: { messages?: ChatMessageRecord[] }) => {
        if (active && json.messages) setMessages(json.messages);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [topic]);

  async function runZeroTokenSummary() {
    const snap = (await fetch("/api/dashboard").then((r) => r.json())) as {
      calories: { caloriesIn: number; baselineTdee: number; netDelta: number };
      habits: { smokingToday: number; smokingQuota: number };
      finance: { safeToSpendDaily: number };
    };
    const msg: ChatMessageRecord = {
      id: `recap_${Date.now()}`,
      topic: "briefing",
      sender: "ciel",
      source: "web",
      body: `Rekap Cepat (0 Token):\n• Kalori: ${snap.calories.caloriesIn} / Base ${snap.calories.baselineTdee} kcal (Net ${snap.calories.netDelta})\n• Rokok: ${snap.habits.smokingToday}/${snap.habits.smokingQuota} btg\n• Jatah Kas Diablo: Rp ${snap.finance.safeToSpendDaily.toLocaleString("id-ID")}`,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, msg]);
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() && !imageB64) return;
    setSending(true);
    setWarning("");
    const targetTopic: ChatTopic = topic === "all" ? "general" : topic;
    const byok = window.localStorage.getItem("ciel_byok_gemini") || undefined;

    try {
      if (imageB64) {
        const scanRes = await fetch("/api/scan-meal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: input.trim(),
            imageBase64: imageB64,
            imageMimeType: imageMime,
            saveToLog: true,
            byokGeminiKey: byok,
          }),
        });
        const scanJson = (await scanRes.json()) as {
          telegramFileId?: string;
          softQuotaWarning?: string;
          estimate?: {
            title: string;
            calories: number;
            proteinG: number;
            hiddenCalorieQuestion?: string;
          };
        };
        const userMsg: ChatMessageRecord = {
          id: `u_${Date.now()}`,
          topic: targetTopic,
          sender: "user",
          source: "web",
          body: input.trim() || "[Foto makanan / struk]",
          telegramFileId: scanJson.telegramFileId,
          createdAt: new Date().toISOString(),
        };
        const cielMsg: ChatMessageRecord = {
          id: `c_${Date.now() + 1}`,
          topic: targetTopic,
          sender: "ciel",
          source: "web",
          body: scanJson.estimate
            ? `${scanJson.estimate.title}: ${scanJson.estimate.calories} kcal (Protein ${scanJson.estimate.proteinG}g · TKPI).${
                scanJson.estimate.hiddenCalorieQuestion
                  ? ` ${scanJson.estimate.hiddenCalorieQuestion}`
                  : ""
              }`
            : "Foto sudah kuanalisis ya!",
          createdAt: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, userMsg, cielMsg]);
        if (scanJson.softQuotaWarning) setWarning(scanJson.softQuotaWarning);
      } else {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            topic: targetTopic,
            text: input.trim(),
            byokGeminiKey: byok,
          }),
        });
        const json = (await res.json()) as {
          userMessage?: ChatMessageRecord;
          cielMessage?: ChatMessageRecord;
          softQuotaWarning?: string;
        };
        setMessages((prev) => [
          ...prev,
          ...(json.userMessage ? [json.userMessage] : []),
          ...(json.cielMessage ? [json.cielMessage] : []),
        ]);
        if (json.softQuotaWarning) setWarning(json.softQuotaWarning);
      }
      setInput("");
      setImageB64("");
    } finally {
      setSending(false);
    }
  }

  return (
    <CielShell>
      <header className="mb-4">
        <h1 className="text-2xl font-bold">Hybrid Mirror Chat · Ciel HQ</h1>
        <p className="text-xs text-[var(--text-muted)]">
          2-Way Mirror `life.chat_messages` &lt;-&gt; Telegram Ciel HQ (teks-first, media via `telegram_file_id` 0 MB DB).
        </p>
      </header>

      {warning ? (
        <div className="mb-3 px-4 py-2 rounded-2xl bg-[var(--amber-tint)] border border-[var(--amber-border)] text-xs text-[var(--amber)]">
          {warning}
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Topic Ciel HQ + Status Card (11_Chat_Room_Desktop parity) */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-2">
            <div className="text-xs font-bold px-2 pb-1 text-[var(--text-secondary)]">
              Topic Ciel HQ
            </div>
            {TOPICS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTopic(t.id)}
                className={`w-full text-left rounded-2xl px-3.5 py-2.5 cursor-pointer transition-colors border ${
                  topic === t.id
                    ? "bg-[var(--amber)] text-[var(--amber-ink)] border-[var(--amber)]"
                    : "bg-[var(--inset)] border-[var(--border-subtle)] hover:border-[var(--border-default)]"
                }`}
              >
                <div className="text-xs font-bold">{t.label}</div>
                <div
                  className={`text-[11px] ${
                    topic === t.id ? "text-[var(--amber-ink)]/80" : "text-[var(--text-muted)]"
                  }`}
                >
                  {t.desc}
                </div>
              </button>
            ))}
          </div>

          <div className="rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 space-y-3">
            <div className="flex items-center gap-3">
              <img
                src="/assets/ciel-avatar.png"
                alt="Ciel"
                className="w-10 h-10 rounded-full border border-[var(--amber)] object-cover"
              />
              <div>
                <div className="text-xs font-bold">Ciel HQ · Live Mirror</div>
                <div className="text-[11px] text-[var(--sage)] font-mono">
                  Gemini 3.x Free + TG Bridge
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={runZeroTokenSummary}
              className="w-full py-2.5 rounded-xl bg-[var(--inset)] border border-[var(--border-default)] hover:border-[var(--amber)] text-xs font-semibold cursor-pointer"
            >
              Rekap Akhir Hari (0 Token)
            </button>
          </div>
        </aside>

        {/* Right Column: Chat Stream */}
        <section className="lg:col-span-8 rounded-3xl bg-[var(--surface)] border border-[var(--border-subtle)] p-4 md:p-6 flex flex-col min-h-[66vh]">
          <div className="flex-1 space-y-3 overflow-y-auto pr-1">
            {messages.length === 0 ? (
              <div className="py-10">
                <EmptyState
                  title={`Belum ada riwayat chat di ${topic === "all" ? "Ciel HQ" : `#${topic}`}`}
                  description="Ketik pesan ngobrol, 'makan siang ayam bakar 25k', atau upload foto makanan untuk scan TKPI otomatis."
                  actionLabel="Tampilkan Rekap (0 Token)"
                  onAction={runZeroTokenSummary}
                />
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.sender === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-xl rounded-2xl px-4 py-3 text-sm space-y-2 border ${
                      m.sender === "user"
                        ? "bg-[var(--elevated)] border-[var(--border-default)]"
                        : "bg-[var(--inset)] border-[var(--border-subtle)]"
                    }`}
                  >
                    {m.telegramFileId ? (
                      <img
                        src={`/api/media/${encodeURIComponent(m.telegramFileId)}`}
                        alt="Media chat Telegram"
                        className="rounded-xl max-h-48 object-cover"
                      />
                    ) : null}
                    <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
                    <div className="text-[10px] font-mono text-[var(--text-muted)] flex gap-2">
                      <span>#{m.topic}</span>
                      <span>· Mirror {m.source === "telegram" ? "TG" : "Web"}</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {imageB64 ? (
            <div className="mt-3 flex items-center justify-between rounded-xl bg-[var(--inset)] border border-[var(--amber-border)] px-3 py-2 text-xs">
              <span>Foto siap dianalisis Gemini Vision + disimpan via TG `file_id`</span>
              <button
                type="button"
                onClick={() => setImageB64("")}
                className="text-[var(--coral)] font-semibold cursor-pointer"
              >
                Hapus Foto
              </button>
            </div>
          ) : null}

          <form
            onSubmit={handleSend}
            className="mt-4 pt-4 border-t border-[var(--border-subtle)] flex gap-2 items-center"
          >
            <label className="px-3.5 py-2.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-xs font-semibold cursor-pointer shrink-0">
              Foto
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  setImageMime(f.type || "image/jpeg");
                  const reader = new FileReader();
                  reader.onload = () => setImageB64(String(reader.result || ""));
                  reader.readAsDataURL(f);
                }}
              />
            </label>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ketik pesan, 'makan siang ayam bakar 25k', atau upload foto..."
              className="flex-1 rounded-full bg-[var(--inset)] border border-[var(--border-default)] px-4 py-2.5 text-sm focus:outline-none focus:border-[var(--amber)]"
            />
            <button
              type="submit"
              disabled={sending}
              className="px-5 py-2.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-sm font-bold cursor-pointer disabled:opacity-50"
            >
              {sending ? "Kirim..." : "Kirim"}
            </button>
          </form>
        </section>
      </div>
    </CielShell>
  );
}
