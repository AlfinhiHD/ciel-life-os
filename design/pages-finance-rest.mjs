import { ASSETS, TOKENS } from "./fig-core.mjs";

/* ============================================================================
 * PAGE 7: FINANCE — BERANDA & RIWAYAT (100% LIVE DIABLO PARITY)
 * ========================================================================== */
function buildFinanceBerandaDiablo(b, t, { name, x, y }) {
  const root = b.createRootFrame({ name, x, y, width: 1440, height: 960, fill: t.canvas });
  b.floatingRail(root, t, "finance");
  b.financeSubNav(root, t, "Beranda");

  // ZONE 1: HERO VAULT (Elegostra-Smooth Live Diablo Parity · x: 112, y: 102, w: 1304, h: 258)
  const vault = b.softCard(root, t, { name: "DiabloHeroVault", x: 112, y: 102, width: 1304, height: 258, stroke: t.borderSubtle, radius: 24 });
  b.text(vault, { x: 26, y: 20, width: 170, text: "Boleh Dipakai Hari Ini", size: 13, weight: 600, color: t.textSecondary });
  b.statusPill(vault, t, { x: 196, y: 17, width: 76, height: 24, label: "Aman", dotColor: t.sage, size: 10.5 });
  b.pill(vault, { x: 280, y: 17, width: 176, height: 24, label: "Potong PayLater Rp 240rb", bg: t.elevated, border: t.borderSubtle, color: t.textSecondary, size: 10 });
  b.text(vault, { x: 880, y: 20, width: 398, text: "Alfin · 16 hari ke gajian (tgl 25)", size: 12, weight: 500, color: t.textMuted, align: "right" });

  b.text(vault, { x: 26, y: 54, width: 360, text: "Rp 68.500", size: 40, weight: 700, color: t.textPrimary, mono: true });
  b.text(vault, { x: 26, y: 104, width: 460, text: "Terpakai 33% dari jatah harian · +Rp 150.000 masuk hari ini", size: 12, weight: 500, color: t.textMuted });
  b.paceRing(vault, t, { x: 1188, y: 50, size: 88, ratio: 0.33, color: t.amber, valText: "33%", subText: "terpakai" });

  // 3 Sub-Metrics + Inline Ciel Note Strip
  b.rect(vault, { name: "Sep", x: 26, y: 136, width: 1138, height: 1, fill: t.borderSubtle });
  [
    { l: "Jatah normal", v: "Rp 102.000/hari" },
    { l: "Keluar hari ini", v: "Rp 33.500" },
    { l: "Sisa siklus", v: "Rp 1.640.000 (+Rp 420rb)" },
  ].forEach((m, i) => {
    const mx = 26 + i * 326;
    b.text(vault, { x: mx, y: 146, width: 280, text: m.l, size: 11, weight: 500, color: t.textMuted });
    b.text(vault, { x: mx, y: 164, width: 310, text: m.v, size: 13.5, weight: 700, color: t.textPrimary, mono: true });
  });

  const agStrip = b.frame(vault, { name: "VaultAgentNote", x: 24, y: 194, width: 1256, height: 48, fill: t.inset, stroke: t.borderSubtle, radius: 14 });
  b.avatar(agStrip, t, 12, 8, 32, t.amber);
  b.text(agStrip, { x: 54, y: 15, width: 960, text: "Ciel · Keuangan masih aman. Sisa jatah hari ini Rp 68.500 — jaga jangan checkout impulsif malam.", size: 12, weight: 500, color: t.textSecondary });
  b.button(agStrip, { x: 1094, y: 7, width: 150, height: 34, label: "+ Catat Transaksi", bg: t.amber, color: t.amberInk, size: 11.5 });

  // ZONE 2: CLEAN WALLET RAIL (NO RAINBOW TOP BORDERS · x: 112, y: 376, w: 1304)
  b.text(root, { x: 114, y: 376, width: 420, text: "Sumber Dana · Likuid Bersih Rp 6.060.000", size: 15, weight: 700, color: t.textPrimary });
  b.text(root, { x: 1296, y: 378, width: 120, text: "Kelola ->", size: 12, weight: 600, color: t.amber, align: "right" });

  [
    { n: "BNI (Rekening Gaji)", v: "Rp 1.850.000", role: "Harian · 18 tx", tag: "BNI" },
    { n: "Saqu Utama", v: "Rp 2.960.000", role: "Simpanan · 9 tx", tag: "SAQU" },
    { n: "ShopeePay & Cash", v: "Rp 1.250.000", role: "Harian · 11 tx", tag: "CASH" },
    { n: "SPayLater / RDPU", v: "-Rp 240.000", role: "Tagihan PayLater", tag: "LATER" },
  ].forEach((wl, i) => {
    const wc = b.softCard(root, t, { name: `Wallet_${i}`, x: 112 + i * 331, y: 406, width: 311, height: 102, radius: 18 });
    b.pill(wc, { x: 245, y: 14, width: 50, height: 22, label: wl.tag, bg: t.inset, border: t.borderSubtle, color: t.textMuted, size: 9, mono: true });
    b.text(wc, { x: 16, y: 16, width: 220, text: wl.n, size: 12.5, weight: 700, color: t.textPrimary });
    b.text(wc, { x: 16, y: 44, width: 240, text: wl.v, size: 18, weight: 700, color: wl.v.startsWith("-") ? t.coral : t.textPrimary, mono: true });
    b.text(wc, { x: 16, y: 74, width: 220, text: wl.role, size: 11, weight: 500, color: t.textMuted });
  });

  // ZONE 3: ASYMMETRIC SPLIT (ASET BERSIH & UTANG + TAGIHAN TERDEKAT, y: 526, h: 196)
  const netCard = b.softCard(root, t, { name: "NetDebtCard", x: 112, y: 526, width: 526, height: 196, radius: 22 });
  b.text(netCard, { x: 22, y: 18, width: 240, text: "Aset Bersih & Utang", size: 15, weight: 700, color: t.textPrimary });
  b.text(netCard, { x: 324, y: 18, width: 180, text: "Net Utang -Rp 150.000", size: 11.5, weight: 700, color: t.coral, align: "right", mono: true });
  b.text(netCard, { x: 22, y: 48, width: 300, text: "Rp 37.310.000", size: 26, weight: 700, color: t.textPrimary, mono: true });

  // Stacked net bar (Smooth Mimikyu tonal ramp + coral debt)
  b.rect(netCard, { name: "NBarA", x: 22, y: 92, width: 390, height: 7, fill: t.tone1, radius: 3 });
  b.rect(netCard, { name: "NBarP", x: 414, y: 92, width: 44, height: 7, fill: t.tone3, radius: 3 });
  b.rect(netCard, { name: "NBarU", x: 460, y: 92, width: 44, height: 7, fill: t.coral, radius: 3 });
  b.text(netCard, { x: 22, y: 108, width: 480, text: "Utang: Rp 600rb · Piutang: Rp 450rb", size: 11.5, weight: 500, color: t.textSecondary });
  b.text(netCard, { x: 22, y: 130, width: 480, text: "+Budi: Rp 450rb · -Raka: Rp 600rb", size: 11, weight: 600, color: t.textMuted, mono: true });
  b.text(netCard, { x: 22, y: 162, width: 240, text: "Net harian: Rp 65.000", size: 11, weight: 600, color: t.textSecondary, mono: true });
  b.text(netCard, { x: 344, y: 162, width: 160, text: "Kelola Utang ->", size: 11.5, weight: 700, color: t.amber, align: "right" });

  const billCard = b.softCard(root, t, { name: "UpcomingBillsCard", x: 658, y: 526, width: 758, height: 196, radius: 22 });
  b.text(billCard, { x: 22, y: 18, width: 240, text: "Tagihan Terdekat", size: 15, weight: 700, color: t.textPrimary });
  b.text(billCard, { x: 500, y: 18, width: 236, text: "Wajib: Rp 715.500/bln · Kelola Tagihan ->", size: 11, weight: 600, color: t.amber, align: "right" });

  [
    { day: "25", n: "Kos Bulanan Desember", amt: "Rp 600.000", st: "Urgent · 16h", c: t.coral, tint: t.coralTint, urgent: true },
    { day: "18", n: "Gemini Pro AI Subscription", amt: "Rp 85.500", st: "Auto · 9h", dot: t.amber },
    { day: "28", n: "Spotify Duo", amt: "Rp 30.000", st: "Lunas", dot: t.sage },
  ].forEach((bl, i) => {
    const ry = 54 + i * 44;
    const dayBox = b.frame(billCard, { name: `Due_${i}`, x: 22, y: ry + 2, width: 32, height: 32, fill: t.inset, stroke: t.borderDefault, radius: 8 });
    b.text(dayBox, { x: 0, y: 8, width: 32, text: bl.day, size: 11.5, weight: 700, color: bl.urgent ? t.coral : t.textPrimary, mono: true, align: "center" });
    b.text(billCard, { x: 66, y: ry + 2, width: 260, text: bl.n, size: 12.5, weight: 600, color: t.textPrimary });
    b.text(billCard, { x: 66, y: ry + 20, width: 180, text: bl.amt, size: 11, weight: 600, color: t.textMuted, mono: true });
    if (bl.urgent) {
      b.pill(billCard, { x: 616, y: ry + 4, width: 120, height: 24, label: bl.st, bg: t.coralTint, color: t.coral, size: 10 });
    } else {
      b.statusPill(billCard, t, { x: 616, y: ry + 4, width: 120, height: 24, label: bl.st, dotColor: bl.dot, size: 10 });
    }
  });

  // ZONE 4: TRANSAKSI TERBARU + ANALYTICS DRAWER PREVIEW (y: 740, h: 196)
  const txCard = b.softCard(root, t, { name: "RecentTxList", x: 112, y: 740, width: 836, height: 196, radius: 22 });
  b.text(txCard, { x: 22, y: 16, width: 220, text: "Transaksi Terbaru", size: 15, weight: 700, color: t.textPrimary });
  b.pill(txCard, { x: 560, y: 14, width: 146, height: 24, label: "25 Nov-24 Des (Aktif)", bg: t.inset, border: t.borderSubtle, color: t.textSecondary, size: 10 });
  b.text(txCard, { x: 716, y: 18, width: 98, text: "Lihat Semua ->", size: 11.5, weight: 700, color: t.amber, align: "right" });

  [
    { intent: "NEED", itm: "Ayam Bakar Dada + Kangkung", meta: "Makan · 12:34 · BNI", amt: "Rp 25.000" },
    { intent: "WANT", itm: "Kopi Susu Oat Less Sugar", meta: "Jajan · 10:15 · ShopeePay", amt: "Rp 22.000" },
    { intent: "MASUK", itm: "Refund Talangan Makan Budi", meta: "Pemasukan · Kemarin · BNI", amt: "+Rp 150.000" },
  ].forEach((tx, i) => {
    const row = b.frame(txCard, { name: `RTx_${i}`, x: 20, y: 50 + i * 46, width: 796, height: 40, fill: t.inset, radius: 12 });
    b.pill(row, { x: 10, y: 8, width: 66, height: 24, label: tx.intent, bg: t.elevated, color: t.textSecondary, size: 9.5 });
    b.text(row, { x: 88, y: 12, width: 290, text: tx.itm, size: 12.5, weight: 600, color: t.textPrimary });
    b.text(row, { x: 390, y: 13, width: 240, text: tx.meta, size: 11, weight: 400, color: t.textMuted });
    b.text(row, { x: 644, y: 12, width: 138, text: tx.amt, size: 13, weight: 700, color: tx.amt.startsWith("+") ? t.sage : t.textPrimary, mono: true, align: "right" });
  });

  const drawerMini = b.softCard(root, t, { name: "PatternDrawerMini", x: 968, y: 740, width: 448, height: 196, radius: 22 });
  b.text(drawerMini, { x: 22, y: 18, width: 280, text: "Pola Belanja & Rutin Variabel", size: 15, weight: 700, color: t.textPrimary });
  b.text(drawerMini, { x: 22, y: 46, width: 404, text: "Paling boros: Malam (18:00-24:00 · 46%)", size: 12, weight: 600, color: t.amber });
  b.text(drawerMini, { x: 22, y: 68, width: 404, text: "Estimasi Rutin Variabel: ~Rp 480.000 / bulan", size: 12, weight: 500, color: t.textMuted });
  b.barChart(drawerMini, t, {
    x: 22,
    y: 94,
    width: 404,
    height: 82,
    maxVal: 100,
    bars: [
      { label: "Dini Hari", val: 14 },
      { label: "Pagi", val: 24 },
      { label: "Siang", val: 48 },
      { label: "Sore", val: 38 },
      { label: "Malam", val: 92, active: true },
    ],
  });
}

function buildFinanceRiwayatDiablo(b, t, { name, x, y }) {
  const root = b.createRootFrame({ name, x, y, width: 1440, height: 960, fill: t.canvas });
  b.floatingRail(root, t, "finance");
  b.financeSubNav(root, t, "Riwayat");

  b.text(root, { x: 112, y: 112, width: 320, text: "Riwayat Transaksi", size: 24, weight: 700, color: t.textPrimary });
  b.text(root, { x: 112, y: 136, width: 720, text: "Siklus 25 Nov - 24 Des · Terpisah per sumber dana & bisa ganti intent/dompet langsung", size: 12, weight: 400, color: t.textMuted });
  b.text(root, { x: 890, y: 112, width: 160, text: "Masuk +Rp 4.500.000", size: 13, weight: 700, color: t.sage, mono: true, align: "right" });
  b.text(root, { x: 1068, y: 112, width: 180, text: "Keluar Rp 2.185.000", size: 13, weight: 700, color: t.textPrimary, mono: true, align: "right" });
  b.button(root, { x: 1268, y: 106, width: 148, height: 36, label: "Buka Laporan ->", bg: t.surface, border: t.borderDefault, color: t.amber, size: 11.5 });

  // Unified Compact Filter Card (exact diablo/app/riwayat/page.jsx structure)
  const filt = b.softCard(root, t, { name: "RiwayatFilterCard", x: 112, y: 168, width: 1304, height: 138, radius: 22 });
  const srch = b.frame(filt, { name: "SrchTx", x: 20, y: 16, width: 660, height: 42, fill: t.inset, stroke: t.borderDefault, radius: 14 });
  b.text(srch, { x: 16, y: 13, width: 540, text: "Cari transaksi (kopi, makan, tagihan)...", size: 12.5, weight: 400, color: t.textMuted });
  b.pill(filt, { x: 696, y: 17, width: 220, height: 40, label: "Kategori: Semua Kategori v", bg: t.inset, border: t.borderDefault, color: t.textPrimary, size: 11 });
  b.pill(filt, { x: 930, y: 17, width: 246, height: 40, label: "Periode: 25 Nov-24 Des (42) v", bg: t.inset, border: t.borderDefault, color: t.textPrimary, size: 11 });
  b.button(filt, { x: 1190, y: 17, width: 94, height: 40, label: "Reset", bg: t.elevated, color: t.textMuted, size: 11 });

  let px = 20;
  ["Semua", "Masuk", "NEED", "WANT", "GIFT", "ASSET"].forEach((it, i) => {
    const w = it.length * 7.5 + 32;
    b.pill(filt, { x: px, y: 78, width: w, height: 32, label: it, bg: i === 0 ? t.amber : t.inset, border: t.borderSubtle, color: i === 0 ? t.amberInk : t.textSecondary, size: 11 });
    px += w + 8;
  });
  b.text(filt, { x: 540, y: 85, width: 90, text: "Dompet:", size: 11.5, weight: 600, color: t.textMuted });
  let wx = 610;
  ["Semua Dompet", "BNI", "Saqu Utama", "ShopeePay", "SPayLater"].forEach((wl, i) => {
    const w = wl.length * 7.2 + 28;
    b.pill(filt, { x: wx, y: 78, width: w, height: 32, label: wl, bg: i === 0 ? t.elevated : t.inset, border: i === 0 ? t.amberBorder : t.borderSubtle, color: i === 0 ? t.amber : t.textSecondary, size: 11 });
    wx += w + 8;
  });

  // Date-Grouped Transaction Ledger (y: 324..936)
  const list = b.softCard(root, t, { name: "GroupedLedger", x: 112, y: 324, width: 1304, height: 612, radius: 24 });
  const groups = [
    {
      dt: "Hari Ini · Rabu, 9 Desember 2026",
      sub: "-Rp 47.000",
      rows: [
        { intent: "NEED", item: "Ayam Bakar Dada + Kangkung", cat: "Makan · 12:34 · +Health TKPI 565 kcal", wallet: "BNI", amt: "-Rp 25.000" },
        { intent: "WANT", item: "Kopi Susu Oat Less Sugar", cat: "Jajan · 10:15", wallet: "ShopeePay", amt: "-Rp 22.000" },
      ],
    },
    {
      dt: "Kemarin · Selasa, 8 Desember 2026",
      sub: "Net +Rp 85.000",
      rows: [
        { intent: "MASUK", item: "Refund Talangan Makan Budi", cat: "Pemasukan · 20:00", wallet: "BNI", amt: "+Rp 150.000" },
        { intent: "NEED", item: "Top-Up Token Listrik Kos", cat: "Tagihan · 18:10", wallet: "BNI", amt: "-Rp 100.000" },
        { intent: "ASSET", item: "Top Up Saham US ETF (Gotrade)", cat: "Investasi · 09:30", wallet: "Gotrade", amt: "-Rp 500.000" },
      ],
    },
  ];

  let gy = 22;
  groups.forEach((gp, gi) => {
    b.text(list, { x: 24, y: gy, width: 520, text: gp.dt, size: 13.5, weight: 700, color: t.amber });
    b.text(list, { x: 960, y: gy, width: 320, text: gp.sub, size: 12.5, weight: 700, color: t.textMuted, mono: true, align: "right" });
    gy += 34;
    gp.rows.forEach((rw, ri) => {
      const row = b.frame(list, { name: `GR_${gi}_${ri}`, x: 24, y: gy, width: 1256, height: 72, fill: t.inset, stroke: t.borderSubtle, radius: 16 });
      b.pill(row, { x: 16, y: 22, width: 76, height: 28, label: rw.intent, bg: t.elevated, border: t.borderSubtle, color: t.textSecondary, size: 10 });
      b.text(row, { x: 108, y: 14, width: 460, text: rw.item, size: 14.5, weight: 700, color: t.textPrimary });
      b.text(row, { x: 108, y: 38, width: 460, text: rw.cat, size: 11.5, weight: 400, color: t.textMuted });
      b.pill(row, { x: 820, y: 21, width: 152, height: 30, label: `Dompet: ${rw.wallet} v`, bg: t.surface, border: t.borderDefault, color: t.textSecondary, size: 10.5 });
      b.text(row, { x: 1004, y: 24, width: 170, text: rw.amt, size: 15, weight: 700, color: rw.amt.startsWith("+") ? t.sage : t.textPrimary, mono: true, align: "right" });
      b.pill(row, { x: 1192, y: 22, width: 48, height: 28, label: "Del", bg: t.elevated, border: t.coralBorder, color: t.coral, size: 10 });
      gy += 84;
    });
    gy += 14;
  });
}

/* ============================================================================
 * PAGE 8: FINANCE — TABUNGAN, LAPORAN & ATUR (LIVE DIABLO PARITY · 3 SCREENS)
 * ========================================================================== */
function buildFinanceTabunganDiablo(b, t, { name, x, y }) {
  const root = b.createRootFrame({ name, x, y, width: 1440, height: 960, fill: t.canvas });
  b.floatingRail(root, t, "finance");
  b.financeSubNav(root, t, "Tabungan");

  // Sub-Section Switcher + Action Pills (y: 102)
  let sx = 112;
  [
    { l: "Dompet & Pos", act: true },
    { l: "Gajian (2/6)", act: false },
    { l: "Tagihan & Utang (3)", act: false },
    { l: "Cicilan (1)", act: false },
    { l: "Wishlist (2)", act: false },
  ].forEach((tb) => {
    const tw = tb.l.length * 7.4 + 32;
    b.pill(root, { x: sx, y: 102, width: tw, height: 36, label: tb.l, bg: tb.act ? t.amber : t.surface, border: tb.act ? t.amber : t.borderSubtle, color: tb.act ? t.amberInk : t.textSecondary, size: 11.5 });
    sx += tw + 10;
  });
  b.button(root, { x: 964, y: 102, width: 154, height: 36, label: "Transfer / PayLater", bg: t.surface, border: t.borderDefault, color: t.textPrimary, size: 11.5 });
  b.button(root, { x: 1130, y: 102, width: 132, height: 36, label: "Audit Saldo", bg: t.surface, border: t.borderDefault, color: t.textPrimary, size: 11.5 });
  b.button(root, { x: 1274, y: 102, width: 142, height: 36, label: "+ Pos Baru", bg: t.amber, color: t.amberInk, size: 11.5 });

  // ROW 1 LEFT: Pos Tabungan / Savings Pots (x: 112, y: 154, w: 842, h: 356)
  const potsCard = b.softCard(root, t, { name: "SavingsPotsCard", x: 112, y: 154, width: 842, height: 356, radius: 24 });
  b.text(potsCard, { x: 24, y: 20, width: 320, text: "Pos Tabungan (Savings Pots)", size: 17, weight: 700, color: t.textPrimary });
  b.text(potsCard, { x: 460, y: 22, width: 358, text: "Total: Rp 14.850.000 / Rp 35.000.000 (42%)", size: 12, weight: 700, color: t.textSecondary, mono: true, align: "right" });

  [
    { n: "Dana Darurat 6 Bln", cur: "Rp 1.250rb", tgt: "Rp 2.000rb", r: 0.62, c: t.tone1, m: "+Rp 500rb/bln" },
    { n: "Sinking Fund Laptop", cur: "Rp 9.000rb", tgt: "Rp 20.000rb", r: 0.45, c: t.tone2, m: "+Rp 1.500rb/bln" },
    { n: "Upgrade Setup & Servis", cur: "Rp 4.600rb", tgt: "Rp 13.000rb", r: 0.35, c: t.tone3, m: "+Rp 500rb/bln" },
  ].forEach((pt, i) => {
    const box = b.frame(potsCard, { name: `Pot_${i}`, x: 24 + i * 268, y: 66, width: 252, height: 266, fill: t.inset, stroke: t.borderSubtle, radius: 20 });
    b.paceRing(box, t, { x: 82, y: 20, size: 88, ratio: pt.r, color: pt.c, valText: `${Math.round(pt.r * 100)}%`, subText: "terkumpul" });
    b.text(box, { x: 16, y: 122, width: 220, text: pt.n, size: 14, weight: 700, color: t.textPrimary, align: "center" });
    b.text(box, { x: 16, y: 146, width: 220, text: `${pt.cur} / ${pt.tgt}`, size: 11.5, weight: 600, color: t.textPrimary, mono: true, align: "center" });
    b.text(box, { x: 16, y: 168, width: 220, text: pt.m, size: 11, weight: 500, color: t.textMuted, align: "center" });
    b.button(box, { x: 24, y: 206, width: 204, height: 38, label: "+ Top Up Pos", bg: t.elevated, border: t.borderDefault, color: t.amber, size: 12 });
  });

  // ROW 1 RIGHT: Checklist Alokasi Gajian (x: 974, y: 154, w: 442, h: 356)
  const payCard = b.softCard(root, t, { name: "PaydayChecklist", x: 974, y: 154, width: 442, height: 356, radius: 24 });
  b.text(payCard, { x: 22, y: 20, width: 260, text: "Checklist Gajian Tgl 25", size: 17, weight: 700, color: t.textPrimary });
  b.statusPill(payCard, t, { x: 320, y: 18, width: 100, height: 26, label: "3 / 4 Beres", dotColor: t.sage, size: 10 });
  [
    { n: "Sisihkan Kos Bulanan -> Saqu", a: "Rp 600.000", ok: true },
    { n: "Transfer Gotrade Investasi", a: "Rp 1.500.000", ok: true },
    { n: "Top Up Dana Darurat RDPU", a: "Rp 500.000", ok: true },
    { n: "Lunasi SPayLater Siklus", a: "Rp 240.000", ok: false },
  ].forEach((ck, i) => {
    const row = b.frame(payCard, { name: `PayChk_${i}`, x: 22, y: 66 + i * 68, width: 398, height: 56, fill: t.inset, stroke: ck.ok ? t.borderSubtle : t.amberBorder, radius: 14 });
    b.text(row, { x: 14, y: 10, width: 240, text: ck.n, size: 12.5, weight: 700, color: t.textPrimary });
    b.text(row, { x: 14, y: 30, width: 160, text: ck.a, size: 11, weight: 600, color: t.textMuted, mono: true });
    if (ck.ok) {
      b.statusPill(row, t, { x: 294, y: 15, width: 90, height: 26, label: "Selesai", dotColor: t.sage, size: 10 });
    } else {
      b.pill(row, { x: 294, y: 15, width: 90, height: 26, label: "Eksekusi", bg: t.amber, color: t.amberInk, size: 10 });
    }
  });

  // ROW 2 (y: 528, h: 408): Utang/Piutang + Cicilan Berjangka + Wishlist Belanja (3 equal columns w: 421, gap: 20)
  const dCol = b.softCard(root, t, { name: "DebtsCol", x: 112, y: 528, width: 421, height: 408, radius: 24 });
  b.text(dCol, { x: 22, y: 20, width: 240, text: "Utang & Piutang", size: 16, weight: 700, color: t.textPrimary });
  b.button(dCol, { x: 308, y: 16, width: 92, height: 30, label: "+ Catat", bg: t.elevated, color: t.amber, size: 11 });
  b.statusPill(dCol, t, { x: 22, y: 58, width: 377, height: 28, label: "Simplifiable Net: +Rp 300.000 (Piutang Budi & Raka)", dotColor: t.sage, size: 10 });
  [
    { p: "Budi (Talangan Makan)", amt: "+Rp 450.000", ty: "PIUTANG", c: t.sage },
    { p: "Raka (Patungan Futsal)", amt: "+Rp 150.000", ty: "PIUTANG", c: t.sage },
    { p: "Kos (Kelebihan Listrik)", amt: "-Rp 300.000", ty: "UTANG", c: t.coral },
  ].forEach((db, i) => {
    const r = b.frame(dCol, { name: `Dbt_${i}`, x: 22, y: 102 + i * 96, width: 377, height: 82, fill: t.inset, stroke: t.borderSubtle, radius: 16 });
    b.pill(r, { x: 14, y: 12, width: 74, height: 20, label: db.ty, bg: t.elevated, color: t.textSecondary, size: 9.5 });
    b.text(r, { x: 96, y: 13, width: 160, text: db.p, size: 12, weight: 700, color: t.textPrimary });
    b.text(r, { x: 262, y: 13, width: 100, text: db.amt, size: 12.5, weight: 700, color: db.c, mono: true, align: "right" });
    b.button(r, { x: 14, y: 44, width: 110, height: 26, label: "Lunasi", bg: t.amber, color: t.amberInk, size: 10.5 });
    b.button(r, { x: 134, y: 44, width: 126, height: 26, label: "Sesuaikan +/-", bg: t.elevated, color: t.textSecondary, size: 10.5 });
  });

  const iCol = b.softCard(root, t, { name: "InstallmentsCol", x: 553, y: 528, width: 421, height: 408, radius: 24 });
  b.text(iCol, { x: 22, y: 20, width: 240, text: "Cicilan Berjangka", size: 16, weight: 700, color: t.textPrimary });
  b.button(iCol, { x: 308, y: 16, width: 92, height: 30, label: "+ Cicilan", bg: t.elevated, color: t.amber, size: 11 });
  const ic1 = b.frame(iCol, { name: "InstCard", x: 22, y: 66, width: 377, height: 186, fill: t.inset, stroke: t.amberBorder, radius: 18 });
  b.text(ic1, { x: 16, y: 14, width: 240, text: "Cicilan Smartphone · 0%", size: 15, weight: 700, color: t.textPrimary });
  b.pill(ic1, { x: 280, y: 14, width: 82, height: 22, label: "Tgl 27", bg: t.amberTint, color: t.amber, size: 10, mono: true });
  b.text(ic1, { x: 16, y: 46, width: 345, text: "Terbayar Rp 3.200.000 / Rp 9.600.000 (4/12 bln)", size: 12, weight: 600, color: t.textSecondary, mono: true });
  b.progressBar(ic1, t, { x: 16, y: 76, width: 345, height: 9, ratio: 0.33, fillColor: t.amber });
  b.text(ic1, { x: 16, y: 98, width: 345, text: "Angsuran bulan ini: Rp 800.000 · Sumber: Saqu Utama", size: 11.5, weight: 500, color: t.textMuted });
  b.button(ic1, { x: 16, y: 134, width: 220, height: 36, label: "Bayar Cicilan Sekarang", bg: t.amber, color: t.amberInk, size: 11.5 });
  b.button(ic1, { x: 246, y: 134, width: 115, height: 36, label: "Edit", bg: t.elevated, color: t.textPrimary, size: 11.5 });
  b.text(iCol, { x: 22, y: 274, width: 377, text: "Reminder otomatis 3 hari sebelum tgl 27 via #finance Telegram & Web Push.", size: 12, weight: 400, color: t.textMuted, lineHeight: "150%" });

  const wCol = b.softCard(root, t, { name: "WishlistCol", x: 994, y: 528, width: 422, height: 408, radius: 24 });
  b.text(wCol, { x: 22, y: 20, width: 240, text: "Wishlist Belanja", size: 16, weight: 700, color: t.textPrimary });
  b.button(wCol, { x: 308, y: 16, width: 92, height: 30, label: "+ Item", bg: t.elevated, color: t.amber, size: 11 });
  [
    { n: "Mechanical Keyboard 75%", pr: "High", amt: "Rp 850.000", r: 0.65, c: t.amber },
    { n: "Monitor IPS 27\" 144Hz", pr: "Medium", amt: "Rp 2.400.000", r: 0.25, c: t.tone2 },
  ].forEach((ws, i) => {
    const r = b.frame(wCol, { name: `Wish_${i}`, x: 22, y: 66 + i * 164, width: 378, height: 146, fill: t.inset, stroke: t.borderSubtle, radius: 18 });
    b.text(r, { x: 16, y: 14, width: 250, text: ws.n, size: 14, weight: 700, color: t.textPrimary });
    b.pill(r, { x: 282, y: 12, width: 80, height: 22, label: ws.pr, bg: t.surface, color: t.textSecondary, size: 10 });
    b.text(r, { x: 16, y: 44, width: 220, text: `${ws.amt} · ${Math.round(ws.r * 100)}%`, size: 12, weight: 700, color: t.textPrimary, mono: true });
    b.progressBar(r, t, { x: 16, y: 72, width: 346, height: 8, ratio: ws.r, fillColor: ws.c });
    b.button(r, { x: 16, y: 96, width: 170, height: 34, label: "Catat Beli", bg: t.amber, color: t.amberInk, size: 11.5 });
    b.button(r, { x: 196, y: 96, width: 166, height: 34, label: "Top Up Dana", bg: t.elevated, color: t.textPrimary, size: 11.5 });
  });
}

function buildFinanceLaporanDiablo(b, t, { name, x, y }) {
  const root = b.createRootFrame({ name, x, y, width: 1440, height: 960, fill: t.canvas });
  b.floatingRail(root, t, "finance");
  b.financeSubNav(root, t, "Laporan");

  b.text(root, { x: 112, y: 104, width: 360, text: "Laporan Periode", size: 24, weight: 700, color: t.textPrimary });
  b.text(root, { x: 112, y: 136, width: 420, text: "Siklus 25 Nov - 24 Des 2026 · 42 transaksi tercatat", size: 12, weight: 400, color: t.textMuted });
  b.pill(root, { x: 964, y: 108, width: 228, height: 38, label: "25 Nov-24 Des (42 tx) · Aktif v", bg: t.surface, border: t.borderDefault, color: t.textPrimary, size: 11 });
  b.button(root, { x: 1206, y: 108, width: 210, height: 38, label: "Download Sheet (.csv)", bg: t.amber, color: t.amberInk, size: 12 });

  // 4-KPI Vault + Smooth Ratio Bar (y: 166, h: 176)
  const kpiVault = b.softCard(root, t, { name: "LapKpiVault", x: 112, y: 166, width: 1304, height: 176, stroke: t.borderSubtle, radius: 24 });
  [
    { l: "Pemasukan", v: "+Rp 4.500.000", s: "6 transaksi masuk", subColor: t.sage },
    { l: "Pengeluaran", v: "Rp 2.185.000", s: "36x keluar · -12% vs Okt", subColor: t.textMuted },
    { l: "Arus Kas Bersih", v: "+Rp 2.315.000", s: "Hari ke-15 dari 30", subColor: t.sage },
    { l: "Rata-rata / Hari", v: "Rp 84.038", s: "Puncak: Sab (Rp 195rb)", subColor: t.amber },
  ].forEach((kp, i) => {
    const kx = 26 + i * 320;
    b.text(kpiVault, { x: kx, y: 20, width: 260, text: kp.l, size: 11.5, weight: 600, color: t.textMuted });
    b.text(kpiVault, { x: kx, y: 44, width: 280, text: kp.v, size: 22, weight: 700, color: t.textPrimary, mono: true });
    b.text(kpiVault, { x: kx, y: 78, width: 280, text: kp.s, size: 11, weight: 600, color: kp.subColor });
  });
  b.text(kpiVault, { x: 26, y: 118, width: 280, text: "Rasio Pemasukan vs Pengeluaran", size: 11.5, weight: 600, color: t.textMuted });
  b.text(kpiVault, { x: 1020, y: 118, width: 256, text: "67% masuk · 33% keluar", size: 11.5, weight: 700, color: t.textPrimary, mono: true, align: "right" });
  b.rect(kpiVault, { name: "CashIn", x: 26, y: 142, width: 840, height: 10, fill: t.tone1, radius: 5 });
  b.rect(kpiVault, { name: "CashOut", x: 870, y: 142, width: 406, height: 10, fill: t.tone3, radius: 5 });

  // Mode Tabs: Ringkasan vs Tabel Sheet (y: 358)
  b.pill(root, { x: 112, y: 358, width: 152, height: 34, label: "Ringkasan Visual", bg: t.amber, color: t.amberInk, size: 11.5 });
  b.pill(root, { x: 274, y: 358, width: 152, height: 34, label: "Tabel Sheet", bg: t.surface, border: t.borderSubtle, color: t.textSecondary, size: 11.5 });

  // Bottom 3 Analytics Panels (Smooth Monochrome Mimikyu Tonal Ramp · y: 410, h: 526)
  const dCard = b.softCard(root, t, { name: "IntentDonutCard", x: 112, y: 410, width: 400, height: 526, radius: 24 });
  b.text(dCard, { x: 22, y: 20, width: 320, text: "Komposisi Pengeluaran (Intent)", size: 16, weight: 700, color: t.textPrimary });
  b.intentDonut(dCard, t, {
    x: 112,
    y: 66,
    size: 176,
    centerVal: "Rp 2.18jt",
    centerSub: "Total Keluar",
    segments: [
      { ratio: 0.54, color: t.tone1 },
      { ratio: 0.22, color: t.tone2 },
      { ratio: 0.18, color: t.tone3 },
      { ratio: 0.06, color: t.tone4 },
    ],
  });
  [
    { l: "NEED (Kebutuhan Pokok)", p: "54%", amt: "Rp 1.180.000", c: t.tone1 },
    { l: "WANT (Keinginan & Jajan)", p: "22%", amt: "Rp 480.000", c: t.tone2 },
    { l: "ASSET (Investasi & Alat)", p: "18%", amt: "Rp 395.000", c: t.tone3 },
    { l: "GIFT (Berbagi & Hadiah)", p: "6%", amt: "Rp 130.000", c: t.tone4 },
  ].forEach((lg, i) => {
    const row = b.frame(dCard, { name: `Leg_${i}`, x: 22, y: 274 + i * 58, width: 356, height: 46, fill: t.inset, radius: 12 });
    b.ellipse(row, { name: "LDot", x: 14, y: 17, width: 12, height: 12, fill: lg.c });
    b.text(row, { x: 36, y: 15, width: 170, text: lg.l, size: 11.5, weight: 600, color: t.textPrimary });
    b.text(row, { x: 204, y: 15, width: 138, text: `${lg.p} · ${lg.amt}`, size: 11, weight: 700, color: t.textSecondary, mono: true, align: "right" });
  });

  const hCard = b.softCard(root, t, { name: "HourlyPatternCard", x: 532, y: 410, width: 444, height: 526, radius: 24 });
  b.text(hCard, { x: 22, y: 20, width: 320, text: "Pola Jam Belanja (5 Slot)", size: 16, weight: 700, color: t.textPrimary });
  b.statusPill(hCard, t, { x: 22, y: 54, width: 228, height: 24, label: "Puncak Boros: Malam 18-24 (46%)", dotColor: t.amber, size: 10 });
  b.barChart(hCard, t, {
    x: 24,
    y: 108,
    width: 396,
    height: 220,
    maxVal: 100,
    bars: [
      { label: "Dini Hari", val: 14 },
      { label: "Pagi", val: 22 },
      { label: "Siang", val: 48 },
      { label: "Sore", val: 38 },
      { label: "Malam", val: 92, active: true },
    ],
  });
  const insight = b.frame(hCard, { name: "LapInsight", x: 22, y: 366, width: 400, height: 136, fill: t.inset, stroke: t.borderSubtle, radius: 18 });
  b.avatar(insight, t, 16, 16, 36, t.amber);
  b.text(insight, { x: 64, y: 22, width: 280, text: "Ciel · Rekomendasi Laporan", size: 13, weight: 700, color: t.amber });
  b.text(insight, { x: 16, y: 64, width: 368, text: "Mayoritas pengeluaran WANT terjadi jam 19:00-22:00 saat capek pulang kerja. Aktifkan reminder batas harian jam 20:00.", size: 12, weight: 500, color: t.textPrimary, lineHeight: "150%" });

  const vCard = b.softCard(root, t, { name: "VarRoutinesCard", x: 996, y: 410, width: 420, height: 526, radius: 24 });
  b.text(vCard, { x: 22, y: 20, width: 300, text: "Rutin Variabel (4 Siklus)", size: 16, weight: 700, color: t.textPrimary });
  b.text(vCard, { x: 22, y: 48, width: 340, text: "Estimasi total: ~Rp 710.000 / bulan", size: 12, weight: 600, color: t.textSecondary, mono: true });
  [
    { k: "Kuota & Pulsa", v: "Rp 120.000/bln", sub: "2x · Rata Rp 60.000/kali", r: 0.25, c: t.tone2, vc: t.textPrimary },
    { k: "Listrik / PLN", v: "Rp 200.000/bln", sub: "2x · Rata Rp 100.000/kali", r: 0.42, c: t.tone1, vc: t.textPrimary },
    { k: "Bensin", v: "Rp 180.000/bln", sub: "8x · Rata Rp 22.500/kali", r: 0.38, c: t.tone3, vc: t.textPrimary },
    { k: "Rokok", v: "Rp 210.000/bln", sub: "6x · Turun -40% vs siklus lalu", r: 0.20, c: t.sage, vc: t.sage },
  ].forEach((vr, i) => {
    const r = b.frame(vCard, { name: `VR_${i}`, x: 22, y: 84 + i * 106, width: 376, height: 92, fill: t.inset, stroke: t.borderSubtle, radius: 16 });
    b.text(r, { x: 14, y: 12, width: 220, text: vr.k, size: 13, weight: 700, color: t.textPrimary });
    b.text(r, { x: 238, y: 12, width: 124, text: vr.v, size: 12.5, weight: 700, color: vr.vc, mono: true, align: "right" });
    b.text(r, { x: 14, y: 36, width: 348, text: vr.sub, size: 11, weight: 500, color: t.textMuted });
    b.progressBar(r, t, { x: 14, y: 66, width: 348, height: 7, ratio: vr.r, fillColor: vr.c });
  });
}

function buildFinanceAturDiablo(b, t, { name, x, y }) {
  const root = b.createRootFrame({ name, x, y, width: 1440, height: 960, fill: t.canvas });
  b.floatingRail(root, t, "finance");
  b.financeSubNav(root, t, "Atur");

  // LIVE VISUAL ALLOCATION VAULT (y: 102, h: 160, mirroring diablo/app/atur/page.jsx)
  const sim = b.softCard(root, t, { name: "AturSimVault", x: 112, y: 102, width: 1304, height: 160, stroke: t.borderSubtle, radius: 24 });
  b.text(sim, { x: 24, y: 18, width: 340, text: "Simulasi Alokasi Bulanan", size: 17, weight: 700, color: t.textPrimary });
  b.text(sim, { x: 24, y: 44, width: 420, text: "Estimasi jatah harian normal: ~Rp 102.000 / hari", size: 13, weight: 600, color: t.textSecondary, mono: true });
  b.text(sim, { x: 960, y: 20, width: 320, text: "Sisa Bebas Pakai: Rp 3.060.000", size: 17, weight: 700, color: t.textPrimary, mono: true, align: "right" });

  b.rect(sim, { name: "BarFix", x: 24, y: 78, width: 226, height: 12, fill: t.coral, radius: 6 });
  b.rect(sim, { name: "BarSav", x: 254, y: 78, width: 452, height: 12, fill: t.tone1, radius: 6 });
  b.rect(sim, { name: "BarFree", x: 710, y: 78, width: 570, height: 12, fill: t.tone3, radius: 6 });

  b.pill(sim, { x: 24, y: 108, width: 196, height: 30, label: "Gaji: Rp 6.800.000", bg: t.inset, color: t.textPrimary, size: 11, mono: true });
  b.pill(sim, { x: 232, y: 108, width: 224, height: 30, label: "Tagihan 18%: Rp 1.215.500", bg: t.coralTint, color: t.coral, size: 11, mono: true });
  b.pill(sim, { x: 468, y: 108, width: 228, height: 30, label: "Tabungan 37%: Rp 2.524.500", bg: t.amberTint, color: t.amber, size: 11, mono: true });
  b.pill(sim, { x: 708, y: 108, width: 140, height: 30, label: "Bebas 45%", bg: t.elevated, color: t.textSecondary, size: 11, mono: true });

  // LEFT FORM: Personalisasi Agen AI + Pendapatan & Siklus Gajian
  const left = b.softCard(root, t, { name: "AturAgentForm", x: 112, y: 280, width: 642, height: 656, radius: 24 });
  b.text(left, { x: 24, y: 22, width: 380, text: "Personalisasi Agen AI (Live di Bot & Web)", size: 17, weight: 700, color: t.textPrimary });
  [
    { l: "Nama Asisten AI", v: "Ciel (Persona Mimikyu)" },
    { l: "Cara Menyapa Pemilik", v: "Alfin" },
    { l: "Pendapatan Bulanan (IDR)", v: "Rp 6.800.000" },
    { l: "Tanggal Siklus Gajian", v: "Tanggal 25 setiap bulan" },
  ].forEach((f, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const bx = b.frame(left, { name: `AF_${i}`, x: 24 + col * 302, y: 66 + row * 82, width: 292, height: 68, fill: t.inset, stroke: t.borderDefault, radius: 14 });
    b.text(bx, { x: 14, y: 10, width: 264, text: f.l, size: 11, weight: 600, color: t.textMuted });
    b.text(bx, { x: 14, y: 34, width: 264, text: f.v, size: 13.5, weight: 700, color: t.textPrimary });
  });

  b.text(left, { x: 24, y: 242, width: 320, text: "Gaya Bahasa Agen", size: 13, weight: 700, color: t.textPrimary });
  ["Tsundere-Nurturing", "Tegas Finansial", "Santai Ramah"].forEach((st, i) => {
    b.pill(left, { x: 24 + i * 200, y: 274, width: 190, height: 34, label: st, bg: i === 0 ? t.amber : t.inset, border: i === 0 ? t.amber : t.borderSubtle, color: i === 0 ? t.amberInk : t.textSecondary, size: 11.5 });
  });

  const pv = b.frame(left, { name: "AgentPreview", x: 24, y: 332, width: 594, height: 152, fill: t.elevated, stroke: t.amberBorder, radius: 18 });
  b.avatar(pv, t, 16, 16, 40, t.amber);
  b.text(pv, { x: 70, y: 20, width: 320, text: "Live Preview Respons Ciel", size: 13, weight: 700, color: t.amber });
  b.text(pv, { x: 16, y: 70, width: 562, text: "\"Alfin, jatah hari ini Rp 68.500 masih aman. Tapi ingat kos tanggal 25 udah di depan mata — jangan jajan kopi kedua hari ini ya.\"", size: 13, weight: 500, color: t.textPrimary, lineHeight: "150%" });

  b.button(left, { x: 24, y: 586, width: 594, height: 46, label: "Simpan Pengaturan Pundi-pundi", bg: t.amber, color: t.amberInk, radius: 23 });

  // RIGHT FORM: Tagihan Tetap & Sinking Fund
  const right = b.softCard(root, t, { name: "FixedCostsForm", x: 774, y: 280, width: 642, height: 656, radius: 24 });
  b.text(right, { x: 24, y: 22, width: 360, text: "Tagihan Tetap & Sinking Fund", size: 17, weight: 700, color: t.textPrimary });
  b.pill(right, { x: 468, y: 20, width: 150, height: 26, label: "Rp 1.215.500/bln", bg: t.coralTint, border: t.coralBorder, color: t.coral, size: 10.5, mono: true });

  [
    { n: "Kos Bulanan", info: "Jatuh tempo tgl 25 · Siklus 1 bln", amt: "Rp 600.000", sf: false },
    { n: "Gemini Pro AI + Cloud", info: "Jatuh tempo tgl 18 · Siklus 1 bln", amt: "Rp 85.500", sf: false },
    { n: "Spotify + Kuota HP", info: "Jatuh tempo tgl 28 · Siklus 1 bln", amt: "Rp 130.000", sf: false },
    { n: "Servis & Pajak Motor (Tahunan)", info: "Sinking Fund 6/12 bln · Otomatis disisihkan", amt: "Rp 400.000", sf: true },
  ].forEach((fc, i) => {
    const row = b.frame(right, { name: `FC_${i}`, x: 24, y: 66 + i * 86, width: 594, height: 72, fill: t.inset, stroke: t.borderSubtle, radius: 16 });
    b.text(row, { x: 16, y: 12, width: 340, text: fc.n, size: 14, weight: 700, color: t.textPrimary });
    b.text(row, { x: 16, y: 36, width: 340, text: fc.info, size: 11.5, weight: 400, color: fc.sf ? t.amber : t.textMuted });
    b.text(row, { x: 400, y: 24, width: 130, text: fc.amt, size: 14, weight: 700, color: t.textPrimary, mono: true, align: "right" });
    b.pill(row, { x: 542, y: 21, width: 38, height: 28, label: "Del", bg: t.elevated, border: t.coralBorder, color: t.coral, size: 10 });
  });

  // Add Fixed Cost Mini Form
  const addFc = b.frame(right, { name: "AddFixedBox", x: 24, y: 428, width: 594, height: 204, fill: t.elevated, stroke: t.borderDefault, radius: 18 });
  b.text(addFc, { x: 18, y: 14, width: 280, text: "+ Tambah Tagihan Tetap / Sinking", size: 13.5, weight: 700, color: t.textPrimary });
  b.pill(addFc, { x: 18, y: 50, width: 274, height: 38, label: "Nama tagihan...", bg: t.inset, border: t.borderSubtle, color: t.textMuted, size: 11.5 });
  b.pill(addFc, { x: 306, y: 50, width: 270, height: 38, label: "Nominal Rp...", bg: t.inset, border: t.borderSubtle, color: t.textMuted, size: 11.5 });
  b.pill(addFc, { x: 18, y: 100, width: 176, height: 36, label: "Tgl Tempo: 10", bg: t.inset, color: t.textSecondary, size: 11 });
  b.pill(addFc, { x: 206, y: 100, width: 196, height: 36, label: "Siklus: Bulanan (1x)", bg: t.inset, color: t.textSecondary, size: 11 });
  b.button(addFc, { x: 416, y: 100, width: 160, height: 36, label: "+ Tambah List", bg: t.amber, color: t.amberInk, size: 12 });
  b.text(addFc, { x: 18, y: 152, width: 558, text: "Otomatis dipotong di awal periode agar angka 'Boleh Dipakai Hari Ini' tetap realistis.", size: 11.5, weight: 400, color: t.textMuted });
}

/* ============================================================================
 * PAGE 9: SETTINGS & INTEGRATIONS (1 SCREEN — Hobby removed per YAGNI)
 * ========================================================================== */
function buildSettingsPage(b, t, { name, x, y }) {
  const root = b.createRootFrame({ name, x, y, width: 1440, height: 960, fill: t.canvas });
  b.floatingRail(root, t, "settings");

  b.text(root, { x: 112, y: 26, width: 380, text: "Settings & Integrasi", size: 26, weight: 700, color: t.textPrimary });
  b.text(root, { x: 112, y: 58, width: 580, text: "Tema Pokemon Mimikyu 4-waktu, sync Telegram + Web Push, profil TKPI, & BYOK Gemini Key", size: 12.5, weight: 400, color: t.textMuted });
  b.pill(root, { x: 1200, y: 30, width: 216, height: 34, label: "Owner: @nocelestial14", bg: t.elevated, border: t.borderDefault, color: t.textPrimary, size: 11 });

  const cTheme = b.softCard(root, t, { name: "SetTheme4Time", x: 112, y: 94, width: 642, height: 274 });
  b.text(cTheme, { x: 24, y: 20, width: 360, text: "Tema Mimikyu Real-Time 4 Fase", size: 17, weight: 700, color: t.textPrimary });
  b.statusPill(cTheme, t, { x: 454, y: 18, width: 164, height: 28, label: "Auto WIB · ON", dotColor: t.sage, size: 11 });
  b.text(cTheme, { x: 24, y: 52, width: 590, text: "Ciel dan palet Pokemon Mimikyu beradaptasi otomatis mengikuti waktu lokal atau dikunci manual.", size: 12, weight: 400, color: t.textMuted });

  [
    { k: "Pagi", tm: "05:00-10:59", tk: TOKENS.morning },
    { k: "Siang", tm: "11:00-15:29", tk: TOKENS.daylight },
    { k: "Sore", tm: "15:30-18:29", tk: TOKENS.sunset },
    { k: "Malam", tm: "18:30-04:59", tk: TOKENS.night, act: true },
  ].forEach((ph, idx) => {
    const pCard = b.frame(cTheme, {
      name: `Phase_${ph.k}`,
      x: 24 + idx * 150,
      y: 94,
      width: 140,
      height: 154,
      fill: ph.tk.canvas,
      stroke: ph.act ? t.amber : t.borderDefault,
      strokeWeight: ph.act ? 2 : 1,
      radius: 18,
    });
    b.rect(pCard, { name: "SurfChip", x: 12, y: 12, width: 116, height: 52, fill: ph.tk.surface, stroke: ph.tk.borderSubtle, radius: 10 });
    b.ellipse(pCard, { name: "AccDot", x: 22, y: 28, width: 20, height: 20, fill: ph.tk.amber });
    b.ellipse(pCard, { name: "AccDot2", x: 48, y: 28, width: 20, height: 20, fill: ph.tk.tone2 });
    b.ellipse(pCard, { name: "AccDot3", x: 74, y: 28, width: 20, height: 20, fill: ph.tk.coral });
    b.text(pCard, { x: 12, y: 78, width: 116, text: ph.k, size: 14, weight: 700, color: ph.tk.textPrimary });
    b.text(pCard, { x: 12, y: 100, width: 116, text: ph.tm, size: 10, weight: 500, color: ph.tk.textMuted, mono: true });
    if (ph.act) b.pill(pCard, { x: 12, y: 122, width: 68, height: 20, label: "Aktif", bg: t.amber, color: t.amberInk, size: 9.5 });
  });

  const cSync = b.softCard(root, t, { name: "SetSyncNotif", x: 112, y: 388, width: 642, height: 266 });
  b.text(cSync, { x: 24, y: 20, width: 400, text: "Notifikasi & Sync 2 Arah", size: 17, weight: 700, color: t.textPrimary });
  [
    { n: "Telegram Group Ciel HQ (@CielBot)", s: "5 Topics aktif · Bot, Quest Alert & Watch bridge", st: "Connected", dot: t.sage },
    { n: "Web Push PWA (VAPID · Rp 0)", s: "Notif desktop & HP via browser Add to Home", st: "Push Aktif", dot: t.amber },
    { n: "Quiet Hours & Jadwal Tidur", s: "Senyapkan notif non-urgent · 23:00-04:30", st: "23:00-04:30", dot: t.tone2 },
  ].forEach((r, i) => {
    const row = b.frame(cSync, { name: `SyncR_${i}`, x: 24, y: 64 + i * 62, width: 594, height: 50, fill: t.inset, stroke: t.borderSubtle, radius: 14 });
    b.text(row, { x: 16, y: 8, width: 410, text: r.n, size: 13, weight: 700, color: t.textPrimary });
    b.text(row, { x: 16, y: 28, width: 410, text: r.s, size: 10.5, weight: 400, color: t.textMuted });
    b.statusPill(row, t, { x: 462, y: 12, width: 116, height: 26, label: r.st, dotColor: r.dot, size: 10 });
  });

  const cWatch = b.softCard(root, t, { name: "SetSholatWatch", x: 112, y: 674, width: 642, height: 262 });
  b.text(cWatch, { x: 24, y: 20, width: 400, text: "Jadwal Sholat & Huawei Watch Fit 5", size: 17, weight: 700, color: t.textPrimary });
  [
    { n: "Kota Sholat: Jakarta Pusat (Kemenag / MyQuran)", s: "Auto-fetch Subuh s.d. Isya harian ke #briefing", st: "Sync Harian", dot: t.sage },
    { n: "Huawei Watch Fit 5 -> Strava Webhook", s: "Sinkron lari, jalan, & HR ke health.workout_logs", st: "Terhubung", dot: t.sage },
    { n: "Proteksi Overestimate Kalori Jam", s: "Target makan TIDAK otomatis ditambah burn kalori", st: "Safe Guard", dot: t.amber },
  ].forEach((r, i) => {
    const row = b.frame(cWatch, { name: `WatR_${i}`, x: 24, y: 64 + i * 62, width: 594, height: 50, fill: t.inset, stroke: t.borderSubtle, radius: 14 });
    b.text(row, { x: 16, y: 8, width: 410, text: r.n, size: 13, weight: 700, color: t.textPrimary });
    b.text(row, { x: 16, y: 28, width: 410, text: r.s, size: 10.5, weight: 400, color: t.textMuted });
    b.statusPill(row, t, { x: 462, y: 12, width: 116, height: 26, label: r.st, dotColor: r.dot, size: 10 });
  });

  const cNut = b.softCard(root, t, { name: "SetNutrition", x: 774, y: 94, width: 642, height: 274 });
  b.text(cNut, { x: 24, y: 20, width: 400, text: "Profil Antropometri & Target Nutrisi", size: 17, weight: 700, color: t.textPrimary });
  b.statusPill(cNut, t, { x: 464, y: 18, width: 154, height: 28, label: "Mifflin + TKPI", dotColor: t.amber, size: 10.5, mono: true });
  [
    { l: "Tinggi / Berat", v: "172 cm · 71.4 kg" },
    { l: "Lingkar Perut", v: "86 cm (WHO <90)" },
    { l: "Target Energi", v: "2.050 kcal (Cut)" },
    { l: "Protein (ISSN)", v: "135 g / hari" },
  ].forEach((m, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const tile = b.frame(cNut, { name: `NutTile_${i}`, x: 24 + col * 302, y: 66 + row * 72, width: 292, height: 60, fill: t.inset, stroke: t.borderSubtle, radius: 14 });
    b.text(tile, { x: 14, y: 8, width: 264, text: m.l, size: 11, weight: 500, color: t.textMuted });
    b.text(tile, { x: 14, y: 28, width: 264, text: m.v, size: 15, weight: 700, color: t.textPrimary, mono: true });
  });
  b.text(cNut, { x: 24, y: 222, width: 594, text: "Adaptive TDEE aktif: mengkalibrasi kalori otomatis tiap minggu dari moving-average berat badan.", size: 11.5, weight: 400, color: t.textMuted });

  const cAI = b.softCard(root, t, { name: "SetAiByok", x: 774, y: 388, width: 642, height: 266 });
  b.text(cAI, { x: 24, y: 20, width: 400, text: "AI Provider & Portfolio Demo Mode", size: 17, weight: 700, color: t.textPrimary });
  b.statusPill(cAI, t, { x: 468, y: 18, width: 150, height: 26, label: "Public Demo: ON", dotColor: t.sage, size: 10 });
  const keyBox = b.frame(cAI, { name: "ByokBox", x: 24, y: 64, width: 594, height: 52, fill: t.inset, stroke: t.borderDefault, radius: 14 });
  b.text(keyBox, { x: 16, y: 8, width: 180, text: "BYOK Gemini API Key", size: 11, weight: 600, color: t.textMuted });
  b.text(keyBox, { x: 16, y: 26, width: 380, text: "AIzaSyD9•••••••••••••••••••••••••8mK4", size: 13, weight: 600, color: t.textPrimary, mono: true });
  b.button(keyBox, { x: 486, y: 10, width: 96, height: 32, label: "Ubah Key", bg: t.elevated, border: t.borderDefault, color: t.amber, size: 11 });
  [
    { n: "Primary AI: Gemini API Free (Teks + Vision · Web/APK)", st: "Active", dot: t.amber },
    { n: "Fallback: Groq / OpenRouter (:free) + Soft Quota Warning", st: "Auto 429", dot: t.tone2 },
  ].forEach((ar, i) => {
    const row = b.frame(cAI, { name: `AiR_${i}`, x: 24, y: 126 + i * 52, width: 594, height: 44, fill: t.inset, stroke: t.borderSubtle, radius: 14 });
    b.text(row, { x: 16, y: 14, width: 450, text: ar.n, size: 12, weight: 600, color: t.textPrimary });
    b.statusPill(row, t, { x: 482, y: 9, width: 96, height: 26, label: ar.st, dotColor: ar.dot, size: 10 });
  });
  b.text(cAI, { x: 24, y: 236, width: 594, text: "Voice practice hanya aktif di modul English Speaking (Next Phase) untuk hemat token.", size: 10.5, weight: 500, color: t.textMuted });

  const cRepo = b.softCard(root, t, { name: "SetRepoNotes", x: 774, y: 674, width: 642, height: 262 });
  b.text(cRepo, { x: 24, y: 20, width: 460, text: "Repositori Belajar, Catatan & Media", size: 17, weight: 700, color: t.textPrimary });
  [
    { n: "Konten Belajar: github.com/nocelestial14/ciel-learn", s: "Fetch Markdown & Quiz via cache (0 MB di Neon DB)", st: "Synced", dot: t.amber },
    { n: "Saku Catatan Materi (Built-in Markdown)", s: "Simpan per bab di Neon DB + Export .md · Mode Kanan/Bawah", st: "Aktif", dot: t.sage },
    { n: "Storage Media Chat: Telegram file_id Proxy (0 MB DB)", s: "Foto makanan & struk lewat Telegram Bot API", st: "Rp 0", dot: t.sage },
  ].forEach((rr, i) => {
    const row = b.frame(cRepo, { name: `RepR_${i}`, x: 24, y: 64 + i * 62, width: 594, height: 50, fill: t.inset, stroke: t.borderSubtle, radius: 14 });
    b.text(row, { x: 16, y: 8, width: 420, text: rr.n, size: 13, weight: 700, color: t.textPrimary });
    b.text(row, { x: 16, y: 28, width: 420, text: rr.s, size: 10.5, weight: 400, color: t.textMuted });
    b.statusPill(row, t, { x: 472, y: 12, width: 106, height: 26, label: rr.st, dotColor: rr.dot, size: 10 });
  });
}

/* ============================================================================
 * PAGE 10: MOBILE PWA FULL FLOW (8 SCREENS x 390x844)
 * ========================================================================== */
function buildMobileLogin(b, t, { name, x }) {
  const root = b.createRootFrame({ name, x, y: 0, width: 390, height: 844, fill: t.canvas });
  b.avatar(root, t, 159, 44, 72, t.amber);
  b.text(root, { x: 24, y: 128, width: 342, text: "Masuk Ciel Life OS", size: 22, weight: 700, color: t.textPrimary, align: "center" });
  b.text(root, { x: 24, y: 158, width: 342, text: "Passwordless Telegram Auth · Mimikyu Theme", size: 12, weight: 500, color: t.textMuted, align: "center" });

  const card = b.softCard(root, t, { name: "MobLoginCard", x: 18, y: 198, width: 354, height: 476, radius: 26 });
  [
    { n: "1", t: "Buka bot Telegram @CielBot", s: "Klik tombol buka di bawah" },
    { n: "2", t: "Kirim perintah /login", s: "Dapatkan Magic Link & token 6 digit" },
    { n: "3", t: "Klik tautan -> Langsung masuk", s: "Sinkron 2 arah ke Web PWA & Ciel HQ" },
  ].forEach((st, i) => {
    const sy = 26 + i * 78;
    const cir = b.frame(card, { name: `MC_${i}`, x: 20, y: sy, width: 30, height: 30, fill: t.inset, stroke: t.amber, radius: 15 });
    b.text(cir, { x: 0, y: 7, width: 30, text: st.n, size: 12, weight: 700, color: t.amber, mono: true, align: "center" });
    b.text(card, { x: 62, y: sy - 2, width: 270, text: st.t, size: 13.5, weight: 700, color: t.textPrimary });
    b.text(card, { x: 62, y: sy + 18, width: 270, text: st.s, size: 11.5, weight: 400, color: t.textMuted });
  });
  b.button(card, { x: 20, y: 274, width: 314, height: 46, label: "Buka @CielBot di Telegram", bg: t.amber, color: t.amberInk, radius: 23 });
  const man = b.frame(card, { name: "MobTok", x: 20, y: 338, width: 314, height: 44, fill: t.inset, stroke: t.borderDefault, radius: 14 });
  b.text(man, { x: 14, y: 14, width: 286, text: "Paste token login manual...", size: 12, weight: 400, color: t.textMuted });
  b.button(card, { x: 20, y: 400, width: 314, height: 46, label: "Try Live Demo (Portfolio)", bg: t.elevated, border: t.borderDefault, color: t.textPrimary, radius: 23 });
  b.text(root, { x: 24, y: 704, width: 342, text: "Add to Home Screen untuk Web Push (VAPID)", size: 11, weight: 500, color: t.textMuted, align: "center" });
}

function buildMobileHome(b, t, { name, x }) {
  const root = b.createRootFrame({ name, x, y: 0, width: 390, height: 844, fill: t.canvas });
  b.mobileHeader(root, t, "Ciel Life OS", "Malam · 82");

  const stage = b.softCard(root, t, { name: "MobCielStage", x: 16, y: 72, width: 358, height: 246, fill: t.stageBg, radius: 24 });
  b.image(stage, { assetPath: t.stageImg, name: "MStageImg", x: 0, y: -18, width: 358, height: 477 });
  const overlay = b.frame(stage, { name: "MOverlay", x: 12, y: 144, width: 334, height: 90, fill: "#111015", radius: 18, opacity: 0.92 });
  b.text(overlay, { x: 14, y: 12, width: 306, text: "\"Beresin task Kantor dulu sebelum lanjut React 2.4 ya.\"", size: 12.5, weight: 600, color: "#F5F1E8" });
  b.pill(overlay, { x: 14, y: 54, width: 80, height: 24, label: "Caring", bg: t.amber, color: t.amberInk, size: 10 });
  b.pill(overlay, { x: 102, y: 54, width: 88, height: 24, label: "Tsundere", bg: "#292434", color: "#E66E5E", size: 10 });
  b.text(overlay, { x: 196, y: 60, width: 124, text: "Gemini Free · Mirror", size: 9.5, weight: 500, color: "#C5BEB8", align: "right" });

  const c1 = b.softCard(root, t, { name: "MobDialTile", x: 16, y: 332, width: 172, height: 184, radius: 22 });
  b.radialSegmentedDial(c1, t, { x: 24, y: 10, size: 124, activeTicks: 20, centerVal: "1.485", centerUnit: "kcal masuk" });
  b.text(c1, { x: 8, y: 142, width: 156, text: "Base 2.050 · Strava -320", size: 10, weight: 700, color: t.sage, align: "center", mono: true });
  b.text(c1, { x: 8, y: 159, width: 156, text: "Est. Net Defisit -885", size: 10, weight: 600, color: t.textMuted, align: "center" });

  const c2 = b.softCard(root, t, { name: "MobFinTile", x: 202, y: 332, width: 172, height: 184, radius: 22 });
  b.text(c2, { x: 14, y: 14, width: 144, text: "Boleh Dipakai", size: 12, weight: 700, color: t.textMuted });
  b.text(c2, { x: 14, y: 34, width: 144, text: "Rp 68.5k", size: 22, weight: 700, color: t.textPrimary, mono: true });
  b.text(c2, { x: 14, y: 68, width: 144, text: "Keluar 33.5k / 102k", size: 10.5, weight: 600, color: t.textSecondary, mono: true });
  b.progressBar(c2, t, { x: 14, y: 90, width: 144, height: 7, ratio: 0.33, fillColor: t.amber });
  b.text(c2, { x: 14, y: 114, width: 144, text: "Utang Net -150k", size: 11, weight: 700, color: t.coral, mono: true });
  b.text(c2, { x: 14, y: 136, width: 144, text: "Diablo · Tgl 25", size: 10, weight: 500, color: t.textMuted });

  // Middle Strip: Ciel Learn (Sorted by Due Date + Built-in Saku Catatan .md)
  const lStrip = b.softCard(root, t, { name: "MobLearnStrip", x: 16, y: 530, width: 358, height: 104, radius: 22 });
  b.text(lStrip, { x: 16, y: 14, width: 200, text: "Ciel Learn · React 2.4", size: 14, weight: 700, color: t.textPrimary });
  b.pill(lStrip, { x: 248, y: 12, width: 94, height: 22, label: "Due: Besok", bg: t.amberTint, border: t.amberBorder, color: t.amber, size: 10 });
  b.progressBar(lStrip, t, { x: 16, y: 44, width: 326, height: 7, ratio: 0.68, fillColor: t.amber });
  b.text(lStrip, { x: 16, y: 64, width: 220, text: "Saku Catatan .md · Kuis 2.6 (2 hari)", size: 11, weight: 600, color: t.textSecondary });
  b.text(lStrip, { x: 248, y: 64, width: 94, text: "38/56 · 68%", size: 11, weight: 700, color: t.amber, mono: true, align: "right" });

  // Bottom Strip: Habit Reset & Sholat (1-Tap Check-in + /craving)
  const shStrip = b.softCard(root, t, { name: "MobHabitReset", x: 16, y: 648, width: 358, height: 104, radius: 22 });
  ["Sbh", "Dzh", "Ash", "Mgr 17:58", "Isy"].forEach((s, i) => {
    const act = i === 3;
    const widths = [56, 56, 56, 98, 56];
    const xs = [14, 75, 136, 197, 300];
    const bx = b.frame(shStrip, { name: `MS_${i}`, x: xs[i], y: 12, width: widths[i], height: 30, fill: act ? t.amber : t.inset, stroke: act ? t.amber : t.borderSubtle, radius: 10 });
    b.text(bx, { x: 2, y: 8, width: widths[i] - 4, text: s, size: 10, weight: act ? 700 : 600, color: act ? t.amberInk : t.textMuted, mono: act, align: "center" });
  });
  b.text(shStrip, { x: 16, y: 53, width: 194, text: "Rokok 1/4 · BAB 5/7 · Tidur 6j45m", size: 10.5, weight: 600, color: t.textSecondary });
  b.button(shStrip, { x: 214, y: 49, width: 66, height: 24, label: "v Bersih", bg: t.amberTint, border: t.amberBorder, color: t.amber, size: 9.5, radius: 12 });
  b.button(shStrip, { x: 286, y: 49, width: 58, height: 24, label: "/craving", bg: t.elevated, border: t.coralBorder, color: t.coral, size: 9.5, radius: 12 });
  b.progressBar(shStrip, t, { x: 16, y: 84, width: 326, height: 6, ratio: 0.72, fillColor: t.amber });

  b.mobileDock(root, t, "Home");
}

function buildMobileChatRoom(b, t, { name, x }) {
  const root = b.createRootFrame({ name, x, y: 0, width: 390, height: 844, fill: t.canvas });
  b.mobileHeader(root, t, "#health · Ciel", "TG Mirror");

  ["Semua", "#health", "#briefing", "#learn"].forEach((tp, i) => {
    const act = i === 1;
    b.pill(root, { x: 16 + i * 91, y: 72, width: 84, height: 28, label: tp, bg: act ? t.amber : t.surface, border: t.borderSubtle, color: act ? t.amberInk : t.textSecondary, size: 10.5 });
  });

  const uMsg = b.frame(root, { name: "MobUserFood", x: 108, y: 114, width: 266, height: 164, fill: t.elevated, stroke: t.amberBorder, radius: 20, clip: true });
  b.image(uMsg, { assetPath: ASSETS.mealLunch, name: "MobFoodImg", x: 10, y: 10, width: 246, height: 104 });
  b.text(uMsg, { x: 12, y: 122, width: 242, text: "Makan siang ayam bakar 25k", size: 12, weight: 600, color: t.textPrimary });
  b.text(uMsg, { x: 12, y: 142, width: 242, text: "12:34 · Mirror TG (file_id)", size: 10, weight: 500, color: t.textMuted, align: "right" });

  const cMsg = b.softCard(root, t, { name: "MobCielTkpi", x: 16, y: 292, width: 326, height: 166, radius: 20 });
  b.pill(cMsg, { x: 14, y: 14, width: 96, height: 22, label: "565 kcal", bg: t.amberTint, border: t.amberBorder, color: t.amber, size: 10, mono: true });
  b.pill(cMsg, { x: 118, y: 14, width: 116, height: 22, label: "Kas -Rp 25rb", bg: t.sageTint, border: t.sageBorder, color: t.sage, size: 10 });
  b.text(cMsg, { x: 14, y: 46, width: 298, text: "Ayam bakar dada + nasi 150g + kangkung. Protein 42g · Cukup bagus buat target cut.", size: 12.5, weight: 500, color: t.textPrimary, lineHeight: "145%" });
  b.button(cMsg, { x: 14, y: 112, width: 142, height: 38, label: "Simpan 1x", bg: t.amber, color: t.amberInk, size: 12 });
  b.button(cMsg, { x: 166, y: 112, width: 144, height: 38, label: "1/2 Porsi", bg: t.elevated, border: t.borderDefault, color: t.textPrimary, size: 12 });

  const vMsg = b.softCard(root, t, { name: "MobCielText", x: 16, y: 474, width: 326, height: 98, radius: 20 });
  b.text(vMsg, { x: 14, y: 14, width: 298, text: "\"Sore jam 16:00 lanjut lab React ya! Udah sinkron ke Kanban.\"", size: 12.5, weight: 600, color: t.textPrimary, lineHeight: "140%" });
  b.statusPill(vMsg, t, { x: 14, y: 60, width: 132, height: 24, label: "Kanban + #learn", dotColor: t.amber, size: 9.5 });
  b.text(vMsg, { x: 154, y: 65, width: 158, text: "Mirror TG · file_id (0 MB)", size: 9.5, weight: 500, color: t.textMuted, align: "right" });

  const mComp = b.frame(root, { name: "MobComp", x: 16, y: 696, width: 358, height: 54, fill: t.elevated, stroke: t.borderDefault, radius: 27 });
  b.text(mComp, { x: 18, y: 18, width: 256, text: "Ketik atau foto makan (TG file_id)...", size: 12, weight: 400, color: t.textMuted });
  b.button(mComp, { x: 288, y: 8, width: 62, height: 38, label: "Go", bg: t.amber, color: t.amberInk, size: 11.5 });

  b.mobileDock(root, t, "Chat");
}

function buildMobileCalorieDial(b, t, { name, x }) {
  const root = b.createRootFrame({ name, x, y: 0, width: 390, height: 844, fill: t.canvas });
  b.mobileHeader(root, t, "Calories Taken", "TKPI Indo");

  const dialCard = b.softCard(root, t, { name: "MobDialCard", x: 16, y: 74, width: 358, height: 374, radius: 26 });
  b.text(dialCard, { x: 20, y: 18, width: 180, text: "Calories", size: 16, weight: 700, color: t.textPrimary });
  b.button(dialCard, { x: 306, y: 14, width: 32, height: 32, label: "+", bg: t.elevated, color: t.textPrimary, size: 16, radius: 16 });
  b.radialSegmentedDial(dialCard, t, { x: 97, y: 44, size: 164, activeTicks: 20, centerVal: "1.485", centerUnit: "kcal masuk" });
  b.text(dialCard, { x: 16, y: 214, width: 326, text: "Base 2.050 · Strava -320 · Defisit -565", size: 11, weight: 700, color: t.sage, mono: true, align: "center" });

  [
    { l: "Carbs", p: "77%", r: 0.77, c: t.tone2 },
    { l: "Protein", p: "80%", r: 0.80, c: t.tone1 },
    { l: "Fat", p: "68%", r: 0.68, c: t.tone3 },
    { l: "Fiber", p: "73%", r: 0.73, c: t.tone2 },
  ].forEach((m, i) => {
    b.miniRing(dialCard, t, { x: 22 + i * 84, y: 244, size: 52, ratio: m.r, color: m.c, label: m.l, pctLabel: m.p });
  });

  b.text(root, { x: 18, y: 462, width: 200, text: "Food Diary", size: 16, weight: 700, color: t.textPrimary });
  b.text(root, { x: 280, y: 464, width: 92, text: "View all", size: 12, weight: 600, color: t.amber, align: "right" });

  [
    { name: "Breakfast · Telur & Roti", kcal: "290 kcal", img: ASSETS.mealBreakfast },
    { name: "Lunch · Ayam Bakar Dada", kcal: "565 kcal", img: ASSETS.mealLunch },
    { name: "Dinner · Tahu & Bok Choy", kcal: "400 kcal", img: ASSETS.mealDinner },
  ].forEach((d, i) => {
    const row = b.softCard(root, t, { name: `MobDiary_${i}`, x: 16, y: 494 + i * 86, width: 358, height: 74, radius: 20 });
    const imgBox = b.frame(row, { name: "MFoodCirc", x: 14, y: 13, width: 48, height: 48, fill: t.elevated, radius: 24, clip: true });
    b.image(imgBox, { assetPath: d.img, name: "MFImg", width: 48, height: 48 });
    b.text(row, { x: 74, y: 16, width: 200, text: d.name, size: 14, weight: 700, color: t.textPrimary });
    b.text(row, { x: 74, y: 38, width: 200, text: d.kcal, size: 12, weight: 600, color: t.amber, mono: true });
    b.text(row, { x: 316, y: 25, width: 24, text: ">", size: 16, weight: 700, color: t.textMuted, align: "right" });
  });

  b.mobileDock(root, t, "Health");
}

function buildMobileFinanceDiablo(b, t, { name, x }) {
  const root = b.createRootFrame({ name, x, y: 0, width: 390, height: 844, fill: t.canvas });
  b.mobileHeader(root, t, "Diablo Finance", "Tgl 25");

  // Hero Vault Compact on Mobile (Smooth Elegostra Mimikyu)
  const v = b.softCard(root, t, { name: "MobFinVault", x: 16, y: 72, width: 358, height: 176, stroke: t.borderSubtle, radius: 24 });
  b.text(v, { x: 18, y: 16, width: 170, text: "Boleh Dipakai Hari Ini", size: 12, weight: 600, color: t.textSecondary });
  b.statusPill(v, t, { x: 186, y: 14, width: 68, height: 22, label: "Aman", dotColor: t.sage, size: 9.5 });
  b.text(v, { x: 18, y: 46, width: 230, text: "Rp 68.500", size: 30, weight: 700, color: t.textPrimary, mono: true });
  b.text(v, { x: 18, y: 86, width: 230, text: "Sisa siklus Rp 1.640rb · Gajian 16h", size: 11, weight: 500, color: t.textMuted });
  b.paceRing(v, t, { x: 266, y: 34, size: 74, ratio: 0.33, color: t.amber, valText: "33%", subText: "jatah" });
  b.button(v, { x: 18, y: 124, width: 322, height: 36, label: "+ Catat Transaksi Cepat", bg: t.amber, color: t.amberInk, size: 12 });

  // 2x2 Clean Monochrome Wallets (Zero neon top lines)
  [
    { n: "BNI", v: "Rp 1.850rb" },
    { n: "Saqu Utama", v: "Rp 2.960rb" },
    { n: "ShopeePay", v: "Rp 1.250rb" },
    { n: "SPayLater", v: "-Rp 240rb" },
  ].forEach((wl, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const tile = b.softCard(root, t, { name: `MWal_${i}`, x: 16 + col * 184, y: 262 + row * 82, width: 174, height: 70, radius: 16 });
    b.text(tile, { x: 14, y: 12, width: 146, text: wl.n, size: 11.5, weight: 600, color: t.textMuted });
    b.text(tile, { x: 14, y: 34, width: 146, text: wl.v, size: 15, weight: 700, color: wl.v.startsWith("-") ? t.coral : t.textPrimary, mono: true });
  });

  // Recent Transactions + Quick Sub-Links
  const txCard = b.softCard(root, t, { name: "MobFinTx", x: 16, y: 440, width: 358, height: 310, radius: 22 });
  b.text(txCard, { x: 18, y: 16, width: 180, text: "Transaksi Terbaru", size: 14, weight: 700, color: t.textPrimary });
  ["Tabungan", "Riwayat", "Laporan"].forEach((lk, i) => {
    b.pill(txCard, { x: 18 + i * 110, y: 264, width: 102, height: 30, label: `${lk} ->`, bg: t.elevated, color: t.amber, size: 10.5 });
  });
  [
    { itm: "Ayam Bakar Dada", intent: "NEED", a: "-Rp 25rb" },
    { itm: "Kopi Oat Milk", intent: "WANT", a: "-Rp 22rb" },
    { itm: "Refund Budi -> BNI", intent: "MASUK", a: "+Rp 150rb" },
  ].forEach((tx, i) => {
    const r = b.frame(txCard, { name: `MFx_${i}`, x: 16, y: 50 + i * 66, width: 326, height: 54, fill: t.inset, radius: 14 });
    b.pill(r, { x: 12, y: 15, width: 58, height: 22, label: tx.intent, bg: t.elevated, color: t.textSecondary, size: 9 });
    b.text(r, { x: 80, y: 18, width: 148, text: tx.itm, size: 12, weight: 600, color: t.textPrimary });
    b.text(r, { x: 234, y: 18, width: 80, text: tx.a, size: 12, weight: 700, color: tx.a.startsWith("+") ? t.sage : t.textPrimary, mono: true, align: "right" });
  });

  b.mobileDock(root, t, "Finance");
}

function buildMobileKanban(b, t, { name, x }) {
  const root = b.createRootFrame({ name, x, y: 0, width: 390, height: 844, fill: t.canvas });
  b.mobileHeader(root, t, "Task & Kanban", "3 Fokus");

  const coach = b.softCard(root, t, { name: "MobCoach", x: 16, y: 74, width: 358, height: 96, radius: 20 });
  b.text(coach, { x: 16, y: 14, width: 326, text: "Ciel: Beresin 2 task Kantor & Project dulu sebelum lanjut React 2.4.", size: 13, weight: 600, color: t.textPrimary });
  b.pill(coach, { x: 16, y: 60, width: 112, height: 24, label: "Fokus Sekarang", bg: t.amber, color: t.amberInk, size: 10 });

  [
    { cat: "Kantor", title: "Refactor Auth Middleware API", meta: "Target selesai 17:00 WIB", p: 0.75, c: t.amber },
    { cat: "Project", title: "Scaffold Repo Ciel & Schema Neon", meta: "Side-project · Target minggu ini", p: 0.45, c: t.amber },
    { cat: "Learn", title: "React 2.4 Ecosystem & Element", meta: "Due: Besok · Saku Catatan .md", p: 0.68, c: t.tone2 },
    { cat: "Deadline", title: "Fisch · Limited Event Quest", meta: "Tag: Game · Outdated 14j lagi", p: 0.50, c: t.tone2 },
  ].forEach((cd, i) => {
    const box = b.softCard(root, t, { name: `MKb_${i}`, x: 16, y: 184 + i * 140, width: 358, height: 126, radius: 22 });
    b.pill(box, { x: 16, y: 16, width: 78, height: 24, label: cd.cat, bg: t.inset, border: t.borderSubtle, color: i < 2 ? t.amber : t.textSecondary, size: 10 });
    b.text(box, { x: 16, y: 50, width: 326, text: cd.title, size: 15, weight: 700, color: t.textPrimary });
    b.text(box, { x: 16, y: 76, width: 326, text: cd.meta, size: 12, weight: 400, color: t.textMuted });
    b.progressBar(box, t, { x: 16, y: 106, width: 326, height: 7, ratio: cd.p, fillColor: cd.c });
  });

  b.mobileDock(root, t, "Home");
}

function buildMobileLearnDicoding(b, t, { name, x }) {
  const root = b.createRootFrame({ name, x, y: 0, width: 390, height: 844, fill: t.canvas });
  const top = b.frame(root, { name: "MobLearnTop", x: 0, y: 0, width: 390, height: 50, fill: "#110E17", stroke: t.borderSubtle });
  b.text(top, { x: 16, y: 16, width: 220, text: "<-  React · Modul 2.4", size: 13.5, weight: 700, color: t.textPrimary });
  b.pill(top, { x: 256, y: 12, width: 64, height: 26, label: "38/56", bg: "#1E1A26", color: t.amber, size: 10.5, mono: true });
  b.pill(top, { x: 328, y: 12, width: 46, height: 26, label: "Aa", bg: "#1E1A26", color: t.textPrimary, size: 11 });
  b.progressBar(root, t, { x: 0, y: 50, width: 390, height: 4, ratio: 0.68, fillColor: t.amber, trackColor: "#292434" });

  b.text(root, { x: 18, y: 68, width: 354, text: "React Element & Ecosystem", size: 21, weight: 700, color: t.textPrimary });
  const miniDiag = b.frame(root, { name: "MobEcoDiag", x: 18, y: 108, width: 354, height: 116, fill: "#F6EFE0", radius: 12, clip: true });
  b.text(miniDiag, { x: 12, y: 10, width: 330, text: "The React Ecosystem", size: 12, weight: 700, color: "#1D1924", align: "center" });
  b.rect(miniDiag, { name: "MC1", x: 94, y: 71, width: 166, height: 2, fill: "#B5AA9D" });
  const mn1 = b.frame(miniDiag, { name: "MNode1", x: 16, y: 50, width: 94, height: 44, fill: "#E8F1FC", stroke: "#93C5FD", radius: 8 });
  b.text(mn1, { x: 4, y: 15, width: 86, text: "Components", size: 10.5, weight: 700, color: "#1D4ED8", align: "center" });
  const mHub = b.frame(miniDiag, { name: "MHub", x: 128, y: 46, width: 98, height: 52, fill: "#141219", stroke: "#F3DC86", radius: 10 });
  b.text(mHub, { x: 4, y: 18, width: 90, text: "React Core", size: 11.5, weight: 700, color: "#F6EFE0", align: "center" });
  const mn2 = b.frame(miniDiag, { name: "MNode2", x: 244, y: 50, width: 94, height: 44, fill: "#E6F5EC", stroke: "#86EFAC", radius: 8 });
  b.text(mn2, { x: 4, y: 15, width: 86, text: "Next.js RSC", size: 10.5, weight: 700, color: "#15803D", align: "center" });

  b.text(root, { x: 18, y: 240, width: 354, text: "React element hanyalah objek JavaScript biasa yang mendeskripsikan tampilan antarmuka:", size: 13, weight: 400, color: t.textSecondary, lineHeight: "150%" });
  b.codeBlockNumbered(root, {
    x: 18,
    y: 294,
    width: 354,
    fontSize: 10.5,
    lines: [
      { text: "const el = {" },
      { text: "  type: 'p'," },
      { text: "  props: {" },
      { text: "    children: 'Hello Ciel'" },
      { text: "  }" },
      { text: "};" },
    ],
  });
  b.catatanCallout(root, t, { x: 18, y: 464, width: 354, title: "Catatan:", body: "Virtual DOM membuat element dapat disinkronkan secara cepat ke Web DOM maupun React Native." });
  b.button(root, { x: 18, y: 696, width: 88, height: 38, label: "<- Prev", bg: "#1E1A26", border: t.borderDefault, color: t.textPrimary, size: 11, radius: 8 });
  b.button(root, { x: 114, y: 696, width: 102, height: 38, label: "Catatan .md", bg: t.amberTint, border: t.amberBorder, color: t.amber, size: 11, radius: 8 });
  b.button(root, { x: 224, y: 696, width: 84, height: 38, label: "Next ->", bg: "#1E1A26", border: t.borderDefault, color: t.textPrimary, size: 11, radius: 8 });

  const miniC = b.frame(root, { name: "MobMiniCiel", x: 320, y: 686, width: 52, height: 52, fill: t.surface, stroke: t.amber, strokeWeight: 2.5, radius: 26, clip: true, shadow: t.shadow });
  b.image(miniC, { assetPath: ASSETS.avatar, name: "MobCielAv", width: 52, height: 52 });
  b.mobileDock(root, t, "Learn");
}

/* ============================================================================
 * PAGE 11: POKEMON MIMIKYU SMOOTH DESIGN SYSTEM & MOTION SPEC
 * ========================================================================== */
function buildDesignSystemMimikyuV6(b) {
  const N = TOKENS.night;
  const root = b.createRootFrame({ name: "36_Design_System_Mimikyu_4Time", x: 0, y: 0, width: 1440, height: 1220, fill: N.canvas });
  b.avatar(root, N, 48, 24, 48, N.amber);
  b.text(root, { x: 112, y: 24, width: 760, text: "Ciel × Pokemon Mimikyu V7 — Smooth Minimalist System", size: 24, weight: 700, color: N.textPrimary });
  b.text(root, { x: 112, y: 54, width: 860, text: "92% Neutral Calm Surfaces · Butter-Gold Accent (#EBD282) · 4-Step Tonal Ramp · Zero Rainbow AI Slop", size: 12.5, weight: 500, color: N.textMuted });
  b.statusPill(root, N, { x: 1180, y: 30, width: 212, height: 30, label: "10 Variables · 4 Modes", dotColor: N.amber, size: 11, mono: true });

  // ROW 1: 4 Real-Time Ciel Stage Cards side-by-side (y: 100..474)
  [
    { name: "Morning · 05:00", sub: "Mimikyu Rag-Cloth Cream", tk: TOKENS.morning },
    { name: "Daylight · 11:00", sub: "Sunlit Midday Linen", tk: TOKENS.daylight },
    { name: "Sunset · 15:30", sub: "Golden Dusk Espresso", tk: TOKENS.sunset },
    { name: "Night · 18:30", sub: "Shadow Cloth Obsidian", tk: TOKENS.night },
  ].forEach((ph, idx) => {
    const cx = 48 + idx * 341;
    const tk = ph.tk;
    const card = b.softCard(root, tk, { name: `TimeCard_${ph.name}`, x: cx, y: 100, width: 321, height: 374, radius: 24 });
    const imgBox = b.frame(card, { name: "TimeImgBox", x: 0, y: 0, width: 321, height: 232, fill: tk.stageBg, clip: true });
    b.image(imgBox, { assetPath: tk.stageImg, name: `TImg_${idx}`, x: 0, y: -12, width: 321, height: 428 });
    b.pill(imgBox, { x: 14, y: 14, width: 124, height: 26, label: ph.name, bg: tk.overlayBg, border: tk.borderDefault, color: tk.amber, size: 10.5, mono: true });
    b.text(card, { x: 18, y: 246, width: 285, text: ph.sub, size: 15.5, weight: 700, color: tk.textPrimary });
    b.text(card, { x: 18, y: 270, width: 285, text: tk.label, size: 11, weight: 500, color: tk.textMuted, mono: true });
    [tk.canvas, tk.surface, tk.amber, tk.tone3].forEach((hx, si) => {
      const sx = 18 + si * 73;
      b.rect(card, { name: `Chip_${idx}_${si}`, x: sx, y: 298, width: 64, height: 34, fill: hx, stroke: tk.borderDefault, radius: 8 });
      b.text(card, { x: sx, y: 338, width: 64, text: hx, size: 9, weight: 600, color: tk.textMuted, mono: true });
    });
  });

  // ROW 2: Living Ciel 4-Layer Motion Spec (Calm neutral borders, zero rainbow!) (y: 496..726)
  const mot = b.softCard(root, N, { name: "LivingMotionSpecCard", x: 48, y: 496, width: 1344, height: 222, radius: 26 });
  b.text(mot, { x: 26, y: 20, width: 640, text: "Living Ciel Motion Architecture (ciel-living-demo.html)", size: 17, weight: 700, color: N.textPrimary });
  b.statusPill(mot, N, { x: 1110, y: 18, width: 208, height: 26, label: "60 FPS CSS + Canvas · Rp 0", dotColor: N.amber, size: 10.5 });

  [
    { l: "Backdrop & Particles", d: "Parallax mouse-tracking room depth + ambient Canvas dust motes / sparks", dot: N.amber },
    { l: "Cutout Breathing & Sway", d: "ciel-cutout.png inhalasi/ekshalasi 4.2s halus + rotasi bahu mikro", dot: N.tone2 },
    { l: "Mood Aura & Expressions", d: "Aura ekspresi Caring & Tsundere blush tint tanpa suara berat", dot: N.coral },
    { l: "Text-First Micro Motion", d: "Hover parallax, bubble reveal, hemat token · Voice khusus English Next Phase", dot: N.sage },
  ].forEach((ly, i) => {
    const bx = b.frame(mot, { name: `MotionLayer_${i}`, x: 26 + i * 328, y: 66, width: 310, height: 132, fill: N.inset, stroke: N.borderDefault, radius: 18 });
    b.statusPill(bx, N, { x: 16, y: 16, width: 78, height: 22, label: `Layer ${i + 1}`, dotColor: ly.dot, size: 10, mono: true });
    b.text(bx, { x: 16, y: 48, width: 278, text: ly.l, size: 14, weight: 700, color: N.textPrimary });
    b.text(bx, { x: 16, y: 74, width: 278, text: ly.d, size: 11.5, weight: 400, color: N.textMuted, lineHeight: "145%" });
  });

  // ROW 3: V7 Smooth Monochrome Primitives (y: 740..1192)
  const bot = b.softCard(root, N, { name: "V7PrimitivesRow", x: 48, y: 740, width: 1344, height: 446, radius: 26 });
  b.text(bot, { x: 28, y: 20, width: 740, text: "V7 Smooth Primitives: Monochrome Dial + Tonal Diablo Finance + Dicoding Learn", size: 17, weight: 700, color: N.textPrimary });

  b.radialSegmentedDial(bot, N, { x: 34, y: 74, size: 188, activeTicks: 20, centerVal: "1.485", centerUnit: "kcal" });

  // Diablo PaceRing & Monochrome Tonal Donut preview
  const dBox = b.frame(bot, { name: "DiabloPrim", x: 262, y: 74, width: 326, height: 340, fill: N.inset, stroke: N.borderSubtle, radius: 22 });
  b.text(dBox, { x: 20, y: 18, width: 286, text: "Diablo Smooth PaceRing & Donut", size: 14, weight: 700, color: N.textPrimary });
  b.paceRing(dBox, N, { x: 26, y: 64, size: 96, ratio: 0.33, color: N.amber, valText: "33%", subText: "terpakai" });
  b.intentDonut(dBox, N, {
    x: 158,
    y: 52,
    size: 134,
    centerVal: "Rp 2.18jt",
    centerSub: "Total",
    segments: [
      { ratio: 0.54, color: N.tone1 },
      { ratio: 0.22, color: N.tone2 },
      { ratio: 0.18, color: N.tone3 },
      { ratio: 0.06, color: N.tone4 },
    ],
  });
  b.pill(dBox, { x: 20, y: 216, width: 68, height: 24, label: "NEED", bg: N.elevated, color: N.textSecondary, size: 10 });
  b.pill(dBox, { x: 96, y: 216, width: 68, height: 24, label: "WANT", bg: N.elevated, color: N.textSecondary, size: 10 });
  b.pill(dBox, { x: 172, y: 216, width: 68, height: 24, label: "ASSET", bg: N.elevated, color: N.textSecondary, size: 10 });
  b.pill(dBox, { x: 248, y: 216, width: 62, height: 24, label: "GIFT", bg: N.elevated, color: N.textSecondary, size: 10 });
  b.text(dBox, { x: 20, y: 258, width: 286, text: "Boleh Dipakai Hari Ini: Rp 68.500\nSmooth Minimalist · Live Diablo Parity.", size: 12, weight: 500, color: N.textMuted, lineHeight: "150%" });

  // Dicoding Code + Catatan + Mini-Ciel showcase
  const cShow = b.frame(bot, { name: "DicodingPrim", x: 612, y: 74, width: 704, height: 340, fill: N.inset, stroke: N.borderSubtle, radius: 22 });
  b.text(cShow, { x: 24, y: 18, width: 650, text: "Dicoding Classroom Primitives (Code + Catatan + Floating Mini-Ciel)", size: 14, weight: 700, color: N.textPrimary });
  b.codeBlockNumbered(cShow, {
    x: 24,
    y: 54,
    width: 656,
    lines: [
      { text: "const element = { type: 'h1', props: { children: 'Ciel × Mimikyu' } };" },
      { text: "render(element);" },
    ],
  });
  b.catatanCallout(cShow, N, {
    x: 24,
    y: 160,
    width: 500,
    title: "Catatan:",
    body: "Garis vertikal tipis aksen kuning Mimikyu + Mini-Ciel pojok kanan bawah siap jelasin & tempel ke Saku Catatan .md (Split Kanan / Bawah).",
  });
  b.floatingMiniCiel(cShow, N, { x: 604, y: 236, label: "Mini-Ciel" });
}

export function buildFinanceAndRestPages(b) {
  // Page 7: Finance Beranda & Riwayat (Live Diablo Smooth)
  b.addPage("07 · Finance: Beranda & Riwayat", "#0D0C10");
  buildFinanceBerandaDiablo(b, TOKENS.night, { name: "23_Finance_Beranda_LiveDiablo", x: 0, y: 0 });
  buildFinanceRiwayatDiablo(b, TOKENS.night, { name: "24_Finance_Riwayat_LiveDiablo", x: 1540, y: 0 });

  // Page 8: Finance Tabungan, Laporan & Atur (Live Diablo Smooth)
  b.addPage("08 · Finance: Tabungan, Laporan & Atur", "#0D0C10");
  buildFinanceTabunganDiablo(b, TOKENS.night, { name: "25_Finance_Tabungan_LiveDiablo", x: 0, y: 0 });
  buildFinanceLaporanDiablo(b, TOKENS.night, { name: "26_Finance_Laporan_LiveDiablo", x: 1540, y: 0 });
  buildFinanceAturDiablo(b, TOKENS.night, { name: "27_Finance_Atur_LiveDiablo", x: 3080, y: 0 });

  // Page 9: Settings & Integrations (Hobby removed)
  b.addPage("09 · Settings & Integrations", "#0D0C10");
  buildSettingsPage(b, TOKENS.night, { name: "28_Settings_Mimikyu", x: 0, y: 0 });

  // Page 10: Mobile PWA Full Flow (7 screens x 390px — Sleep Call removed)
  b.addPage("10 · Mobile PWA Full Flow (390px)", "#0D0C10");
  buildMobileLogin(b, TOKENS.night, { name: "29_Mobile_Login_Telegram", x: 0 });
  buildMobileHome(b, TOKENS.night, { name: "30_Mobile_Home_Mimikyu", x: 440 });
  buildMobileChatRoom(b, TOKENS.night, { name: "31_Mobile_Chat_Room", x: 880 });
  buildMobileCalorieDial(b, TOKENS.morning, { name: "32_Mobile_Calorie_Dial", x: 1320 });
  buildMobileFinanceDiablo(b, TOKENS.night, { name: "33_Mobile_Finance_Diablo", x: 1760 });
  buildMobileKanban(b, TOKENS.night, { name: "34_Mobile_Kanban", x: 2200 });
  buildMobileLearnDicoding(b, TOKENS.night, { name: "35_Mobile_Learn_Article", x: 2640 });

  // Page 11: Mimikyu Design System & Motion Spec
  b.addPage("11 · Mimikyu Design System & Motion Spec", "#0D0C10");
  buildDesignSystemMimikyuV6(b);
}
