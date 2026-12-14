"use client";

import React, { useEffect } from "react";
import {
  Activity,
  Banknote,
  Cigarette,
  CreditCard,
  Fuel,
  Landmark,
  Lock,
  Shirt,
  Wifi,
  X,
  Zap,
} from "lucide-react";
import { formatRupiah, type DiabloTransaction, type DiabloWallet } from "@/lib/finance";

export function formatRp(n: number | null | undefined): string {
  return formatRupiah(n || 0);
}

export function getIntentBadgeClass(
  intent: DiabloTransaction["intent"] | string,
  isIncome = false
): string {
  if (isIncome || intent === "INCOME") {
    return "bg-[var(--sage-tint)] text-[var(--sage)] border-[var(--sage-border)]";
  }
  switch (String(intent || "WANT").toUpperCase()) {
    case "NEED":
      return "bg-[var(--sage-tint)] text-[var(--sage)] border-[var(--sage-border)]";
    case "GIFT":
      return "bg-[var(--coral-tint)] text-[var(--coral)] border-[var(--coral-border)]";
    case "ASSET":
      return "bg-[var(--elevated)] text-[var(--text-primary)] border-[var(--border-default)]";
    default:
      return "bg-[var(--amber-tint)] text-[var(--amber)] border-[var(--amber-border)]";
  }
}

export function WalletRoleIcon({ wallet }: { wallet: DiabloWallet }) {
  const isLocked = Boolean(wallet.locked || wallet.role === "emergency");
  const isCredit = wallet.role === "credit";
  const hasDebt = isCredit && wallet.balance < 0;

  if (isLocked) {
    return <Lock className="w-3.5 h-3.5 text-[var(--amber)]" aria-hidden="true" />;
  }
  if (isCredit) {
    return (
      <CreditCard
        className={`w-3.5 h-3.5 ${hasDebt ? "text-[var(--coral)]" : "text-[var(--sage)]"}`}
        aria-hidden="true"
      />
    );
  }
  if (wallet.id === "cash") {
    return <Banknote className="w-3.5 h-3.5 text-[var(--sage)]" aria-hidden="true" />;
  }
  return <Landmark className="w-3.5 h-3.5 text-[var(--amber)]" aria-hidden="true" />;
}

export function getWalletRoleLabel(wallet: DiabloWallet): string {
  const isLocked = Boolean(wallet.locked || wallet.role === "emergency");
  const isCredit = wallet.role === "credit";
  const hasDebt = isCredit && wallet.balance < 0;
  if (isLocked) return "Darurat";
  if (isCredit) return hasDebt ? "Tagihan" : "PayLater";
  if (wallet.role === "daily") return "Harian";
  return "Simpanan";
}

export function RoutineIcon({
  bucketKey,
  className = "w-3.5 h-3.5",
}: {
  bucketKey: string;
  className?: string;
}) {
  switch (bucketKey) {
    case "kuota":
      return <Wifi className={className} aria-hidden="true" />;
    case "listrik":
      return <Zap className={className} aria-hidden="true" />;
    case "bensin":
      return <Fuel className={className} aria-hidden="true" />;
    case "laundry":
      return <Shirt className={className} aria-hidden="true" />;
    case "rokok":
      return <Cigarette className={className} aria-hidden="true" />;
    default:
      return <Activity className={className} aria-hidden="true" />;
  }
}

export function AgentBadge({ name }: { name: string }) {
  const initial = (name || "D").trim().slice(0, 1).toUpperCase();
  return (
    <span className="w-7 h-7 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[var(--amber)] font-bold text-xs flex items-center justify-center shrink-0">
      {initial}
    </span>
  );
}

interface FinanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}

export function FinanceModal({
  isOpen,
  onClose,
  title,
  subtitle,
  maxWidth = "max-w-md",
  children,
}: FinanceModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full ${maxWidth} rounded-t-2xl sm:rounded-2xl bg-[var(--surface)] border border-[var(--border-default)] shadow-[var(--shadow-card)] p-4 sm:p-5 space-y-3.5 max-h-[88vh] overflow-y-auto`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[var(--text-primary)]">{title}</h2>
            {subtitle && (
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="w-7 h-7 rounded-lg bg-[var(--inset)] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
