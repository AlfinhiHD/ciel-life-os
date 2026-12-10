import type { DashboardSnapshot } from "./types.ts";
import { getWibParts } from "./time-theme.ts";

export interface DiabloWallet {
  id: string;
  name: string;
  balance: number;
  role: "daily" | "saving" | "credit" | "emergency";
  locked?: boolean;
}

export interface DiabloFixedCost {
  id: string;
  name: string;
  amount: number;
  dueDay: number | null;
  cycleMonths: number;
  isSinkingFund?: boolean;
}

export interface DiabloDebt {
  id: string;
  type: "utang" | "piutang";
  person: string;
  amount: number | null;
  note: string;
  status: "open" | "paid";
}

export interface DiabloSavingsPot {
  id: string;
  name: string;
  monthly: number;
  target: number;
  saved: number;
  deadline?: string;
}

export interface DiabloInstallment {
  id: string;
  person: string;
  label: string;
  totalAmount: number;
  monthlyAmount: number;
  paidAmount: number;
  paidCount: number;
  totalMonths: number;
  dueDay: number;
  status: string;
}

export interface DiabloWishlist {
  id: string;
  name: string;
  price: number;
  saved: number;
  priority: string;
  status: string;
}

export interface DiabloTransaction {
  id: string;
  type: "expense" | "income";
  amount: number;
  item: string;
  category: string;
  intent: "NEED" | "WANT" | "GIFT" | "ASSET" | "INCOME";
  walletId: string;
  walletName: string;
  paymentMethod: string;
  notes: string;
  source: string;
  timeKnown?: boolean;
  createdAt: string;
}

export interface ShoppingSlot {
  key: "diniHari" | "pagi" | "siang" | "sore" | "malam";
  label: string;
  hours: string;
  spent: number;
  count: number;
  percent: number;
}

export interface FinanceOverview {
  isDemo: boolean;
  paydayDate: number;
  cycleLabel: string;
  monthlyIncome: number;
  dailyQuota: number;
  spentToday: number;
  safeToSpendDaily: number;
  usedPct: number;
  remainingCycle: number;
  liquidNet: number;
  netAssets: number;
  wallets: DiabloWallet[];
  fixedCosts: DiabloFixedCost[];
  debts: DiabloDebt[];
  savingsPots: DiabloSavingsPot[];
  installments: DiabloInstallment[];
  wishlists: DiabloWishlist[];
  transactions: DiabloTransaction[];
  intents: {
    need: number;
    want: number;
    gift: number;
    asset: number;
    totalExpense: number;
    totalIncome: number;
  };
  shoppingSlots: ShoppingSlot[];
  variableRoutines: Array<{ key: string; label: string; spent: number; count: number }>;
  agentReply: string;
}

export const VARIABLE_BUCKETS: Array<{ key: string; label: string; re: RegExp }> = [
  { key: "kuota", label: "Kuota & Pulsa", re: /\b(?:kuota|pulsa|paket\s*data|happy\s*\d+gb)\b/i },
  { key: "listrik", label: "Listrik / PLN", re: /\b(?:listrik|token|pln)\b/i },
  { key: "bensin", label: "Bensin", re: /\b(?:bensin|pertamax|pertalite|shell|pertamina)\b/i },
  { key: "laundry", label: "Laundry", re: /\b(?:laundry|londri)\b/i },
  {
    key: "rokok",
    label: "Rokok",
    re: /\b(?:rokok|roko|udud|udut|sebat|vape|liquid|pods?|sampoerna|marlboro|gudang\s*garam|surya|esse|camel|dunhill|djarum|kretek|djisamsoe)\b/i,
  },
];

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

/** Build strict 5-slot chronological spending pattern matching diablo/lib/period-report.js. */
export function computeShoppingSlots(txList: DiabloTransaction[]): ShoppingSlot[] {
  const slots: ShoppingSlot[] = [
    { key: "diniHari", label: "Dini Hari", hours: "00:00 - 05:00", spent: 0, count: 0, percent: 0 },
    { key: "pagi", label: "Pagi", hours: "05:00 - 11:00", spent: 0, count: 0, percent: 0 },
    { key: "siang", label: "Siang", hours: "11:00 - 15:00", spent: 0, count: 0, percent: 0 },
    { key: "sore", label: "Sore", hours: "15:00 - 18:00", spent: 0, count: 0, percent: 0 },
    { key: "malam", label: "Malam", hours: "18:00 - 24:00", spent: 0, count: 0, percent: 0 },
  ];

  let totalTimed = 0;
  for (const t of txList) {
    if (t.type !== "expense" || t.timeKnown === false) continue;
    const amt = Number(t.amount) || 0;
    totalTimed += amt;
    const d = new Date(t.createdAt);
    const { hour } = getWibParts(Number.isNaN(d.getTime()) ? new Date() : d);
    const idx = hour < 5 ? 0 : hour < 11 ? 1 : hour < 15 ? 2 : hour < 18 ? 3 : 4;
    slots[idx].spent += amt;
    slots[idx].count += 1;
  }

  for (const s of slots) {
    s.percent = totalTimed > 0 ? Math.round((s.spent / totalTimed) * 100) : 0;
  }
  return slots;
}

/** Build full live-parity Diablo Finance overview from raw public.* profile + transactions. */
export function buildFinanceOverview(params: {
  isDemo: boolean;
  profile?: Record<string, unknown> | null;
  transactions?: DiabloTransaction[];
  now?: Date;
}): FinanceOverview {
  const now = params.now || new Date();
  const prof = params.profile || {};
  const txs = params.transactions || [];
  const { isoDate } = getWibParts(now);

  const paydayDate = Math.min(28, Math.max(1, Number(prof.paydayDate) || 25));
  const monthlyIncome = Number(prof.monthlyIncome) || 6800000;
  const wallets = (Array.isArray(prof.wallets) ? prof.wallets : []) as DiabloWallet[];
  const fixedCosts = (Array.isArray(prof.fixedCosts) ? prof.fixedCosts : []) as DiabloFixedCost[];
  const debts = (Array.isArray(prof.debts) ? prof.debts : []) as DiabloDebt[];
  const savingsPots = (Array.isArray(prof.savingsPots) ? prof.savingsPots : []) as DiabloSavingsPot[];
  const installments = (Array.isArray(prof.installments) ? prof.installments : []) as DiabloInstallment[];
  const wishlists = (Array.isArray(prof.wishlists) ? prof.wishlists : []) as DiabloWishlist[];

  const fixedTotal = fixedCosts.reduce((a, c) => a + (Number(c.amount) || 0), 0);
  const potsMonthly = savingsPots.reduce((a, p) => a + (Number(p.monthly) || 0), 0);
  const spendableMonthly = Math.max(1200000, monthlyIncome - fixedTotal - potsMonthly);
  const dailyQuota = Math.round(spendableMonthly / 30);

  const expenses = txs.filter((t) => t.type !== "income");
  const incomes = txs.filter((t) => t.type === "income");

  const spentToday = expenses
    .filter((t) => getWibParts(new Date(t.createdAt)).isoDate === isoDate)
    .reduce((a, t) => a + (Number(t.amount) || 0), 0);

  const safeToSpendDaily = Math.max(0, dailyQuota - spentToday);
  const usedPct = dailyQuota > 0 ? Math.min(100, Math.round((spentToday / dailyQuota) * 100)) : 0;

  const totalExpense = expenses.reduce((a, t) => a + (Number(t.amount) || 0), 0);
  const totalIncome = incomes.reduce((a, t) => a + (Number(t.amount) || 0), 0);

  const intentSums = { need: 0, want: 0, gift: 0, asset: 0 };
  for (const t of expenses) {
    const amt = Number(t.amount) || 0;
    if (t.intent === "NEED") intentSums.need += amt;
    else if (t.intent === "GIFT") intentSums.gift += amt;
    else if (t.intent === "ASSET") intentSums.asset += amt;
    else intentSums.want += amt;
  }

  const liquidNet = wallets.reduce((a, w) => a + (Number(w.balance) || 0), 0);
  const netDebts = debts
    .filter((d) => d.status !== "paid")
    .reduce((a, d) => a + (d.type === "piutang" ? Number(d.amount) || 0 : -(Number(d.amount) || 0)), 0);
  const netAssets = liquidNet + netDebts;

  const routineMap = VARIABLE_BUCKETS.map((b) => {
    const hits = expenses.filter((t) => b.re.test(`${t.item} ${t.category} ${t.notes}`));
    return {
      key: b.key,
      label: b.label,
      spent: hits.reduce((a, t) => a + (Number(t.amount) || 0), 0),
      count: hits.length,
    };
  }).filter((r) => r.count > 0 || r.key !== "laundry");

  const nowParts = getWibParts(now);
  const mIdx = Number(nowParts.isoDate.slice(5, 7)) - 1;
  const cycleLabel = `Siklus tgl ${paydayDate} · ${SHORT_MONTHS[mIdx] || ""}`;

  return {
    isDemo: params.isDemo,
    paydayDate,
    cycleLabel,
    monthlyIncome,
    dailyQuota,
    spentToday,
    safeToSpendDaily,
    usedPct,
    remainingCycle: Math.max(0, spendableMonthly - totalExpense),
    liquidNet,
    netAssets,
    wallets,
    fixedCosts,
    debts,
    savingsPots,
    installments,
    wishlists,
    transactions: txs,
    intents: {
      ...intentSums,
      totalExpense,
      totalIncome,
    },
    shoppingSlots: computeShoppingSlots(expenses),
    variableRoutines: routineMap,
    agentReply:
      safeToSpendDaily > 0
        ? `Keuangan aman. Sisa jatah hari ini Rp ${safeToSpendDaily.toLocaleString("id-ID")} — hindari checkout impulsif malam.`
        : "Jatah harian sudah habis. Tahan transaksi WANT sampai besok ya!",
  };
}

export const DEMO_FINANCE_OVERVIEW: FinanceOverview = buildFinanceOverview({
  isDemo: true,
  profile: {
    paydayDate: 25,
    monthlyIncome: 6800000,
    wallets: [
      { id: "bni", name: "BNI (Rekening Gaji)", balance: 1850000, role: "daily" },
      { id: "saqu", name: "Saqu Utama", balance: 2960000, role: "saving" },
      { id: "cash", name: "ShopeePay & Cash", balance: 1250000, role: "daily" },
      { id: "later", name: "SPayLater / PayLater", balance: -240000, role: "credit" },
    ],
    fixedCosts: [
      { id: "fc1", name: "Kos Bulanan", amount: 600000, dueDay: 25, cycleMonths: 1 },
      { id: "fc2", name: "Internet & Cloud", amount: 85500, dueDay: 18, cycleMonths: 1 },
      { id: "fc3", name: "Spotify Duo", amount: 30000, dueDay: 28, cycleMonths: 1 },
      { id: "fc4", name: "Servis & Pajak Motor", amount: 400000, dueDay: 10, cycleMonths: 12, isSinkingFund: true },
    ],
    savingsPots: [
      { id: "pot1", name: "Dana Darurat 6 Bln", monthly: 500000, target: 2000000, saved: 1250000, deadline: "2027-03" },
      { id: "pot2", name: "Sinking Fund Laptop", monthly: 1500000, target: 20000000, saved: 9000000, deadline: "2027-08" },
      { id: "pot3", name: "Upgrade Setup", monthly: 500000, target: 13000000, saved: 4600000, deadline: "2027-12" },
    ],
    debts: [
      { id: "d1", type: "piutang", person: "Budi", amount: 450000, note: "Talangan makan", status: "open" },
      { id: "d2", type: "utang", person: "Raka", amount: 600000, note: "Patungan setup", status: "open" },
    ],
    installments: [
      { id: "inst1", person: "Smartphone 0%", label: "Cicilan 4/12 bln", totalAmount: 9600000, monthlyAmount: 800000, paidAmount: 3200000, paidCount: 4, totalMonths: 12, dueDay: 27, status: "open" },
    ],
    wishlists: [
      { id: "w1", name: "Mechanical Keyboard 75%", price: 850000, saved: 550000, priority: "high", status: "planned" },
      { id: "w2", name: "Monitor IPS 27\" 144Hz", price: 2400000, saved: 600000, priority: "medium", status: "planned" },
    ],
  },
  transactions: [
    {
      id: "tx1",
      type: "expense",
      amount: 25000,
      item: "Ayam Bakar Dada + Kangkung",
      category: "Makan Pokok",
      intent: "NEED",
      walletId: "bni",
      walletName: "BNI",
      paymentMethod: "QRIS",
      notes: "TKPI 565 kcal",
      source: "telegram",
      createdAt: new Date().toISOString(),
    },
    {
      id: "tx2",
      type: "expense",
      amount: 8500,
      item: "Es Kopi Susu Less Sugar",
      category: "Jajan & Kopi",
      intent: "WANT",
      walletId: "cash",
      walletName: "ShopeePay",
      paymentMethod: "QRIS",
      notes: "",
      source: "web",
      createdAt: new Date().toISOString(),
    },
    {
      id: "tx3",
      type: "income",
      amount: 150000,
      item: "Refund Talangan Makan",
      category: "Pemasukan",
      intent: "INCOME",
      walletId: "bni",
      walletName: "BNI",
      paymentMethod: "Transfer",
      notes: "",
      source: "telegram",
      createdAt: "2026-12-09T14:20:00+07:00",
    },
    {
      id: "tx4",
      type: "expense",
      amount: 100000,
      item: "Top-Up Token Listrik PLN",
      category: "Tagihan",
      intent: "NEED",
      walletId: "bni",
      walletName: "BNI",
      paymentMethod: "VA",
      notes: "Rutin bulanan",
      source: "web",
      createdAt: "2026-12-08T20:15:00+07:00",
    },
    {
      id: "tx5",
      type: "expense",
      amount: 60000,
      item: "Paket Kuota Data 25GB",
      category: "Tagihan",
      intent: "NEED",
      walletId: "cash",
      walletName: "ShopeePay",
      paymentMethod: "E-Wallet",
      notes: "",
      source: "web",
      createdAt: "2026-12-07T21:10:00+07:00",
    },
  ],
});

/** Build a clean CSV export string for Finance Laporan ("Download Sheet .csv"). */
export function buildFinanceCsv(txs: DiabloTransaction[]): string {
  const header = "id,tanggal_wib,tipe,nominal,item,kategori,intent,dompet,metode";
  const rows = txs.map((t) => {
    const clean = (v: string) => `"${String(v || "").replace(/"/g, '""')}"`;
    const dateStr = getWibParts(new Date(t.createdAt)).isoDate;
    return [t.id, dateStr, t.type, t.amount, clean(t.item), clean(t.category), t.intent, clean(t.walletName), clean(t.paymentMethod)].join(",");
  });
  return [header, ...rows].join("\n");
}

/** Merge live FinanceOverview highlights into HomeDashboardSnapshot card. */
export function toHomeFinanceSlice(ov: FinanceOverview): DashboardSnapshot["finance"] {
  return {
    safeToSpendDaily: ov.safeToSpendDaily,
    spentToday: ov.spentToday,
    dailyQuota: ov.dailyQuota,
    usedPct: ov.usedPct,
    remainingCycle: ov.remainingCycle,
    paydayLabel: ov.cycleLabel,
    debtsSummary: ov.debts
      .filter((d) => d.status !== "paid" && (d.amount || 0) > 0)
      .slice(0, 3)
      .map((d) => ({
        label: d.type === "piutang" ? `+${d.person}` : `-${d.person}`,
        amount: d.type === "piutang" ? Number(d.amount) || 0 : -(Number(d.amount) || 0),
      })),
  };
}
