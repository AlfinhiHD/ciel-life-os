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
  Loader2,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Timer,
  Wallet,
} from "lucide-react";
import { resolveTimeTheme, type TimeThemeKey } from "@/lib/time-theme";
import {
  applyAndPersistTheme,
  readStoredFontScale,
  readStoredThemePref,
} from "@/lib/theme-client";
import { CielToastHost } from "@/components/CielToast";
import { usePomodoro } from "@/components/PomodoroProvider";
import { PomodoroWidget } from "@/components/PomodoroWidget";

interface CielShellProps {
  children: React.ReactNode;
  isDemo?: boolean;
  initialTheme?: string;
}

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/chat", label: "Chat", icon: MessageSquare },
  { href: "/health", label: "Health", icon: Activity },
  { href: "/learn", label: "Learn", icon: BookOpen },
  { href: "/finance", label: "Finance", icon: Wallet },
  { href: "/board", label: "Board", icon: Kanban },
];

const DOCK_ITEMS = NAV_ITEMS.filter((n) => n.href !== "/board");

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

const THEME_CYCLE: Array<"auto" | TimeThemeKey> = [
  "auto",
  "morning",
  "daylight",
  "sunset",
  "night",
  "lucario",
  "lucario-light",
];

const SIDEBAR_STORAGE_KEY = "ciel_sidebar_collapsed";

export function CielShell({
  children,
  isDemo = false,
  initialTheme = "auto",
}: CielShellProps) {
  const pathname = usePathname();
  const [themePref, setThemePref] = useState<string>(initialTheme);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const pomodoro = usePomodoro();

  const activeMeta = resolveTimeTheme(themePref);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  useEffect(() => {
    const resolvedPref = readStoredThemePref(initialTheme);
    setThemePref(resolvedPref);
    document.documentElement.setAttribute(
      "data-time-theme",
      resolveTimeTheme(resolvedPref).key
    );
    document.documentElement.setAttribute("data-font-scale", readStoredFontScale());

    try {
      setSidebarCollapsed(window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "1");
    } catch {
      // Ignore storage error
    }

    function onThemeChange(e: Event) {
      const next = (e as CustomEvent<string>).detail;
      if (next) {
        setThemePref((cur) => (next !== cur ? next : cur));
      }
    }

    function onShortcut(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === "\\") {
        e.preventDefault();
        setSidebarCollapsed((prev) => {
          const next = !prev;
          try {
            window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
          } catch {
            // ignore
          }
          return next;
        });
      }
    }

    window.addEventListener("ciel-theme-change", onThemeChange);
    window.addEventListener("keydown", onShortcut);
    return () => {
      window.removeEventListener("ciel-theme-change", onThemeChange);
      window.removeEventListener("keydown", onShortcut);
    };
  }, [initialTheme]);

  function toggleSidebar() {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // ignore
      }
      window.dispatchEvent(new CustomEvent("ciel-sidebar-change", { detail: next }));
      return next;
    });
  }

  function handleCycleTheme() {
    const idx = THEME_CYCLE.indexOf(themePref as "auto" | TimeThemeKey);
    const next = THEME_CYCLE[(idx + 1) % THEME_CYCLE.length];
    setThemePref(next);
    void applyAndPersistTheme(next, { syncServer: true, notifyToast: true });
  }

  return (
    <div
      className={`min-h-screen bg-[var(--canvas)] text-[var(--text-primary)] pb-20 md:pb-4 transition-[padding] duration-200 motion-reduce:transition-none ${
        sidebarCollapsed ? "md:pl-1.5" : "md:pl-[4.15rem]"
      }`}
    >
      {pendingHref ? (
        <div
          aria-hidden="true"
          className="fixed top-0 left-0 right-0 h-0.5 z-[95] bg-[var(--amber-tint)] overflow-hidden pointer-events-none"
        >
          <div className="h-full w-2/5 bg-[var(--amber)] animate-pulse rounded-r-full" />
        </div>
      ) : null}

      <CielToastHost />
      <PomodoroWidget sidebarCollapsed={sidebarCollapsed} />

      {/* Desktop Collapsible Floating Rail */}
      <aside
        aria-label="Navigasi Utama"
        aria-hidden={sidebarCollapsed}
        className={`hidden md:flex fixed left-2.5 top-2.5 bottom-2.5 w-[3.25rem] flex-col items-center justify-between py-3 rounded-[1.5rem] bg-[var(--rail-bg)] border border-white/5 z-30 transition-all duration-200 motion-reduce:transition-none ${
          sidebarCollapsed
            ? "-translate-x-20 opacity-0 pointer-events-none"
            : "translate-x-0 opacity-100"
        }`}
      >
        <div className="flex-1 flex flex-col items-center justify-start pt-0.5">
          <Link
            href="/"
            className="w-8 h-8 rounded-xl bg-[var(--surface)] border border-[var(--amber-border)] flex items-center justify-center hover:border-[var(--amber)] transition-colors"
            title="Ciel Life OS"
            aria-label="Ciel Life OS Home"
          >
            <svg
              viewBox="0 0 64 64"
              fill="none"
              className="w-6 h-6"
              aria-hidden="true"
            >
              <path
                d="M42.5 21.8C39.6 18.8 35.5 17 31 17C22.2 17 15 24.2 15 33C15 41.8 22.2 49 31 49C36 49 40.5 46.7 43.4 43"
                stroke="#EBD282"
                strokeWidth="7"
                strokeLinecap="round"
              />
              <path
                d="M46 15L47.7 19.3L52 21L47.7 22.7L46 27L44.3 22.7L40 21L44.3 19.3L46 15Z"
                fill="#EBD282"
              />
              <circle cx="32" cy="33" r="4.2" fill="#84BA96" />
            </svg>
          </Link>
        </div>

        <nav className="my-2 flex flex-col items-center gap-2">
          {NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item.href);
            const loadingThis = pendingHref === item.href && !active;
            const Icon = item.icon;
            return (
              <React.Fragment key={item.href}>
                {item.href === "/board" ? (
                  <span
                    aria-hidden="true"
                    className="w-5 h-px bg-white/10 my-0.5"
                  />
                ) : null}
                <Link
                  href={item.href}
                  onClick={() => {
                    if (!active) setPendingHref(item.href);
                  }}
                  title={item.label}
                  aria-label={item.label}
                  aria-current={active ? "page" : undefined}
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                    active
                      ? "bg-[var(--amber)] text-[var(--amber-ink)]"
                      : loadingThis
                      ? "bg-[var(--amber-tint)] text-[var(--amber)] border border-[var(--amber-border)]"
                      : "text-[#9A94A6] hover:text-white hover:bg-white/10"
                  }`}
                >
                  {loadingThis ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Icon className="w-4 h-4" strokeWidth={active ? 2.4 : 2} />
                  )}
                </Link>
              </React.Fragment>
            );
          })}
        </nav>

        <div className="flex-1 flex flex-col items-center justify-end gap-2 pb-0.5">
          <button
            type="button"
            data-pomodoro-trigger="true"
            onClick={pomodoro.toggleOpen}
            title={
              pomodoro.state.status === "idle"
                ? "Pomodoro Fokus"
                : `Pomodoro ${pomodoro.formattedTime}`
            }
            aria-label={
              pomodoro.state.status === "idle"
                ? "Buka Pomodoro Fokus"
                : `Pomodoro ${pomodoro.formattedTime}`
            }
            aria-expanded={pomodoro.isOpen}
            className={`relative w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
              pomodoro.isOpen || pomodoro.state.status !== "idle"
                ? pomodoro.state.mode === "focus"
                  ? "bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)]"
                  : "bg-[var(--sage-tint)] border border-[var(--sage-border)] text-[var(--sage)]"
                : "text-[#9A94A6] hover:text-white hover:bg-white/10"
            }`}
          >
            <Timer className="w-4 h-4" aria-hidden="true" />
            {pomodoro.state.status !== "idle" ? (
              <span
                aria-hidden="true"
                className={`absolute top-1 right-1 w-1.5 h-1.5 rounded-full ${
                  pomodoro.state.status === "running"
                    ? "animate-pulse motion-reduce:animate-none"
                    : "opacity-60"
                } ${
                  pomodoro.state.mode === "focus"
                    ? "bg-[var(--amber)]"
                    : "bg-[var(--sage)]"
                }`}
              />
            ) : null}
          </button>
          <button
            type="button"
            onClick={toggleSidebar}
            title="Tutup Sidebar (Ctrl+\)"
            aria-label="Tutup Sidebar"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#9A94A6] hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleCycleTheme}
            suppressHydrationWarning
            title={`Tema: ${activeMeta.label} (${themePref})`}
            aria-label="Ganti tema tampilan"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#9A94A6] hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <Compass className="w-4 h-4" />
          </button>
          <Link
            href="/settings"
            onClick={() => {
              if (!pathname.startsWith("/settings")) setPendingHref("/settings");
            }}
            title="Settings & Profil Ciel"
            aria-label="Settings & Profil"
            className={`w-8 h-8 rounded-full overflow-hidden border-2 transition-colors ${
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

      {/* Reopen Sidebar Floating Trigger (Desktop Collapsed) */}
      {sidebarCollapsed ? (
        <button
          type="button"
          onClick={toggleSidebar}
          title="Buka Sidebar (Ctrl+\)"
          aria-label="Buka Sidebar"
          className="hidden md:inline-flex fixed top-1/2 -translate-y-1/2 left-2 z-40 items-center gap-1.5 p-2 rounded-full bg-[var(--rail-bg)] border border-white/15 text-white shadow-xl hover:border-[var(--amber)] cursor-pointer transition-colors"
        >
          <PanelLeftOpen className="w-4 h-4 text-[var(--amber)]" />
        </button>
      ) : null}

      {/* Full-Width Viewport Container */}
      <div className="w-full px-3 md:px-5 pt-2.5 md:pt-3">
        {isDemo ? (
          <div className="mb-2.5 px-3 py-1.5 rounded-xl bg-[var(--amber-tint)] border border-[var(--amber-border)] flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] font-semibold">
                PUBLIC DEMO
              </span>
              <span className="text-[var(--text-secondary)]">
                Mode portfolio read-only. Simulasi bisa dicoba langsung tanpa login.
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleCycleTheme}
                suppressHydrationWarning
                className="px-2.5 py-0.5 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-[var(--text-primary)] font-medium cursor-pointer"
              >
                {activeMeta.label} ({themePref})
              </button>
              <Link
                href="/login"
                className="px-2.5 py-0.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] font-semibold"
              >
                Login Telegram
              </Link>
            </div>
          </div>
        ) : null}
        {children}
      </div>

      {/* Mobile Bottom Dock (Home, Chat, Health, Learn, Finance) */}
      <nav
        aria-label="Navigasi Mobile"
        className="md:hidden fixed bottom-2.5 left-3 right-3 h-14 px-2 rounded-full bg-[var(--rail-bg)] border border-white/10 shadow-xl flex items-center justify-around z-40"
      >
        {DOCK_ITEMS.map((item) => {
          const active = isActive(pathname, item.href);
          const loadingThis = pendingHref === item.href && !active;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => {
                if (!active) setPendingHref(item.href);
              }}
              aria-current={active ? "page" : undefined}
              className={`px-3 py-1.5 rounded-full flex items-center gap-1.5 text-xs font-medium transition-colors ${
                active
                  ? "bg-[var(--amber)] text-[var(--amber-ink)] font-semibold"
                  : loadingThis
                  ? "bg-[var(--amber-tint)] text-[var(--amber)] font-semibold"
                  : "text-[#A09AAE]"
              }`}
            >
              {loadingThis ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Icon className="w-4 h-4" />
              )}
              <span className={active || loadingThis ? "inline" : "hidden sm:inline"}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
