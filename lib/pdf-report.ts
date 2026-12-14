import {
  formatRupiah,
  toWibParts,
  type DiabloWallet,
  type MidMonthAuditReport,
} from "./finance.ts";

const PAGE_W = 595.28; // A4 portrait pt
const PAGE_H = 841.89;
const MARGIN_X = 36;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const TOP_Y = 34;
const BOTTOM_Y = PAGE_H - 40;

type Rgb = [number, number, number];
type PdfFont = "F1" | "F2" | "F3";

function safePdfText(input: unknown): string {
  return String(input ?? "")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2192/g, "->")
    .replace(/\u2022/g, "-")
    .replace(/\u2212/g, "-")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function pdfEscape(str: unknown): string {
  return safePdfText(str)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function truncateText(text: unknown, maxChars: number): string {
  const s = safePdfText(text);
  return s.length > maxChars ? `${s.slice(0, maxChars - 3)}...` : s;
}

function estTextWidth(text: unknown, size: number, font: PdfFont): number {
  const len = safePdfText(text).length;
  if (font === "F3") return len * size * 0.6;
  const factor = font === "F2" ? 0.54 : 0.5;
  return len * size * factor;
}

/**
 * Bangun file PDF A4 yang ringkas dan bersih untuk Mid-Month Audit Report (Tgl 14).
 */
export function buildMidMonthAuditPdf(
  audit: MidMonthAuditReport,
  profile: {
    ownerName?: string;
    telegramName?: string;
    wallets?: DiabloWallet[];
  } = {}
): Buffer {
  const pages: string[] = [];
  let ops: string[] = [];
  let y = TOP_Y;

  const ownerName = safePdfText(profile?.ownerName || profile?.telegramName || "Alfin");
  const wibNow = toWibParts(new Date());
  const generatedLabel = `${String(wibNow.date).padStart(2, "0")}/${String(wibNow.month + 1).padStart(2, "0")}/${wibNow.year} ${String(wibNow.hour).padStart(2, "0")}:${String(wibNow.minute).padStart(2, "0")} WIB`;

  const pushPage = () => {
    if (ops.length > 0) pages.push(ops.join("\n"));
    ops = [];
    y = TOP_Y;
  };

  const fillRect = (x: number, yTop: number, w: number, h: number, rgb: Rgb) => {
    const py = PAGE_H - yTop - h;
    ops.push(`${rgb[0]} ${rgb[1]} ${rgb[2]} rg ${x.toFixed(2)} ${py.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  };

  const strokeRect = (x: number, yTop: number, w: number, h: number, rgb: Rgb, lw = 0.6) => {
    const py = PAGE_H - yTop - h;
    ops.push(`${lw} w ${rgb[0]} ${rgb[1]} ${rgb[2]} RG ${x.toFixed(2)} ${py.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
  };

  const drawLine = (x1: number, yTop1: number, x2: number, yTop2: number, rgb: Rgb = [0.87, 0.9, 0.94], lw = 0.5) => {
    const py1 = PAGE_H - yTop1;
    const py2 = PAGE_H - yTop2;
    ops.push(`${lw} w ${rgb[0]} ${rgb[1]} ${rgb[2]} RG ${x1.toFixed(2)} ${py1.toFixed(2)} m ${x2.toFixed(2)} ${py2.toFixed(2)} l S`);
  };

  const drawText = (
    x: number,
    yTop: number,
    text: string,
    {
      font = "F1",
      size = 9,
      color = [0.11, 0.15, 0.22],
      align = "left",
    }: { font?: PdfFont; size?: number; color?: Rgb; align?: "left" | "right" } = {}
  ) => {
    const safe = pdfEscape(text);
    let drawX = x;
    if (align === "right") {
      drawX = x - estTextWidth(text, size, font);
    }
    const py = PAGE_H - yTop - size * 0.82;
    ops.push(`BT /${font} ${size} Tf ${color[0]} ${color[1]} ${color[2]} rg 1 0 0 1 ${drawX.toFixed(2)} ${py.toFixed(2)} Tm (${safe}) Tj ET`);
  };

  const drawBullet = (x: number, yTop: number, rgb: Rgb) => {
    fillRect(x, yTop + 3.2, 4.2, 4.2, rgb);
  };

  const ensureSpace = (neededH: number) => {
    if (y + neededH <= BOTTOM_Y) return;
    pushPage();
    fillRect(MARGIN_X, y, CONTENT_W, 22, [0.09, 0.13, 0.18]);
    drawText(MARGIN_X + 10, y + 6, `MID-MONTH AUDIT - ${audit.period.shortLabel}`, {
      font: "F2",
      size: 8.5,
      color: [0.96, 0.98, 1],
    });
    drawText(MARGIN_X + CONTENT_W - 10, y + 6, ownerName, {
      font: "F1",
      size: 8.5,
      color: [0.74, 0.82, 0.9],
      align: "right",
    });
    y += 32;
  };

  const drawSection = (title: string, rightNote = "") => {
    ensureSpace(24);
    fillRect(MARGIN_X, y + 2, 3, 12, [0.16, 0.47, 0.77]);
    drawText(MARGIN_X + 9, y + 2, title, { font: "F2", size: 10.5, color: [0.09, 0.13, 0.18] });
    if (rightNote) {
      drawText(MARGIN_X + CONTENT_W, y + 3, rightNote, { font: "F1", size: 8, color: [0.42, 0.49, 0.57], align: "right" });
    }
    y += 17;
    drawLine(MARGIN_X, y, MARGIN_X + CONTENT_W, y, [0.85, 0.89, 0.93], 0.6);
    y += 7;
  };

  const C_NAVY: Rgb = [0.09, 0.13, 0.18];
  const C_DARK: Rgb = [0.12, 0.17, 0.24];
  const C_MUTED: Rgb = [0.42, 0.49, 0.57];
  const C_BLUE: Rgb = [0.16, 0.47, 0.77];
  const C_GREEN: Rgb = [0.08, 0.5, 0.24];
  const C_RED: Rgb = [0.78, 0.16, 0.16];
  const C_AMBER: Rgb = [0.7, 0.4, 0.04];
  const C_BG: Rgb = [0.96, 0.97, 0.99];
  const C_BORDER: Rgb = [0.85, 0.89, 0.93];

  // 1. HEADER
  fillRect(MARGIN_X, y, CONTENT_W, 50, C_NAVY);
  drawText(MARGIN_X + 14, y + 10, "MID-MONTH FINANCIAL AUDIT", { font: "F2", size: 13, color: [0.98, 0.99, 1] });
  drawText(
    MARGIN_X + 14,
    y + 28,
    `${audit.period.shortLabel} (${audit.period.rangeLabel})  |  Hari ${audit.pacing.daysElapsed}/${audit.pacing.totalDays}  |  Sisa ${audit.pacing.daysRemaining} hari ke gajian`,
    { font: "F1", size: 8.2, color: [0.76, 0.84, 0.92] }
  );
  drawText(MARGIN_X + CONTENT_W - 14, y + 11, ownerName, { font: "F2", size: 9, color: [0.96, 0.98, 1], align: "right" });
  drawText(MARGIN_X + CONTENT_W - 14, y + 28, generatedLabel, { font: "F1", size: 7.8, color: [0.74, 0.82, 0.9], align: "right" });
  y += 60;

  // 2. KPI GRID (4 cards)
  const gap = 8;
  const cw = (CONTENT_W - gap * 3) / 4;
  const ch = 44;
  const kpis: Array<{ label: string; value: string; sub: string; color: Rgb }> = [
    { label: "Pemasukan", value: `+${formatRupiah(audit.summary.totalIncome)}`, sub: `${audit.summary.incomeCount} transaksi`, color: C_GREEN },
    { label: "Pengeluaran", value: formatRupiah(audit.summary.totalExpense), sub: `${formatRupiah(audit.pacing.avgDailyCycle)}/hari`, color: C_DARK },
    { label: "Dana Harian Bersih", value: formatRupiah(audit.wallets.dailyNet), sub: `Jatah ${formatRupiah(audit.pacing.safeDailyFromTomorrow)}/hr`, color: audit.wallets.dailyNet >= 0 ? C_GREEN : C_RED },
    { label: "Likuid Bersih", value: formatRupiah(audit.wallets.liquidTotal), sub: `Aset total ${formatRupiah(audit.wallets.netWorthTotal)}`, color: C_BLUE },
  ];
  kpis.forEach((k, idx) => {
    const cx = MARGIN_X + idx * (cw + gap);
    fillRect(cx, y, cw, ch, C_BG);
    strokeRect(cx, y, cw, ch, C_BORDER, 0.5);
    fillRect(cx, y, cw, 2.2, k.color);
    drawText(cx + 8, y + 6, k.label, { font: "F1", size: 7.6, color: C_MUTED });
    drawText(cx + 8, y + 17, k.value, { font: "F3", size: 9.2, color: k.color });
    drawText(cx + 8, y + 31, k.sub, { font: "F1", size: 7.2, color: C_MUTED });
  });
  y += ch + 14;

  // 3. SALDO & DAFTAR UTANG/PIUTANG (List bersih tanpa [UTANG])
  drawSection("Saldo & Kewajiban", `Likuid pasca utang: ${formatRupiah(audit.obligations.liquidNetAfterDebts)}`);
  const wallets = profile?.wallets || [];
  const colMid = MARGIN_X + CONTENT_W / 2 + 8;
  const leftW = CONTENT_W / 2 - 8;

  const activeWallets = wallets.filter((w) => w.balance !== 0 || w.role === "daily" || w.role === "credit");
  const ob = audit.obligations;
  const rightRows: Array<{ dot: Rgb; label: string; val: string; valColor: Rgb }> = [];
  for (const d of ob.openUtang || []) {
    rightRows.push({
      dot: C_RED,
      label: `Utang ke ${d.person}${d.note ? ` (${truncateText(d.note, 22)})` : ""}`,
      val: d.amount === null ? "?" : formatRupiah(d.amount),
      valColor: C_RED,
    });
  }
  for (const d of ob.openPiutang || []) {
    rightRows.push({
      dot: C_GREEN,
      label: `Piutang ${d.person}${d.note ? ` (${truncateText(d.note, 22)})` : ""}`,
      val: d.amount === null ? "?" : formatRupiah(d.amount),
      valColor: C_GREEN,
    });
  }
  if ((ob.openUtang || []).length === 0 && (ob.openPiutang || []).length === 0) {
    rightRows.push({ dot: C_GREEN, label: "Utang & Piutang bersih", val: "Rp 0", valColor: C_GREEN });
  }
  if (audit.wallets.creditDebtTotal > 0) {
    rightRows.push({ dot: C_RED, label: "Tagihan SPayLater berjalan", val: formatRupiah(audit.wallets.creditDebtTotal), valColor: C_RED });
  } else {
    rightRows.push({ dot: C_GREEN, label: "SPayLater lunas", val: "Rp 0", valColor: C_GREEN });
  }
  if ((ob.unpaidBills || []).length > 0) {
    rightRows.push({
      dot: C_AMBER,
      label: `Tagihan belum jatuh tempo: ${ob.unpaidBills.map((b) => b.name.split("(")[0].trim()).join(", ")}`,
      val: formatRupiah(ob.unpaidBills.reduce((a, b) => a + b.amount, 0)),
      valColor: C_AMBER,
    });
  }

  const maxListRows = Math.max(activeWallets.length, rightRows.length);
  ensureSpace(maxListRows * 14 + 20);
  drawText(MARGIN_X + 2, y, "Rincian Dompet", { font: "F2", size: 8.5, color: C_MUTED });
  drawText(colMid, y, "Daftar Utang, Piutang & Tagihan", { font: "F2", size: 8.5, color: C_MUTED });
  y += 14;

  for (let i = 0; i < maxListRows; i++) {
    const wItem = activeWallets[i];
    const rItem = rightRows[i];
    if (wItem) {
      const dotCol = wItem.balance < 0 ? C_RED : wItem.role === "emergency" ? C_BLUE : C_GREEN;
      drawBullet(MARGIN_X + 2, y, dotCol);
      drawText(MARGIN_X + 11, y, truncateText(wItem.name, 26), { font: "F1", size: 8.2, color: C_DARK });
      drawText(MARGIN_X + leftW, y, formatRupiah(wItem.balance), {
        font: "F3",
        size: 8.2,
        color: wItem.balance < 0 ? C_RED : C_DARK,
        align: "right",
      });
    }
    if (rItem) {
      drawBullet(colMid, y, rItem.dot);
      drawText(colMid + 9, y, truncateText(rItem.label, 34), { font: "F1", size: 8.2, color: C_DARK });
      drawText(MARGIN_X + CONTENT_W, y, rItem.val, { font: "F3", size: 8.2, color: rItem.valColor, align: "right" });
    }
    y += 13.5;
  }
  y += 8;

  // 4. BANDING BULAN LALU (25-14 vs 25-14 + Rata-rata Makan)
  const cmp = audit.prevCycleComparison;
  if (cmp?.hasPrevData) {
    drawSection("Banding Bulan Lalu (Konteks Tgl 25 - 14)", `${audit.period.shortLabel} vs ${cmp.prevWindowRangeLabel}`);
    const mk = cmp.makan;
    ensureSpace(44 + cmp.rows.length * 14);
    const makanBg: Rgb = mk.isAbovePrevAvg ? [1.0, 0.96, 0.93] : [0.94, 0.99, 0.95];
    const makanBd: Rgb = mk.isAbovePrevAvg ? [0.9, 0.72, 0.5] : [0.65, 0.85, 0.7];
    fillRect(MARGIN_X, y, CONTENT_W, 30, makanBg);
    strokeRect(MARGIN_X, y, CONTENT_W, 30, makanBd, 0.6);
    const makanHeadline = mk.isAbovePrevAvg
      ? `Makan Pokok di atas rata-rata bulan lalu (+${mk.diffFullAvgPct}%/hari)`
      : `Makan Pokok masih aman di bawah rata-rata bulan lalu (${mk.diffFullAvgPct}%/hari)`;
    drawText(MARGIN_X + 9, y + 6, makanHeadline, {
      font: "F2",
      size: 8.6,
      color: mk.isAbovePrevAvg ? C_AMBER : C_GREEN,
    });
    drawText(
      MARGIN_X + 9,
      y + 18,
      `Siklus ini: ${formatRupiah(mk.currentTotal)} (${formatRupiah(mk.currentDailyAvg)}/hr)  |  25-14 bln lalu: ${formatRupiah(mk.prevWindowTotal)} (${mk.diffWinPct >= 0 ? "+" : ""}${mk.diffWinPct}%)  |  Rata-rata bln lalu: ${formatRupiah(mk.prevFullDailyAvg)}/hr`,
      { font: "F1", size: 7.9, color: C_DARK }
    );
    y += 37;

    fillRect(MARGIN_X, y, CONTENT_W, 15, [0.93, 0.95, 0.97]);
    drawText(MARGIN_X + 6, y + 3, "Pos", { font: "F2", size: 7.8, color: C_MUTED });
    drawText(MARGIN_X + 245, y + 3, "Siklus Ini", { font: "F2", size: 7.8, color: C_MUTED, align: "right" });
    drawText(MARGIN_X + 345, y + 3, "Bln Lalu (25-14)", { font: "F2", size: 7.8, color: C_MUTED, align: "right" });
    drawText(MARGIN_X + 430, y + 3, "Selisih", { font: "F2", size: 7.8, color: C_MUTED, align: "right" });
    drawText(MARGIN_X + CONTENT_W - 6, y + 3, "Full Bln Lalu", { font: "F2", size: 7.8, color: C_MUTED, align: "right" });
    y += 16;

    for (const row of cmp.rows) {
      const diffSign = row.diffWindow > 0 ? "+" : "";
      const diffCol = row.diffWindow > 0 ? C_RED : row.diffWindow < 0 ? C_GREEN : C_MUTED;
      drawText(MARGIN_X + 6, y + 2, row.label, { font: "F1", size: 8.2, color: C_DARK });
      drawText(MARGIN_X + 245, y + 2, formatRupiah(row.current), { font: "F3", size: 8.2, color: C_DARK, align: "right" });
      drawText(MARGIN_X + 345, y + 2, formatRupiah(row.prevWindow), { font: "F3", size: 8.2, color: C_MUTED, align: "right" });
      drawText(MARGIN_X + 430, y + 2, `${diffSign}${row.diffWindowPct}%`, { font: "F3", size: 8.2, color: diffCol, align: "right" });
      drawText(MARGIN_X + CONTENT_W - 6, y + 2, formatRupiah(row.prevFull), { font: "F3", size: 8.2, color: C_MUTED, align: "right" });
      y += 14;
    }
    y += 8;
  }

  // 5. TOP PENGELUARAN: TERMAHAL vs PALING REPETITIF (+ KOPI & ROKOK)
  drawSection("Top Pengeluaran (Termahal & Paling Repetitif)");
  const topExp = audit.topExpenses.slice(0, 5);
  const topRep = (audit.mostRepetitive || []).slice(0, 5);
  const k = audit.kopiAudit;
  const rk = audit.rokokAudit;
  const maxTopRows = Math.max(topExp.length, topRep.length);
  ensureSpace(maxTopRows * 14 + 44);

  drawText(MARGIN_X + 2, y, "Paling Mahal", { font: "F2", size: 8.5, color: C_MUTED });
  drawText(colMid, y, "Paling Repetitif (Frekuensi & Porsi)", { font: "F2", size: 8.5, color: C_MUTED });
  y += 14;

  for (let i = 0; i < maxTopRows; i++) {
    const exp = topExp[i];
    const rep = topRep[i];
    if (exp) {
      drawText(MARGIN_X + 2, y, `${i + 1}. ${truncateText(exp.item, 24)} (${exp.walletName || "-"})`, { font: "F1", size: 8.1, color: C_DARK });
      drawText(MARGIN_X + leftW, y, formatRupiah(exp.amount), { font: "F3", size: 8.1, color: C_DARK, align: "right" });
    }
    if (rep) {
      drawText(colMid, y, `${i + 1}. ${truncateText(rep.label, 18)} (${rep.count}x · ${rep.percentOfExpense}%)`, { font: "F1", size: 8.1, color: C_DARK });
      drawText(MARGIN_X + CONTENT_W, y, formatRupiah(rep.total), { font: "F3", size: 8.1, color: C_DARK, align: "right" });
    }
    y += 13.5;
  }

  y += 4;
  fillRect(MARGIN_X, y, CONTENT_W, 24, C_BG);
  strokeRect(MARGIN_X, y, CONTENT_W, 24, C_BORDER, 0.5);
  drawText(
    MARGIN_X + 9,
    y + 7,
    `Sorotan Kebiasaan:  Kopi ${k.count}x = ${formatRupiah(k.total)} (${k.percentOfExpense}% total | ${k.percentOfWants}% WANT)   |   Rokok ${rk.count}x = ${formatRupiah(rk.total)} (${rk.percentOfExpense}% total | proyeksi ${formatRupiah(rk.projectedCycleTotal)}/bln)`,
    { font: "F1", size: 8, color: C_DARK }
  );
  y += 32;

  // 6. SIMULASI HEMAT SIMPEL
  const ws = audit.wantSimulation;
  drawSection("Simulasi Hemat WANT (Ringkas)", `Total WANT: ${formatRupiah(ws.currentWantsTotal)} (${ws.wantsPercent}%)`);
  ensureSpace(ws.scenarios.length * 16 + 24);
  for (const sc of ws.scenarios) {
    drawBullet(MARGIN_X + 2, y, C_GREEN);
    drawText(MARGIN_X + 12, y, sc.label, { font: "F2", size: 8.3, color: C_DARK });
    drawText(
      MARGIN_X + CONTENT_W,
      y,
      `Hemat s/d kini ${formatRupiah(sc.savedSoFar)}   |   Proyeksi hemat ${formatRupiah(sc.savedFullCycle)}/bln`,
      { font: "F3", size: 8.1, color: C_GREEN, align: "right" }
    );
    y += 14.5;
  }

  // 7. ANOMALI DUPLIKAT (Hanya tampil jika ada)
  if (audit.integrity.possibleDuplicates.length > 0) {
    y += 4;
    ensureSpace(24 + audit.integrity.possibleDuplicates.length * 13);
    const boxH = 18 + audit.integrity.possibleDuplicates.length * 12.5;
    fillRect(MARGIN_X, y, CONTENT_W, boxH, [1.0, 0.95, 0.95]);
    strokeRect(MARGIN_X, y, CONTENT_W, boxH, [0.88, 0.58, 0.58], 0.6);
    drawText(MARGIN_X + 9, y + 5, `Anomali Duplikat Terdeteksi (selisih ${formatRupiah(audit.integrity.duplicateExtraTotal)}):`, {
      font: "F2",
      size: 8.2,
      color: C_RED,
    });
    let dy = y + 17;
    for (const d of audit.integrity.possibleDuplicates) {
      const hourNote = d.sameHour ? ` (jam sama ${d.hourLabel})` : "";
      drawText(MARGIN_X + 12, dy, `- ${d.item} ${formatRupiah(d.amount)} tercatat ${d.count}x pada ${d.dateLabel}${hourNote}`, {
        font: "F1",
        size: 8,
        color: C_DARK,
      });
      dy += 12.5;
    }
    y += boxH + 6;
  }

  pushPage();

  const objects: string[] = [];
  const addObj = (body: string) => {
    objects.push(body);
    return objects.length;
  };

  const fontF1 = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const fontF2 = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");
  const fontF3 = addObj("<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>");

  const pageIds: number[] = [];
  const pagesPlaceholderIdx = objects.length + 1;
  objects.push("");

  const totalPages = pages.length;
  pages.forEach((streamBody, idx) => {
    const footer =
      `BT /F1 7.5 Tf 0.45 0.50 0.57 rg 1 0 0 1 ${MARGIN_X} 20 Tm (${pdfEscape(`Diablo x Ciel | Mid-Month Audit ${audit.period.shortLabel}`)}) Tj ET\n` +
      `BT /F1 7.5 Tf 0.45 0.50 0.57 rg 1 0 0 1 ${(PAGE_W - MARGIN_X - 42).toFixed(2)} 20 Tm (${pdfEscape(`Hal ${idx + 1}/${totalPages}`)}) Tj ET\n`;
    const fullStream = `${streamBody}\n${footer}`;
    const contentId = addObj(`<< /Length ${Buffer.byteLength(fullStream, "latin1")} >>\nstream\n${fullStream}\nendstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesPlaceholderIdx} 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 ${fontF1} 0 R /F2 ${fontF2} 0 R /F3 ${fontF3} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  });

  objects[pagesPlaceholderIdx - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;
  const catalogId = addObj(`<< /Type /Catalog /Pages ${pagesPlaceholderIdx} 0 R >>`);

  let out = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
  const offsets: number[] = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(Buffer.byteLength(out, "latin1"));
    out += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefPos = Buffer.byteLength(out, "latin1");
  out += `xref\n0 ${objects.length + 1}\n`;
  out += "0000000000 65535 f \n";
  for (let i = 1; i <= objects.length; i++) {
    out += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;

  return Buffer.from(out, "latin1");
}
