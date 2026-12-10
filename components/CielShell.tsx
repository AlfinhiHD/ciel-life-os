"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BookOpen,
  Compass,
  Home,
  Kanban,
  MessageSquare,
  Settings,
  Wallet,
} from "lucide-react";
import { resolveTimeTheme, type TimeThemeKey } from "@/lib/time-theme";

interface CielShellProps {
  children: React.ReactNode;
  isDemo?: boolean;
  initialTheme?: string;
}

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/chat", label: "Chat", icon: MessageSquare },
  { href: "/health", label: "Health", icon: Activity },
  { href: "/board", label: "Board", icon: Kanban },
  { href: "/learn", label: "Learn", icon: BookOpen },
  { href: "/finance", label: "Finance", icon: Wallet },
  { href: "/settings", label: "Settings", icon: Settings },
];

const THEME_CYCLE: Array<"auto" | TimeThemeKey> = [
  "auto",
  "morning",
  "daylight",
  "sunset",
  "night",
];

export function CielShell({
  children,
  isDemo = false,
  initialTheme = "auto",
}: CielShellProps) {
  const pathname = usePathname();
  const [themePref, setThemePref] = useState<string>(initialTheme);

  const activeMeta = resolveTimeTheme(themePref);

  useEffect(() => {
    const saved = window.localStorage.getItem("ciel_time_theme");
    if (saved) setThemePref(saved);
  }, []);

  useEffect(() => {
    const resolved = resolveTimeTheme(themePref);
    document.documentElement.setAttribute("data-time-theme", resolved.key);
    window.localStorage.setItem("ciel_time_theme", themePref);
  }, [themePref]);

  function handleCycleTheme() {
    const idx = THEME_CYCLE.indexOf(themePref as "auto" | TimeThemeKey);
    const next = THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
    setThemePref(next);
  }

  return (
    <div className="min-h-screen bg-[var(--canvas)] text-[var(--text-primary)] pb-24 md:pb-6 md:pl-22">
      {/* Desktop Floating Rail (V7 FigCraft Parity) */}
      <aside
        aria-label="Navigasi Utama"
        className="hidden md:flex fixed left-4 top-4 bottom-4 w-14 flex-col items-center justify-between py-4 rounded-[26px] bg-[var(--rail-bg)] border border-[var(--border-subtle)] z-30"
      >
        <Link
          href="/"
          className="w-10 h-10 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] font-bold flex items-center justify-center text-base shadow-sm"
          title="Ciel Life OS"
        >
          C
        </Link>

        <nav className="flex flex-col gap-2">
          {NAV_ITEMS.slice(0, 6).map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.label}
                aria-label={item.label}
                className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
                  active
                    ? "bg-[var(--amber)] text-[var(--amber-ink)]"
                    : "text-[#9A94A6] hover:text-white hover:bg-white/10"
                }`}
              >
                <Icon className="w-4 h-4" />
              </Link>
            );
          })}
        </nav>

        <div className="flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={handleCycleTheme}
            title={`Tema: ${activeMeta.label} (${themePref})`}
            aria-label="Ganti fase waktu Mimikyu"
            className="w-9 h-9 rounded-full border border-white/15 flex items-center justify-center text-[#C5BEB8] hover:text-white cursor-pointer"
          >
            <Compass className="w-4 h-4" />
          </button>
          <Link
            href="/settings"
            title="Settings & Profil Ciel"
            aria-label="Settings & Profil"
            className={`w-10 h-10 rounded-full overflow-hidden border-2 transition-colors ${
              pathname.startsWith("/settings")
                ? "border-[var(--amber)] ring-2 ring-[var(--amber)]/40"
                : "border-[var(--amber)]/75 hover:border-[var(--amber)]"
            }`}
          >
            <img
              src="/assets/ciel-avatar.png"
              alt="Ciel"
              className="w-full h-full object-cover"
            />
          </Link>
        </div>
      </aside>

      {/* Main Content Container */}
      <div className="max-w-[1360px] mx-auto px-4 md:px-6 pt-4 md:pt-6">
        {isDemo ? (
          <div className="mb-4 px-4 py-2 rounded-2xl bg-[var(--amber-tint)] border border-[var(--amber-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] font-semibold">
                PUBLIC DEMO
              </span>
              <span className="text-[var(--text-secondary)]">
                Mode portfolio read-only. Simulasi bisa dicoba langsung tanpa login.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCycleTheme}
                className="px-2.5 py-1 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-[var(--text-primary)] font-medium cursor-pointer"
              >
                {activeMeta.label} ({themePref})
              </button>
              <Link
                href="/login"
                className="px-3 py-1 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] font-semibold"
              >
                Login Telegram
              </Link>
            </div>
          </div>
        ) : null}

        {children}
      </div>

      {/* Mobile Floating Dock */}
      <nav
        aria-label="Navigasi Mobile"
        className="md:hidden fixed bottom-3 left-3 right-3 h-15 rounded-full bg-[var(--rail-bg)] border border-[var(--border-default)] px-2 flex items-center justify-around z-40 shadow-lg"
      >
        {NAV_ITEMS.slice(0, 5).map((item) => {
          const active =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`px-3 py-2 rounded-full text-xs font-semibold transition-colors ${
                active
                  ? "bg-[var(--amber)] text-[var(--amber-ink)]"
                  : "text-[#B8B2C4]"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
