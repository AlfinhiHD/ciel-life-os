import { ASSETS, TOKENS } from "./fig-core.mjs";

/* ============================================================================
 * PAGE 1: AUTH, DEMO & ONBOARDING (4 SCREENS)
 * ========================================================================== */
function buildLoginScreen(b, t, { name, x, y }) {
  const root = b.createRootFrame({ name, x, y, width: 1440, height: 960, fill: t.canvas });

  // Left: Ciel Brand & Feature Context Column (x: 112..600)
  const heroBox = b.softCard(root, t, { name: "LoginBrandStage", x: 112, y: 96, width: 516, height: 768, fill: t.stageBg, radius: 30 });
  b.image(heroBox, { assetPath: ASSETS.stageTwilight, name: "LoginCielImg", x: 0, y: 0, width: 516, height: 688 });
  const ov = b.frame(heroBox, { name: "LoginOverlay", x: 24, y: 516, width: 468, height: 228, fill: t.surface, stroke: t.borderDefault, radius: 24, opacity: 0.96 });
  b.pill(ov, { x: 20, y: 18, width: 196, height: 26, label: "Pokemon Mimikyu Palette", bg: t.amberTint, border: t.amberBorder, color: t.amber, size: 10 });
  b.text(ov, { x: 20, y: 54, width: 428, text: "Ciel Life OS + Diablo Finance", size: 22, weight: 700, color: t.textPrimary });
  b.text(ov, { x: 20, y: 88, width: 428, text: "Satu asisten personal yang nyambung ke Telegram Ciel HQ, kalori TKPI Indonesia, kontrol rokok & sholat, Learn Studio ala Dicoding, plus Diablo Finance yang udah live.", size: 13, weight: 400, color: t.textSecondary, lineHeight: "155%" });
  b.statusPill(ov, t, { x: 20, y: 180, width: 134, height: 26, label: "Zero Password", dotColor: t.sage });
  b.statusPill(ov, t, { x: 164, y: 180, width: 138, height: 26, label: "2-Way Sync Bot", dotColor: t.amber });
  b.statusPill(ov, t, { x: 312, y: 180, width: 134, height: 26, label: "Portfolio Demo", dotColor: t.textMuted });

  // Right: Exact Diablo-Faithful Passwordless Telegram Login Card (x: 684..1328)
  const card = b.softCard(root, t, { name: "LoginAuthCard", x: 684, y: 96, width: 644, height: 768, radius: 30 });
  b.avatar(card, t, 286, 36, 72, t.amber);
  b.text(card, { x: 40, y: 120, width: 564, text: "Masuk ke Ciel Life OS", size: 26, weight: 700, color: t.textPrimary, align: "center" });
  b.text(card, { x: 40, y: 156, width: 564, text: "Autentikasi terhubung langsung ke bot Telegram — aman, cepat, tanpa kata sandi.", size: 13, weight: 400, color: t.textMuted, align: "center" });

  // 3-step vertical timeline guide matching diablo/app/login/page.jsx
  const stepsBox = b.frame(card, { name: "StepGuide", x: 52, y: 206, width: 540, height: 256, fill: t.inset, stroke: t.borderSubtle, radius: 22 });
  b.rect(stepsBox, { name: "GuideRail", x: 40, y: 36, width: 2, height: 182, fill: t.borderDefault });

  const steps = [
    { n: "1", title: "Buka bot Telegram @CielBot", desc: "Atau klik tombol hijau/emas di bawah untuk langsung masuk ke chat pribadi." },
    { n: "2", title: "Kirim perintah /login", desc: "Bot membuatkan Magic Link sekali pakai + kode token 6 digit (berlaku 10 mnt)." },
    { n: "3", title: "Klik tautan untuk langsung masuk Dashboard", desc: "Sesi tersimpan aman di cookie HTTPS & langsung sinkron ke Private Group Ciel HQ." },
  ];
  steps.forEach((st, i) => {
    const sy = 24 + i * 76;
    const cir = b.frame(stepsBox, { name: `StepNum_${i}`, x: 25, y: sy, width: 32, height: 32, fill: t.surface, stroke: t.amber, strokeWeight: 1.5, radius: 16 });
    b.text(cir, { x: 0, y: 7, width: 32, text: st.n, size: 13, weight: 700, color: t.amber, mono: true, align: "center" });
    b.text(stepsBox, { x: 74, y: sy - 2, width: 444, text: st.title, size: 14, weight: 700, color: t.textPrimary });
    b.text(stepsBox, { x: 74, y: sy + 20, width: 444, text: st.desc, size: 12, weight: 400, color: t.textMuted, lineHeight: "140%" });
  });

  b.button(card, { x: 52, y: 486, width: 540, height: 48, label: "Buka @CielBot di Telegram ->", bg: t.amber, color: t.amberInk, size: 14, radius: 24 });

  // Manual token fallback input (matching diablo/app/login showManual state)
  b.text(card, { x: 52, y: 556, width: 300, text: "Punya token login manual?", size: 12, weight: 600, color: t.textMuted });
  const tokRow = b.frame(card, { name: "ManualTok", x: 52, y: 582, width: 540, height: 48, fill: t.inset, stroke: t.borderDefault, radius: 14 });
  b.text(tokRow, { x: 16, y: 15, width: 360, text: "ciel_auth_94f2a8c1••••••••••••••••••", size: 12.5, weight: 500, color: t.textSecondary, mono: true });
  b.button(tokRow, { x: 406, y: 6, width: 126, height: 36, label: "Verifikasi", bg: t.elevated, border: t.borderDefault, color: t.textPrimary, size: 12, radius: 10 });

  // Portfolio Live Demo Button
  const demoBar = b.frame(card, { name: "PortfolioDemoBox", x: 52, y: 656, width: 540, height: 74, fill: t.inset, stroke: t.borderDefault, radius: 18 });
  b.text(demoBar, { x: 18, y: 14, width: 310, text: "Lihat Portfolio Tanpa Daftar?", size: 13.5, weight: 700, color: t.textPrimary });
  b.text(demoBar, { x: 18, y: 38, width: 320, text: "Jelajahi semua fitur dengan data contoh read-only.", size: 11.5, weight: 400, color: t.textMuted });
  b.button(demoBar, { x: 364, y: 18, width: 158, height: 38, label: "Try Live Demo", bg: t.elevated, border: t.amberBorder, color: t.amber, size: 12, radius: 19 });
}

function buildOnboardingBody(b, t, { name, x, y }) {
  const root = b.createRootFrame({ name, x, y, width: 1440, height: 960, fill: t.canvas });
  b.floatingRail(root, t, "health");

  b.text(root, { x: 112, y: 26, width: 460, text: "Onboarding · Step 1 dari 3", size: 26, weight: 700, color: t.textPrimary });
  b.text(root, { x: 112, y: 58, width: 820, text: "Antropometri & Kebutuhan Nutrisi Berbasis Fakta (Mifflin-St Jeor + WHO Asia-Pasifik + ISSN)", size: 12.5, weight: 400, color: t.textMuted });
  b.progressBar(root, t, { x: 1116, y: 40, width: 300, height: 10, ratio: 0.34, fillColor: t.amber });

  // Left Form Card (x: 112, w: 760, h: 836)
  const form = b.softCard(root, t, { name: "OnboardBodyForm", x: 112, y: 98, width: 760, height: 836, radius: 28 });
  b.text(form, { x: 28, y: 24, width: 420, text: "1. Data Tubuh & Lingkar Viseral", size: 18, weight: 700, color: t.textPrimary });
  [
    { l: "Nama Panggilan", v: "Alfin" },
    { l: "Usia & Jenis Kelamin", v: "25 th · Laki-laki" },
    { l: "Tinggi Badan (cm)", v: "172 cm" },
    { l: "Berat Badan Saat Ini (kg)", v: "71.4 kg" },
    { l: "Lingkar Perut (Pusar · WHO <90cm)", v: "86 cm" },
    { l: "Lingkar Leher (Opsional Body Fat %)", v: "37 cm" },
  ].forEach((fld, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const bx = b.frame(form, { name: `Fld_${i}`, x: 28 + col * 362, y: 70 + row * 86, width: 342, height: 70, fill: t.inset, stroke: t.borderDefault, radius: 16 });
    b.text(bx, { x: 14, y: 10, width: 314, text: fld.l, size: 11, weight: 600, color: t.textMuted });
    b.text(bx, { x: 14, y: 34, width: 314, text: fld.v, size: 15, weight: 700, color: t.textPrimary, mono: true });
  });

  // NEAT vs Exercise separation
  b.text(form, { x: 28, y: 344, width: 520, text: "2. Aktivitas Harian (NEAT) — Dipisah dari Sesi Olahraga", size: 16, weight: 700, color: t.textPrimary });
  [
    { k: "Sedentari (Kerja Laptop)", s: "x1.2 NEAT · Olahraga dihitung terpisah", act: true },
    { k: "Ringan (Banyak Jalan)", s: "x1.35 NEAT · 6.000-8.000 langkah/hari", act: false },
    { k: "Aktif (Fisik Lapangan)", s: "x1.5 NEAT · Non-desk job", act: false },
  ].forEach((na, i) => {
    const bx = b.frame(form, { name: `Neat_${i}`, x: 28 + i * 238, y: 382, width: 226, height: 84, fill: na.act ? t.amberTint : t.inset, stroke: na.act ? t.amber : t.borderSubtle, radius: 16 });
    b.text(bx, { x: 14, y: 14, width: 198, text: na.k, size: 12.5, weight: 700, color: na.act ? t.amber : t.textPrimary });
    b.text(bx, { x: 14, y: 40, width: 198, text: na.s, size: 10.5, weight: 400, color: t.textMuted, lineHeight: "140%" });
  });

  // Goal Selection
  b.text(form, { x: 28, y: 492, width: 520, text: "3. Target Laju Komposisi Tubuh (Konsensus Klinis)", size: 16, weight: 700, color: t.textPrimary });
  [
    { g: "Safe Cut (-400 kcal/hr)", d: "Turun 0.35 - 0.5 kg/minggu · Aman otot", act: true },
    { g: "Body Recomp (-150 kcal)", d: "Lemak turun pelan + massa otot naik", act: false },
    { g: "Lean Bulk (+250 kcal)", d: "Surplus terkontrol saat rutin beban", act: false },
  ].forEach((gl, i) => {
    const bx = b.frame(form, { name: `Goal_${i}`, x: 28 + i * 238, y: 530, width: 226, height: 84, fill: gl.act ? t.amberTint : t.inset, stroke: gl.act ? t.amber : t.borderSubtle, radius: 16 });
    b.text(bx, { x: 14, y: 14, width: 198, text: gl.g, size: 12.5, weight: 700, color: gl.act ? t.amber : t.textPrimary });
    b.text(bx, { x: 14, y: 40, width: 198, text: gl.d, size: 10.5, weight: 400, color: t.textMuted, lineHeight: "140%" });
  });

  b.text(form, { x: 28, y: 642, width: 700, text: "Catatan: Rumus awal 100% deterministik (0 Token AI). Di minggu ke-3 Ciel mengkalibrasi TDEE otomatis dari tren rata-rata berat badan 7 hari.", size: 12, weight: 400, color: t.textMuted, lineHeight: "150%" });
  b.button(form, { x: 28, y: 760, width: 156, height: 44, label: "<- Login", bg: t.elevated, border: t.borderDefault, color: t.textPrimary, radius: 22 });
  b.button(form, { x: 486, y: 760, width: 246, height: 44, label: "Simpan & Lanjut Step 2 ->", bg: t.amber, color: t.amberInk, radius: 22 });

  // Right Live Clinical Formula Output Preview (x: 892, w: 524, h: 836)
  const prev = b.softCard(root, t, { name: "ClinicalResultCard", x: 892, y: 98, width: 524, height: 836, radius: 28 });
  b.avatar(prev, t, 24, 24, 48, t.amber);
  b.text(prev, { x: 86, y: 26, width: 320, text: "Ciel Nutrition Engine", size: 17, weight: 700, color: t.textPrimary });
  b.text(prev, { x: 86, y: 50, width: 380, text: "Kalkulasi real-time dari data antropometri di kiri", size: 12, weight: 400, color: t.textMuted });

  const kpis = [
    { l: "Target Kalori Harian", v: "2.050 kcal", s: "TDEE 2.450 - Defisit 400 kcal" },
    { l: "BMR Baseline (Mifflin-St Jeor)", v: "1.685 kcal", s: "Cross-check Katch-McArdle (~19% BF)" },
    { l: "Target Protein Harian (ISSN)", v: "135 g / hari", s: "1.9 g/kg BB · Cegah penyusutan otot" },
    { l: "Risiko Lemak Viseral (WHO Asia)", v: "Aman (86 cm)", s: "Batas sehat pria Asia < 90 cm" },
    { l: "Target Serat & Hidrasi", v: "30g · 2.500ml", s: "Wajib 2 porsi sayur/buah per hari" },
  ];
  kpis.forEach((kp, i) => {
    const row = b.frame(prev, { name: `CKPI_${i}`, x: 24, y: 102 + i * 112, width: 476, height: 96, fill: t.inset, stroke: t.borderSubtle, radius: 20 });
    b.text(row, { x: 18, y: 14, width: 280, text: kp.l, size: 12.5, weight: 600, color: t.textSecondary });
    b.text(row, { x: 18, y: 40, width: 240, text: kp.v, size: 22, weight: 700, color: t.textPrimary, mono: true });
    b.text(row, { x: 268, y: 44, width: 190, text: kp.s, size: 11, weight: 500, color: t.textMuted, align: "right", lineHeight: "135%" });
  });

  const bubble = b.frame(prev, { name: "CielClinicalNote", x: 24, y: 678, width: 476, height: 130, fill: t.elevated, stroke: t.amberBorder, radius: 22 });
  b.text(bubble, { x: 20, y: 18, width: 436, text: "\"Target 2.050 kcal masih nyaman banget buat makanan Indo asal nasi cukup 1 centong per makan dan protein tembus 135g. Aku bikinin jadwalnya setelah kamu pilih habit di Step 2!\"", size: 13, weight: 500, color: t.textPrimary, lineHeight: "150%" });
}

function buildOnboardingHabitsSync(b, t, { name, x, y }) {
  const root = b.createRootFrame({ name, x, y, width: 1440, height: 960, fill: t.canvas });
  b.floatingRail(root, t, "settings");

  b.text(root, { x: 112, y: 26, width: 520, text: "Onboarding · Step 2 & 3: Habit & Sync", size: 26, weight: 700, color: t.textPrimary });
  b.text(root, { x: 112, y: 58, width: 620, text: "Atur target tapering habit non-menghakimi, jadwal Sholat Kemenag, & hubungkan Bot + Jam.", size: 12.5, weight: 400, color: t.textMuted });
  b.progressBar(root, t, { x: 1116, y: 40, width: 300, height: 10, ratio: 0.85, fillColor: t.amber });

  // Left: Habit Controls & Tapering Setup
  const left = b.softCard(root, t, { name: "Step2HabitsCard", x: 112, y: 98, width: 642, height: 836, radius: 28 });
  b.text(left, { x: 26, y: 24, width: 420, text: "Step 2 · Kebiasaan Harian & Kontrol Toxic Habit", size: 17, weight: 700, color: t.textPrimary });

  const hbs = [
    { name: "Tapering Rokok (Quota Mode)", sub: "Minggu 1: Max 4 batang/hari -> turun bertahap ke 0 · Harga bungkus Rp 34rb", badge: "Quota: 4/hr", c: t.coral },
    { name: "BAB Tanpa Bawa HP (Tapering Mingguan)", sub: "Mulai 5/7 hari bersih minggu ini · 1 slip gak bikin streak hangus", badge: "5/7 Hari", c: t.sage },
    { name: "Stop Doomscroll > 30 Menit", sub: "Aktifkan Digital Wellbeing Timer + taruh HP di meja saat jam rawan 22:30", badge: "< 30m/hari", c: t.amber },
    { name: "Sholat 5 Waktu (Auto Kemenag API)", sub: "Lokasi: Jakarta Pusat · Notifikasi 5 menit sebelum adzan ke Telegram & Web Push", badge: "Jakarta", c: t.amber },
    { name: "Target Jam Tidur & Wind-Down", sub: "Wind-down jam 22:30 · Minimum 7 jam · 1-tap check-in tidur di Web/TG", badge: "22:30 WIB", c: t.tone2 },
  ];
  hbs.forEach((h, i) => {
    const row = b.frame(left, { name: `HbOn_${i}`, x: 24, y: 74 + i * 134, width: 594, height: 118, fill: t.inset, stroke: t.borderSubtle, radius: 20 });
    b.text(row, { x: 18, y: 16, width: 420, text: h.name, size: 14.5, weight: 700, color: t.textPrimary });
    b.statusPill(row, t, { x: 468, y: 14, width: 108, height: 26, label: h.badge, dotColor: h.c, size: 10.5 });
    b.text(row, { x: 18, y: 46, width: 558, text: h.sub, size: 12, weight: 400, color: t.textMuted, lineHeight: "145%" });
    b.text(row, { x: 18, y: 88, width: 220, text: "Status: Aktif di Kanban & Reminder", size: 10.5, weight: 600, color: t.textMuted });
  });

  // Right: Step 3 Integrations & Channels
  const right = b.softCard(root, t, { name: "Step3SyncCard", x: 774, y: 98, width: 642, height: 836, radius: 28 });
  b.text(right, { x: 26, y: 24, width: 460, text: "Step 3 · Hubungkan Channel & Perangkat", size: 17, weight: 700, color: t.textPrimary });

  const chs = [
    { t: "1. Private Group Telegram: Ciel HQ (5 Topics)", d: "Masukkan @CielBot ke Private Supergroup untuk topik #briefing, #health, #finance, #learn, & #general.", btn: "Ciel HQ Terhubung", ok: true },
    { t: "2. Web Push PWA Notifications (VAPID · Rp 0)", d: "Install web ini via Chrome/Edge Add to Home Screen untuk terima push alarm langsung di HP & Laptop.", btn: "Aktifkan Web Push", ok: false },
    { t: "3. Huawei Watch Fit 5 -> Strava Webhook", d: "Hubungkan Huawei Health ke Strava agar data lari/jalan & HR masuk otomatis ke Ciel Health.", btn: "Strava Terhubung", ok: true },
    { t: "4. Saku Catatan Materi (Built-in .md)", d: "Catat rangkuman per bab bergaya Notion langsung di /learn (Split Kanan/Bawah) + Export .md.", btn: "Aktif Lokal DB", ok: true },
  ];
  chs.forEach((c, i) => {
    const row = b.frame(right, { name: `ChOn_${i}`, x: 24, y: 74 + i * 164, width: 594, height: 148, fill: t.inset, stroke: t.borderSubtle, radius: 22 });
    b.text(row, { x: 20, y: 16, width: 554, text: c.t, size: 14.5, weight: 700, color: t.textPrimary });
    b.text(row, { x: 20, y: 44, width: 554, text: c.d, size: 12, weight: 400, color: t.textMuted, lineHeight: "145%" });
    b.button(row, {
      x: 20,
      y: 94,
      width: 214,
      height: 36,
      label: c.btn,
      bg: c.ok ? t.elevated : t.amber,
      border: c.ok ? t.borderDefault : t.amber,
      color: c.ok ? t.sage : t.amberInk,
      size: 11.5,
    });
  });

  b.button(right, { x: 24, y: 760, width: 594, height: 50, label: "Selesai Onboarding & Masuk Dashboard Utama ->", bg: t.amber, color: t.amberInk, size: 14, radius: 25 });
}

function buildPublicDemoLanding(b, t, { name, x, y }) {
  const root = b.createRootFrame({ name, x, y, width: 1440, height: 960, fill: t.canvas });
  b.floatingRail(root, t, "home");

  // Top Public Demo Banner
  const demoHdr = b.frame(root, { name: "PublicDemoBanner", x: 112, y: 24, width: 1304, height: 58, fill: t.elevated, stroke: t.amberBorder, radius: 20 });
  b.pill(demoHdr, { x: 16, y: 16, width: 158, height: 26, label: "PUBLIC DEMO MODE", bg: t.amber, color: t.amberInk, size: 10 });
  b.text(demoHdr, { x: 190, y: 19, width: 660, text: "Kamu menjelajah Ciel Life OS dalam mode portfolio read-only. Semua grafik & fitur bisa dicoba.", size: 12.5, weight: 600, color: t.textPrimary });
  b.button(demoHdr, { x: 890, y: 11, width: 176, height: 36, label: "Pasang BYOK Gemini", bg: t.surface, border: t.borderDefault, color: t.textPrimary, size: 11.5 });
  b.button(demoHdr, { x: 1080, y: 11, width: 208, height: 36, label: "Login via Telegram ->", bg: t.amber, color: t.amberInk, size: 11.5 });

  // Lower split showcasing Living Ciel + Portfolio Overview KPI Cards (y: 100..936)
  const left = b.softCard(root, t, { name: "DemoCielStage", x: 112, y: 100, width: 452, height: 836, fill: t.stageBg, radius: 28 });
  b.image(left, { assetPath: ASSETS.stageMorning, name: "DemoStageImg", x: 0, y: 0, width: 452, height: 602 });
  const dk = b.frame(left, { name: "DemoDock", x: 0, y: 560, width: 452, height: 276, fill: t.surface, stroke: t.borderSubtle, radius: 26 });
  b.text(dk, { x: 22, y: 24, width: 408, text: "\"Selamat datang di portfolio Ciel Life OS! Klik widget mana saja di kanan atau coba buka Diablo Finance, Learn Studio, dan Health AI.\"", size: 13.5, weight: 600, color: t.textPrimary, lineHeight: "150%" });
  b.button(dk, { x: 22, y: 158, width: 196, height: 42, label: "Coba /chat Interaktif", bg: t.amber, color: t.amberInk });
  b.button(dk, { x: 232, y: 158, width: 198, height: 42, label: "Buka Learn Studio", bg: t.elevated, border: t.borderDefault, color: t.textPrimary });
  b.text(dk, { x: 22, y: 222, width: 408, text: "Data Dummy Terisolasi · Gemini Free + Fallback Groq/OpenRouter", size: 10.5, weight: 500, color: t.textMuted, align: "center" });

  // Right: Architecture Pillars Preview Grid (x: 584..1416)
  const pillars = [
    { t: "1. Health & TKPI Scanner", val: "1.485 / 2.050 kcal", sub: "Makanan Indonesia TKPI + 0-Token Saved Meals + Watch Fit 5" },
    { t: "2. Diablo Finance Live Parity", val: "Rp 68.500 / hari", sub: "Hero Vault + PaceRing + Sumber Dana + Utang/Cicilan/Laporan" },
    { t: "3. Dicoding Learn Studio", val: "38 / 56 React", sub: "Fetch Markdown dari GitHub ciel-learn + Saku Catatan .md (Kanan / Bawah)" },
    { t: "4. Habit Reset & Agenda Deadline", val: "Hemat Rp 185.000", sub: "Tapering rokok & 1-tap habit + /craving 3m + Sholat + Agenda Game/Bioskop" },
  ];
  pillars.forEach((p, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const card = b.softCard(root, t, { name: `DemoPil_${i}`, x: 584 + col * 424, y: 100 + row * 224, width: 408, height: 204, radius: 24 });
    b.statusPill(card, t, { x: 22, y: 20, width: 214, height: 26, label: p.t, dotColor: i === 1 ? t.amber : t.tone2, size: 10.5 });
    b.text(card, { x: 22, y: 66, width: 364, text: p.val, size: 26, weight: 700, color: t.textPrimary, mono: true });
    b.text(card, { x: 22, y: 112, width: 364, text: p.sub, size: 12.5, weight: 400, color: t.textMuted, lineHeight: "145%" });
    b.text(card, { x: 22, y: 168, width: 160, text: "Buka Halaman ->", size: 12, weight: 700, color: t.amber });
  });

  // Bottom Stack Summary
  const arch = b.softCard(root, t, { name: "DemoTechStack", x: 584, y: 550, width: 832, height: 386, radius: 26 });
  b.text(arch, { x: 26, y: 22, width: 420, text: "Arsitektur Fullstack · Infra Rp 0 / Bulan", size: 18, weight: 700, color: t.textPrimary });
  b.radialSegmentedDial(arch, t, { x: 26, y: 78, size: 176, activeTicks: 21, centerVal: "82", centerUnit: "Score" });
  b.statusPill(arch, t, { x: 244, y: 92, width: 240, height: 28, label: "11 Halaman · 36 Layar Mimikyu", dotColor: t.amber, size: 11 });
  b.statusPill(arch, t, { x: 498, y: 92, width: 220, height: 28, label: "Live Diablo 5-Route Parity", dotColor: t.sage, size: 11 });
  b.text(arch, { x: 244, y: 146, width: 540, text: "• Next.js App Router + TypeScript + Tailwind v4 (Mimikyu Smooth 4-Time)\n• Raw SQL Neon Postgres Multi-Schema (public.*, health.*, life.*)\n• Gemini AI Studio Free (Teks + Vision) + Groq/OpenRouter Fallback\n• Hybrid 2-Way Mirror: Web Push VAPID + Telegram Ciel HQ Bot", size: 13, weight: 500, color: t.textSecondary, lineHeight: "170%" });
  b.button(arch, { x: 244, y: 312, width: 220, height: 42, label: "Lihat Kode & Blueprint", bg: t.elevated, border: t.borderDefault, color: t.textPrimary });
  b.button(arch, { x: 480, y: 312, width: 220, height: 42, label: "Buka Live Finance View ->", bg: t.amber, color: t.amberInk });
}

/* ============================================================================
 * PAGE 2: HOME & 4-TIME STAGE + CUSTOMIZE + QUICKLOG MODAL
 * ========================================================================== */
export function buildHomeStage(b, t, { name, x, y }) {
  const root = b.createRootFrame({ name, x, y, width: 1440, height: 960, fill: t.canvas });
  b.floatingRail(root, t, "home");

  const stage = b.frame(root, {
    name: "LivingCielStage",
    x: 112,
    y: 24,
    width: 472,
    height: 912,
    fill: t.stageBg,
    stroke: t.borderSubtle,
    radius: 28,
    clip: true,
    shadow: t.shadow,
  });
  b.image(stage, { assetPath: t.stageImg, name: "CielScene", x: 0, y: 0, width: 472, height: 678 });

  const topPill = b.frame(stage, { name: "StageTopPill", x: 18, y: 18, width: 436, height: 40, fill: t.overlayBg, stroke: t.borderSubtle, radius: 20, opacity: 0.92 });
  b.ellipse(topPill, { name: "LiveDot", x: 14, y: 15, width: 10, height: 10, fill: t.sage });
  b.text(topPill, { x: 32, y: 11, width: 180, text: "Ciel · Live Motion ON", size: 12, weight: 700, color: "#F6EFE0" });
  b.pill(topPill, { x: 266, y: 7, width: 76, height: 26, label: "Caring", bg: t.amber, color: t.amberInk, size: 10 });
  b.pill(topPill, { x: 348, y: 7, width: 78, height: 26, label: "Tsundere", bg: "#292434", color: "#E66E5E", size: 10 });

  const stageDock = b.frame(stage, {
    name: "CielChatDock",
    x: 0,
    y: 656,
    width: 472,
    height: 256,
    fill: t.surface,
    stroke: t.borderSubtle,
    radius: 28,
    clip: true,
  });

  const bubble = b.frame(stageDock, { name: "SpeechBubble", x: 20, y: 16, width: 432, height: 122, fill: t.elevated, stroke: t.borderDefault, radius: 20 });
  b.text(bubble, { x: 16, y: 14, width: 400, text: t.stageQuote, size: 13.5, weight: 600, color: t.textPrimary, lineHeight: "145%" });
  b.text(bubble, { x: 16, y: 92, width: 400, text: `Ciel · ${t.modeName} Mimikyu · Gemini Free (Text-First)`, size: 11, weight: 600, color: t.amber });

  const chatInput = b.frame(stageDock, { name: "QuickChatInput", x: 20, y: 154, width: 432, height: 52, fill: t.inset, stroke: t.borderDefault, radius: 26 });
  b.text(chatInput, { x: 18, y: 17, width: 300, text: "Ngobrol, foto makan, atau buka /chat...", size: 13, weight: 400, color: t.textMuted });
  b.button(chatInput, { x: 332, y: 8, width: 88, height: 36, label: "Kirim", bg: t.amber, color: t.amberInk, size: 12, radius: 18 });
  b.text(stageDock, { x: 20, y: 222, width: 432, text: "Mirror 2 Arah: Web PWA + Telegram Ciel HQ · Foto via TG file_id", size: 10, weight: 500, color: t.textMuted, align: "center" });

  // RIGHT CUSTOMIZABLE WIDGET CANVAS
  b.text(root, { x: 608, y: 26, width: 360, text: t.greeting, size: 26, weight: 700, color: t.textPrimary });
  b.text(root, { x: 608, y: 60, width: 360, text: "Rabu, 9 Des 2026 · Daily Score 82/100", size: 13, weight: 500, color: t.textMuted });

  b.button(root, { x: 996, y: 32, width: 150, height: 38, label: "Customize Widget +", bg: t.surface, border: t.borderDefault, color: t.textPrimary, size: 11.5 });
  b.pill(root, { x: 1158, y: 32, width: 162, height: 38, label: t.label, bg: t.elevated, border: t.borderSubtle, color: t.amber, size: 10.5 });
  b.button(root, { x: 1330, y: 32, width: 86, height: 38, label: "+ Catat", bg: t.amber, color: t.amberInk, size: 12 });

  // WIDGET 1: Calories Taken + Baseline TDEE + Strava Burn + EOD Report notice
  const calWidget = b.softCard(root, t, { name: "WidgetCalorieDial", x: 608, y: 98, width: 394, height: 318 });
  b.text(calWidget, { x: 22, y: 18, width: 200, text: "Calories Taken", size: 16, weight: 700, color: t.textPrimary });
  b.statusPill(calWidget, t, { x: 258, y: 15, width: 116, height: 24, label: "Defisit -565", dotColor: t.sage, size: 10, mono: true });
  b.radialSegmentedDial(calWidget, t, { x: 20, y: 50, size: 136, activeTicks: 20, centerVal: "1.485", centerUnit: "kcal masuk" });
  [
    { l: "Baseline (Non-Sport)", v: "2.050 kcal", c: t.textPrimary },
    { l: "Burn Strava / Sport", v: "-320 kcal", c: t.amber },
    { l: "Est. Net Harian", v: "-885 kcal", c: t.sage },
  ].forEach((en, idx) => {
    const row = b.frame(calWidget, { name: `CalEn_${idx}`, x: 170, y: 52 + idx * 44, width: 204, height: 38, fill: t.inset, stroke: t.borderSubtle, radius: 11 });
    b.text(row, { x: 8, y: 12, width: 118, text: en.l, size: 9.5, weight: 600, color: t.textMuted });
    b.text(row, { x: 126, y: 12, width: 70, text: en.v, size: 10, weight: 700, color: en.c, mono: true, align: "right" });
  });
  [
    { l: "Carbs", p: "77%", r: 0.77, c: t.tone2 },
    { l: "Protein", p: "80%", r: 0.80, c: t.tone1 },
    { l: "Fat", p: "68%", r: 0.68, c: t.tone3 },
    { l: "Fiber", p: "73%", r: 0.73, c: t.tone2 },
  ].forEach((mr, i) => {
    b.miniRing(calWidget, t, { x: 32 + i * 92, y: 198, size: 42, ratio: mr.r, color: mr.c, label: mr.l, pctLabel: mr.p });
  });
  b.text(calWidget, { x: 22, y: 292, width: 350, text: "Rekap defisit/surplus akhir hari dikirim ke #briefing", size: 10, weight: 500, color: t.textMuted });

  // WIDGET 2: Ciel Learn (Sorted by Nearest Due Date + Built-in Saku Catatan .md)
  const learnWidget = b.softCard(root, t, { name: "WidgetCielLearn", x: 1022, y: 98, width: 394, height: 318 });
  b.text(learnWidget, { x: 22, y: 18, width: 150, text: "Ciel Learn", size: 16, weight: 700, color: t.textPrimary });
  b.statusPill(learnWidget, t, { x: 196, y: 16, width: 116, height: 24, label: "Urut Due Date", dotColor: t.amber, size: 10 });
  b.button(learnWidget, { x: 322, y: 14, width: 50, height: 28, label: "->", bg: t.elevated, border: t.borderDefault, color: t.amber, size: 12, radius: 14 });

  const activeLearn = b.frame(learnWidget, { name: "ActiveStudyCard", x: 20, y: 56, width: 354, height: 116, fill: t.inset, stroke: t.borderSubtle, radius: 18 });
  b.text(activeLearn, { x: 16, y: 14, width: 222, text: "React 2.4 · Ecosystem", size: 14, weight: 700, color: t.textPrimary });
  b.pill(activeLearn, { x: 248, y: 12, width: 92, height: 22, label: "Due: Besok", bg: t.amberTint, border: t.amberBorder, color: t.amber, size: 9.5 });
  b.text(activeLearn, { x: 16, y: 40, width: 322, text: "Dicoding Studio · Saku Catatan .md (Kanan/Bawah)", size: 11, weight: 400, color: t.textMuted });
  b.progressBar(activeLearn, t, { x: 16, y: 68, width: 256, height: 8, ratio: 0.68, fillColor: t.amber });
  b.text(activeLearn, { x: 282, y: 63, width: 56, text: "68%", size: 12.5, weight: 700, color: t.amber, mono: true, align: "right" });
  b.text(activeLearn, { x: 16, y: 88, width: 220, text: "38 / 56 materi selesai", size: 11, weight: 600, color: t.textSecondary, mono: true });
  b.text(activeLearn, { x: 248, y: 88, width: 90, text: "Lanjut Baca ->", size: 11, weight: 700, color: t.amber, align: "right" });

  [
    { title: "Kuis 2.6 · Pengenalan React", meta: "Syarat lulus 75% · 4 soal", badge: "Due: 2 hari", urgent: true },
    { title: "English Speaking · Shadowing", meta: "Voice drill (Next Phase) · 12/24", badge: "Due: 4 hari", urgent: false },
  ].forEach((lr, idx) => {
    const row = b.frame(learnWidget, { name: `LearnNext_${idx}`, x: 20, y: 184 + idx * 60, width: 354, height: 50, fill: t.inset, stroke: t.borderSubtle, radius: 14 });
    b.text(row, { x: 14, y: 8, width: 232, text: lr.title, size: 12.5, weight: 700, color: t.textPrimary });
    b.text(row, { x: 14, y: 27, width: 232, text: lr.meta, size: 10.5, weight: 400, color: t.textMuted });
    b.pill(row, { x: 256, y: 13, width: 84, height: 24, label: lr.badge, bg: lr.urgent ? t.amberTint : t.elevated, border: lr.urgent ? t.amberBorder : t.borderSubtle, color: lr.urgent ? t.amber : t.textSecondary, size: 9.5 });
  });

  // WIDGET 3: Boleh Dipakai Hari Ini (Diablo Live Parity: Keluar vs Jatah + Utang/Piutang)
  const finWidget = b.softCard(root, t, { name: "WidgetFinanceSummary", x: 608, y: 436, width: 394, height: 240 });
  b.text(finWidget, { x: 22, y: 18, width: 190, text: "Boleh Dipakai Hari Ini", size: 15, weight: 700, color: t.textPrimary });
  b.statusPill(finWidget, t, { x: 282, y: 16, width: 90, height: 24, label: "Aman", dotColor: t.sage, size: 10 });
  b.text(finWidget, { x: 22, y: 44, width: 220, text: "Rp 68.500", size: 26, weight: 700, color: t.textPrimary, mono: true });
  b.text(finWidget, { x: 244, y: 52, width: 128, text: "Diablo · Tgl 25", size: 11, weight: 600, color: t.textMuted, align: "right" });
  b.text(finWidget, { x: 22, y: 82, width: 170, text: "Keluar Rp 33.500", size: 11.5, weight: 600, color: t.textSecondary, mono: true });
  b.text(finWidget, { x: 192, y: 82, width: 180, text: "Jatah Rp 102.000/hr (33%)", size: 10.5, weight: 600, color: t.textMuted, mono: true, align: "right" });
  b.progressBar(finWidget, t, { x: 22, y: 104, width: 350, height: 8, ratio: 0.33, fillColor: t.amber });

  const debtBox = b.frame(finWidget, { name: "DebtReminderBox", x: 20, y: 126, width: 354, height: 96, fill: t.inset, stroke: t.borderSubtle, radius: 14 });
  b.text(debtBox, { x: 14, y: 10, width: 200, text: "Pengingat Utang & Piutang", size: 11.5, weight: 700, color: t.textPrimary });
  b.text(debtBox, { x: 220, y: 10, width: 120, text: "Net -Rp 150rb", size: 11, weight: 700, color: t.coral, mono: true, align: "right" });
  b.text(debtBox, { x: 14, y: 38, width: 230, text: "+ Piutang Budi (Talangan Makan)", size: 11, weight: 500, color: t.textSecondary });
  b.text(debtBox, { x: 250, y: 38, width: 90, text: "+Rp 450rb", size: 11, weight: 700, color: t.sage, mono: true, align: "right" });
  b.text(debtBox, { x: 14, y: 64, width: 230, text: "- Utang Raka (Patungan Kos)", size: 11, weight: 500, color: t.textSecondary });
  b.text(debtBox, { x: 250, y: 64, width: 90, text: "-Rp 600rb", size: 11, weight: 700, color: t.coral, mono: true, align: "right" });

  // WIDGET 4: Task & Kanban (Kantor, Project Mandiri, Learning)
  const kbWidget = b.softCard(root, t, { name: "WidgetKanbanMini", x: 1022, y: 436, width: 394, height: 240 });
  b.text(kbWidget, { x: 22, y: 18, width: 220, text: "Task & Kanban", size: 16, weight: 700, color: t.textPrimary });
  b.pill(kbWidget, { x: 286, y: 16, width: 86, height: 24, label: "3 Aktif", bg: t.elevated, border: t.borderSubtle, color: t.textSecondary, size: 10 });
  [
    { cat: "Kantor", title: "Refactor Auth Middleware API", active: true },
    { cat: "Project", title: "Scaffold Repo Ciel & Schema Neon", active: false },
    { cat: "Learn", title: "Buat Modul Raw SQL Postgres", active: false },
  ].forEach((km, i) => {
    const ky = 56 + i * 56;
    const row = b.frame(kbWidget, { name: `KbM_${i}`, x: 20, y: ky, width: 354, height: 46, fill: t.inset, stroke: t.borderSubtle, radius: 14 });
    b.ellipse(row, { name: "Chk", x: 14, y: 14, width: 18, height: 18, fill: "none", stroke: km.active ? t.amber : t.borderDefault, strokeWeight: 2 });
    b.text(row, { x: 42, y: 14, width: 222, text: km.title, size: 12, weight: 600, color: t.textPrimary });
    b.pill(row, { x: 274, y: 11, width: 66, height: 24, label: km.cat, bg: t.surface, border: t.borderSubtle, color: km.active ? t.amber : t.textSecondary, size: 10 });
  });

  // WIDGET 5: Habit Reset, Sholat & /craving (1-Tap Check-in Controls)
  const shWidget = b.softCard(root, t, { name: "WidgetHabitReset", x: 608, y: 696, width: 394, height: 240 });
  b.text(shWidget, { x: 22, y: 16, width: 230, text: "Habit Reset & Sholat", size: 16, weight: 700, color: t.textPrimary });
  b.button(shWidget, { x: 278, y: 12, width: 96, height: 26, label: "/craving", bg: t.elevated, border: t.coralBorder, color: t.coral, size: 10.5 });
  [
    { n: "Sbh 04:08", done: true },
    { n: "Dzh 11:46", done: true },
    { n: "Ash 15:10", done: true },
    { n: "Mgr 17:58", next: true },
    { n: "Isy 19:12", done: false },
  ].forEach((p, i) => {
    const bx = b.frame(shWidget, {
      name: `Pr_${i}`,
      x: 20 + i * 71,
      y: 48,
      width: 67,
      height: 28,
      fill: p.next ? t.amber : t.inset,
      stroke: p.next ? t.amber : t.borderSubtle,
      radius: 10,
    });
    b.text(bx, { x: 2, y: 8, width: 63, text: p.n, size: 9, weight: p.next ? 700 : 600, color: p.next ? t.amberInk : p.done ? t.textMuted : t.textSecondary, mono: true, align: "center" });
  });
  [
    { n: "Rokok Tapering", s: "1 / 4 btg · Hemat Rp 185rb", btn: "+1 btg", bx: 274, bw: 70, act: false },
    { n: "BAB Tanpa HP & Scroll <30m", s: "5/7 & 4/7 bersih · Tap / TG", btn: "v Bersih", bx: 268, bw: 76, act: true },
    { n: "Tidur Tepat (< 22:30)", s: "6j 45m semalam · Check-in", btn: "Tidur", bx: 274, bw: 70, act: false },
  ].forEach((hb, i) => {
    const ry = 86 + i * 48;
    const row = b.frame(shWidget, { name: `HabF_${i}`, x: 20, y: ry, width: 354, height: 42, fill: t.inset, stroke: t.borderSubtle, radius: 12 });
    b.text(row, { x: 12, y: 6, width: 246, text: hb.n, size: 11.5, weight: 700, color: t.textPrimary });
    b.text(row, { x: 12, y: 23, width: 246, text: hb.s, size: 9.5, weight: 500, color: t.textMuted });
    b.button(row, {
      x: hb.bx,
      y: 8,
      width: hb.bw,
      height: 26,
      label: hb.btn,
      bg: hb.act ? t.amberTint : t.elevated,
      border: hb.act ? t.amberBorder : t.borderDefault,
      color: hb.act ? t.amber : t.textPrimary,
      size: 10,
      radius: 13,
    });
  });

  // WIDGET 6: Agenda & Deadline (General Tagging: Game, Bioskop, Marathon)
  const qWidget = b.softCard(root, t, { name: "WidgetDeadlineEvents", x: 1022, y: 696, width: 394, height: 240 });
  b.text(qWidget, { x: 22, y: 16, width: 230, text: "Agenda & Deadline", size: 16, weight: 700, color: t.textPrimary });
  b.button(qWidget, { x: 286, y: 12, width: 88, height: 26, label: "+ Tambah", bg: t.elevated, border: t.borderDefault, color: t.amber, size: 10.5 });
  [
    { name: "Fisch · Limited Event Quest", sub: "Tag: Game · Outdated 14j lagi", pill: "14j lagi", urgent: true },
    { name: "Nonton Bioskop · IMAX", sub: "Tag: Bioskop · Sabtu 19:00", pill: "2 hari", urgent: false },
    { name: "Marathon Anime X sblm S2", sub: "Tag: Marathon · Target Minggu", pill: "3 hari", urgent: false },
  ].forEach((q, i) => {
    const qy = 50 + i * 50;
    const row = b.frame(qWidget, { name: `Qst_${i}`, x: 20, y: qy, width: 354, height: 44, fill: t.inset, stroke: q.urgent ? t.amberBorder : t.borderSubtle, radius: 12 });
    b.text(row, { x: 12, y: 6, width: 250, text: q.name, size: 12, weight: 700, color: t.textPrimary });
    b.text(row, { x: 12, y: 24, width: 250, text: q.sub, size: 10, weight: 400, color: t.textMuted });
    b.pill(row, { x: 274, y: 10, width: 68, height: 24, label: q.pill, bg: q.urgent ? t.amberTint : t.elevated, border: q.urgent ? t.amberBorder : t.borderSubtle, color: q.urgent ? t.amber : t.textSecondary, size: 10, mono: q.urgent });
  });
  b.text(qWidget, { x: 22, y: 208, width: 350, text: "Tag bebas (Game, Bioskop, Marathon) · Reminder via #briefing", size: 10, weight: 500, color: t.textMuted });
  return root;
}

function buildHomeCustomizeWidgets(b, t, { name, x, y }) {
  const root = buildHomeStage(b, t, { name, x, y });

  // Edit highlight rings & reorder pills on right bento widgets (x: 608..1000 area)
  const slots = [
    { label: "Calories Taken · #1", wx: 608, wy: 98, ww: 394, wh: 318 },
    { label: "Ciel Learn · #2", wx: 1022, wy: 98, ww: 394, wh: 318 },
    { label: "Diablo Finance · #3", wx: 608, wy: 436, ww: 394, wh: 240 },
  ];
  slots.forEach((sl, i) => {
    b.frame(root, { name: `EditRing_${i}`, x: sl.wx, y: sl.wy, width: sl.ww, height: sl.wh, fill: "none", stroke: t.amber, strokeWeight: 2, radius: 24 });
    b.pill(root, { x: sl.wx + 16, y: sl.wy - 11, width: 148, height: 22, label: `Drag · ${sl.label}`, bg: t.amber, color: t.amberInk, size: 9.5 });
  });

  // Right Sliding "Customize Widget" Drawer (x: 1030, y: 24, w: 386, h: 912)
  const drawer = b.softCard(root, t, { name: "CustomizeWidgetDrawer", x: 1030, y: 24, width: 386, height: 912, stroke: t.amber, radius: 28 });
  b.text(drawer, { x: 24, y: 24, width: 240, text: "Customize Widget", size: 20, weight: 700, color: t.textPrimary });
  b.button(drawer, { x: 326, y: 20, width: 38, height: 34, label: "X", bg: t.elevated, color: t.textPrimary, size: 12, radius: 17 });
  b.text(drawer, { x: 24, y: 56, width: 338, text: "Geser urutan atau aktif/matikan widget dashboard Home sesuai fokusmu.", size: 12, weight: 400, color: t.textMuted, lineHeight: "145%" });

  const toggles = [
    { n: "Calories Taken (TDEE + Strava)", on: true },
    { n: "Ciel Learn (Urut Due Date)", on: true },
    { n: "Diablo Finance & Utang", on: true },
    { n: "Task & Kanban (Kantor/Project)", on: true },
    { n: "Habit Reset, Sholat & /craving", on: true },
    { n: "Agenda & Deadline (Tag Bebas)", on: true },
    { n: "Mood Graph & Jam Rawan", on: false },
  ];
  toggles.forEach((tg, i) => {
    const row = b.frame(drawer, { name: `WTog_${i}`, x: 22, y: 114 + i * 74, width: 342, height: 62, fill: t.inset, stroke: t.borderSubtle, radius: 16 });
    b.text(row, { x: 14, y: 12, width: 230, text: tg.n, size: 12.5, weight: 700, color: t.textPrimary });
    b.text(row, { x: 14, y: 34, width: 160, text: tg.on ? "Posisi tampil di Home" : "Disembunyikan", size: 10.5, weight: 500, color: tg.on ? t.sage : t.textMuted });
    b.pill(row, { x: 266, y: 17, width: 62, height: 28, label: tg.on ? "ON" : "OFF", bg: tg.on ? t.amber : t.elevated, color: tg.on ? t.amberInk : t.textMuted, size: 10.5 });
  });

  // Quick Size Presets + Save
  b.text(drawer, { x: 24, y: 656, width: 220, text: "Preset Tata Letak", size: 13, weight: 700, color: t.textPrimary });
  b.button(drawer, { x: 24, y: 688, width: 108, height: 34, label: "Cutting Cut", bg: t.amberTint, border: t.amberBorder, color: t.amber, size: 11 });
  b.button(drawer, { x: 140, y: 688, width: 108, height: 34, label: "Deep Learn", bg: t.elevated, color: t.textSecondary, size: 11 });
  b.button(drawer, { x: 256, y: 688, width: 108, height: 34, label: "Cash Audit", bg: t.elevated, color: t.textSecondary, size: 11 });

  b.button(drawer, { x: 24, y: 842, width: 158, height: 44, label: "Reset Default", bg: t.elevated, border: t.borderDefault, color: t.textPrimary, radius: 22 });
  b.button(drawer, { x: 194, y: 842, width: 170, height: 44, label: "Simpan Layout", bg: t.amber, color: t.amberInk, radius: 22 });
}

function buildHomeQuickLogModal(b, t, { name, x, y }) {
  const root = buildHomeStage(b, t, { name, x, y });
  b.rect(root, { name: "ModalScrim", x: 0, y: 0, width: 1440, height: 960, fill: "#0A0810", opacity: 0.68 });

  // Unified QuickLog Modal (mirroring diablo/components/QuickLogModal.jsx + Ciel Cross-Log)
  const modal = b.softCard(root, t, { name: "QuickLogModalBox", x: 400, y: 170, width: 640, height: 616, stroke: t.amberBorder, radius: 28 });
  b.avatar(modal, t, 28, 26, 40, t.amber);
  b.text(modal, { x: 80, y: 24, width: 340, text: "Catat Cepat via Ciel", size: 20, weight: 700, color: t.textPrimary });
  b.text(modal, { x: 80, y: 50, width: 460, text: "Satu input natural — otomatis parse Kas Diablo, Kalori TKPI, Rokok, atau Tugas Kanban.", size: 12, weight: 400, color: t.textMuted });
  b.button(modal, { x: 576, y: 24, width: 36, height: 36, label: "X", bg: t.elevated, color: t.textPrimary, size: 12, radius: 18 });

  // 4 Mode Selector Pills
  [
    { l: "Kas / Cross-Log", w: 144, act: true },
    { l: "Makan TKPI", w: 122 },
    { l: "Rokok / Habit", w: 132 },
    { l: "Kanban Task", w: 126 },
  ].forEach((m, i) => {
    const mx = 28 + i * 148;
    b.pill(modal, { x: mx, y: 90, width: m.w, height: 34, label: m.l, bg: m.act ? t.amber : t.inset, border: m.act ? t.amber : t.borderSubtle, color: m.act ? t.amberInk : t.textSecondary, size: 11.5 });
  });

  b.text(modal, { x: 28, y: 142, width: 320, text: "Nominal, makanan, dan keterangan bebas", size: 12, weight: 600, color: t.textMuted });
  const ta = b.frame(modal, { name: "QuickLogTextarea", x: 28, y: 168, width: 584, height: 112, fill: t.inset, stroke: t.amber, strokeWeight: 1.5, radius: 18 });
  b.text(ta, { x: 16, y: 16, width: 552, text: "Makan siang ayam bakar dada + es teh tawar 25k pakai BNI, & kopi 15k ShopeePay", size: 14, weight: 600, color: t.textPrimary, lineHeight: "150%" });
  b.text(ta, { x: 16, y: 80, width: 420, text: "Deteksi AI: -Rp 40.000 Cashflow + ~565 kcal TKPI (P 42g)", size: 11.5, weight: 600, color: t.sage });

  // Sumber / Tujuan Dana Wallet Chips (exact diablo/components/QuickLogModal.jsx wallets)
  b.text(modal, { x: 28, y: 302, width: 280, text: "Sumber / Tujuan Dana (Diablo Wallets)", size: 12, weight: 600, color: t.textMuted });
  const wl = [
    { l: "Auto / Default", act: false },
    { l: "BNI (Harian)", act: true },
    { l: "Saqu Utama", act: false },
    { l: "ShopeePay", act: false },
    { l: "SPayLater", act: false },
  ];
  let wx = 28;
  wl.forEach((w) => {
    const ww = w.l.length * 7.2 + 28;
    b.pill(modal, { x: wx, y: 332, width: ww, height: 34, label: w.l, bg: w.act ? t.amberTint : t.inset, border: w.act ? t.amber : t.borderSubtle, color: w.act ? t.amber : t.textSecondary, size: 11 });
    wx += ww + 10;
  });

  // Photo / OCR Attach Quick Strip (Telegram file_id proxy, 0 MB DB)
  const att = b.frame(modal, { name: "AttachBar", x: 28, y: 392, width: 584, height: 112, fill: t.inset, stroke: t.borderSubtle, radius: 18 });
  b.text(att, { x: 16, y: 14, width: 552, text: "Lampiran Cepat (Foto Piring / Struk · Storage TG file_id 0 MB DB)", size: 12, weight: 700, color: t.textPrimary });
  b.button(att, { x: 16, y: 46, width: 270, height: 42, label: "Upload Foto Piring (TG file_id)", bg: t.surface, border: t.borderDefault, color: t.amber, size: 12 });
  b.button(att, { x: 298, y: 46, width: 270, height: 42, label: "Scan Label Gizi Kemasan (OCR)", bg: t.surface, border: t.borderDefault, color: t.textPrimary, size: 12 });

  b.text(modal, { x: 28, y: 554, width: 240, text: "Tekan Ctrl+Enter untuk simpan cepat.", size: 11.5, weight: 500, color: t.textMuted });
  b.button(modal, { x: 330, y: 544, width: 100, height: 42, label: "Batal", bg: t.elevated, color: t.textSecondary });
  b.button(modal, { x: 444, y: 544, width: 168, height: 42, label: "Simpan Catatan", bg: t.amber, color: t.amberInk });
}

/* ============================================================================
 * PAGE 3: HYBRID CHAT ROOM (2-WAY MIRROR TELEGRAM CIEL HQ · 1 SCREEN)
 * ========================================================================== */
function buildChatRoomDesktop(b, t, { name, x, y }) {
  const root = b.createRootFrame({ name, x, y, width: 1440, height: 960, fill: t.canvas });
  b.floatingRail(root, t, "chat");

  const left = b.softCard(root, t, { name: "ChatTopicsCol", x: 112, y: 24, width: 256, height: 912, radius: 26 });
  b.text(left, { x: 20, y: 22, width: 216, text: "Ciel HQ Topics", size: 18, weight: 700, color: t.textPrimary });
  b.statusPill(left, t, { x: 20, y: 56, width: 116, height: 24, label: "Telegram OK", dotColor: t.sage, size: 10 });
  b.statusPill(left, t, { x: 142, y: 56, width: 94, height: 24, label: "Web Push", dotColor: t.amber, size: 10 });

  [
    { tag: "Semua", sub: "Gabungan 5 topic", cnt: "5", act: false },
    { tag: "#briefing", sub: "Sholat, habit & agenda", cnt: "2", act: false },
    { tag: "#health", sub: "Kalori TKPI & rokok", cnt: "Active", act: true },
    { tag: "#finance", sub: "Diablo kas & tagihan", cnt: "0", act: false },
    { tag: "#learn", sub: "ciel-learn & Catatan .md", cnt: "1", act: false },
    { tag: "#general", sub: "Obrolan & cross-log", cnt: "0", act: false },
  ].forEach((tp, idx) => {
    const card = b.frame(left, {
      name: `Topic_${tp.tag}`,
      x: 16,
      y: 102 + idx * 88,
      width: 224,
      height: 74,
      fill: tp.act ? t.elevated : t.inset,
      stroke: tp.act ? t.amberBorder : t.borderSubtle,
      strokeWeight: tp.act ? 1.5 : 1,
      radius: 18,
    });
    b.text(card, { x: 14, y: 14, width: 140, text: tp.tag, size: 14, weight: 700, color: tp.act ? t.amber : t.textPrimary });
    b.text(card, { x: 14, y: 40, width: 170, text: tp.sub, size: 11, weight: 400, color: t.textMuted });
    if (tp.cnt !== "0") {
      b.pill(card, { x: 164, y: 14, width: 48, height: 22, label: tp.cnt, bg: tp.act ? t.amber : t.surface, color: tp.act ? t.amberInk : t.textMuted, size: 9.5 });
    }
  });

  const watchBox = b.frame(left, { name: "WatchStatus", x: 16, y: 786, width: 224, height: 106, fill: t.elevated, stroke: t.borderSubtle, radius: 20 });
  b.text(watchBox, { x: 16, y: 14, width: 192, text: "Huawei Watch Fit 5", size: 13, weight: 700, color: t.textPrimary });
  b.text(watchBox, { x: 16, y: 38, width: 192, text: "Notif & quick-reply aktif via Telegram.", size: 11, weight: 400, color: t.textMuted, lineHeight: "140%" });
  b.statusPill(watchBox, t, { x: 16, y: 74, width: 130, height: 22, label: "Strava Auto-Sync", dotColor: t.sage, size: 9.5 });

  const center = b.softCard(root, t, { name: "ChatStreamPanel", x: 388, y: 24, width: 644, height: 912, radius: 28 });
  const cHdr = b.frame(center, { name: "ChatHeader", x: 0, y: 0, width: 644, height: 74, fill: t.elevated, stroke: t.borderSubtle });
  b.avatar(cHdr, t, 20, 17, 40, t.amber);
  b.text(cHdr, { x: 72, y: 16, width: 340, text: "#health · @CielBot", size: 16, weight: 700, color: t.textPrimary });
  b.text(cHdr, { x: 72, y: 38, width: 370, text: "2-Way Mirror Telegram Ciel HQ · Foto via TG file_id (0 MB DB)", size: 10.5, weight: 500, color: t.textMuted });
  b.statusPill(cHdr, t, { x: 454, y: 23, width: 170, height: 28, label: "Gemini Free · Mirror ON", dotColor: t.sage, size: 10 });

  const uMsg1 = b.frame(center, { name: "UserPhotoMsg", x: 256, y: 94, width: 364, height: 214, fill: t.elevated, stroke: t.borderDefault, radius: 22, clip: true });
  b.image(uMsg1, { assetPath: ASSETS.mealLunch, name: "ChatFoodPic", x: 12, y: 12, width: 340, height: 140 });
  b.text(uMsg1, { x: 14, y: 162, width: 336, text: "Barusan makan siang ayam bakar ini, bayar 25k.", size: 13, weight: 600, color: t.textPrimary });
  b.text(uMsg1, { x: 14, y: 188, width: 336, text: "12:34 WIB · Mirror Telegram · Storage: file_id (0 MB)", size: 10.5, weight: 500, color: t.textMuted, align: "right" });

  const cMsg1 = b.frame(center, { name: "CielTkpiReply", x: 24, y: 326, width: 472, height: 238, fill: t.inset, stroke: t.borderDefault, radius: 22 });
  b.statusPill(cMsg1, t, { x: 16, y: 16, width: 118, height: 24, label: "TKPI Grounded", dotColor: t.sage, size: 10 });
  b.statusPill(cMsg1, t, { x: 142, y: 16, width: 156, height: 24, label: "Auto Kas: -25rb", dotColor: t.amber, size: 10 });
  b.text(cMsg1, { x: 16, y: 50, width: 440, text: "Nasi 150g + Ayam Bakar Dada + Tumis Kangkung. Kalo gak pake kulit, total 565 kcal (Protein 42g). Sekalian masuk Diablo Finance -Rp 25.000.", size: 13, weight: 500, color: t.textPrimary, lineHeight: "145%" });

  const cStats = b.frame(cMsg1, { name: "StatStrip", x: 16, y: 118, width: 440, height: 50, fill: t.surface, stroke: t.borderSubtle, radius: 14 });
  b.text(cStats, { x: 16, y: 15, width: 140, text: "565 kcal", size: 16, weight: 700, color: t.amber, mono: true });
  b.text(cStats, { x: 164, y: 16, width: 260, text: "P 42g · C 64g · F 14g · Fiber 6g", size: 12, weight: 600, color: t.textSecondary, mono: true, align: "right" });
  b.button(cMsg1, { x: 16, y: 182, width: 138, height: 38, label: "Simpan Porsi 1x", bg: t.amber, color: t.amberInk, size: 12 });
  b.button(cMsg1, { x: 164, y: 182, width: 114, height: 38, label: "1/2 Porsi", bg: t.elevated, border: t.borderDefault, color: t.textPrimary, size: 12 });
  b.button(cMsg1, { x: 288, y: 182, width: 168, height: 38, label: "Simpan Favorit", bg: t.elevated, border: t.borderDefault, color: t.textSecondary, size: 12 });

  const uMsg2 = b.frame(center, { name: "UserTxt2", x: 292, y: 582, width: 328, height: 68, fill: t.elevated, stroke: t.borderDefault, radius: 20 });
  b.text(uMsg2, { x: 16, y: 14, width: 296, text: "Oke simpan. Sore ingetin lab React 2.4 ya.", size: 13, weight: 600, color: t.textPrimary });
  b.text(uMsg2, { x: 16, y: 40, width: 296, text: "12:36 WIB · Via Web PWA", size: 10.5, weight: 500, color: t.textMuted, align: "right" });

  const cMsg2 = b.frame(center, { name: "CielTextReply", x: 24, y: 668, width: 452, height: 110, fill: t.inset, stroke: t.borderDefault, radius: 22 });
  b.text(cMsg2, { x: 16, y: 16, width: 420, text: "\"Siap. Udah masuk Fokus Kanban jam 16:00. Jangan alesan males pas Maghrib nanti.\"", size: 13, weight: 600, color: t.textPrimary, lineHeight: "145%" });
  b.statusPill(cMsg2, t, { x: 16, y: 68, width: 158, height: 26, label: "Sync: #learn + Kanban", dotColor: t.amber, size: 10 });
  b.statusPill(cMsg2, t, { x: 184, y: 68, width: 154, height: 26, label: "Mirror Telegram OK", dotColor: t.sage, size: 10 });

  const comp = b.frame(center, { name: "ComposerBar", x: 24, y: 828, width: 596, height: 58, fill: t.elevated, stroke: t.borderDefault, radius: 29 });
  b.button(comp, { x: 10, y: 10, width: 74, height: 38, label: "+ Foto", bg: t.surface, border: t.borderSubtle, color: t.textPrimary, size: 11.5 });
  b.text(comp, { x: 98, y: 20, width: 390, text: "Ketik pesan, foto makan, atau /craving...", size: 13, weight: 400, color: t.textMuted });
  b.button(comp, { x: 502, y: 10, width: 84, height: 38, label: "Kirim", bg: t.amber, color: t.amberInk, size: 12 });

  const rStage = b.softCard(root, t, { name: "ChatCielStage", x: 1052, y: 24, width: 364, height: 912, fill: t.stageBg, radius: 28 });
  b.image(rStage, { assetPath: t.stageImg, name: "ChatCielPic", x: 0, y: 8, width: 364, height: 485 });
  b.pill(rStage, { x: 18, y: 18, width: 154, height: 30, label: "Mood: Caring Active", bg: t.overlayBg, border: t.borderDefault, color: t.amber, size: 10.5 });

  const rDock = b.frame(rStage, { name: "ChatCielControls", x: 0, y: 478, width: 364, height: 434, fill: t.surface, stroke: t.borderSubtle, radius: 28 });
  b.text(rDock, { x: 22, y: 22, width: 320, text: "Ciel · Live Presence", size: 18, weight: 700, color: t.textPrimary });
  b.text(rDock, { x: 22, y: 48, width: 320, text: "Mirror 2 arah via 1 tabel Neon & Telegram Ciel HQ. Media foto disimpan sebagai Telegram file_id (0 MB DB).", size: 12, weight: 400, color: t.textMuted, lineHeight: "145%" });

  b.pill(rDock, { x: 22, y: 106, width: 96, height: 30, label: "Caring Mode", bg: t.amber, color: t.amberInk, size: 10.5 });
  b.pill(rDock, { x: 126, y: 106, width: 110, height: 30, label: "Tsundere Mode", bg: t.elevated, border: t.borderDefault, color: t.textSecondary, size: 10.5 });

  const sumBox = b.frame(rDock, { name: "QuickSummary", x: 22, y: 154, width: 320, height: 118, fill: t.inset, stroke: t.borderSubtle, radius: 20 });
  b.text(sumBox, { x: 16, y: 14, width: 288, text: "Konteks Aktif di Memori Ciel", size: 12.5, weight: 700, color: t.textPrimary });
  b.text(sumBox, { x: 16, y: 40, width: 288, text: "• Kalori: 1.485 / 2.050 (Strava -320)\n• Jatah aman kas: Rp 68.500\n• Sholat berikutnya: Maghrib 17:58", size: 11.5, weight: 500, color: t.textSecondary, lineHeight: "155%" });

  b.button(rDock, { x: 22, y: 292, width: 320, height: 44, label: "Rekap Akhir Hari (0 Token)", bg: t.amber, color: t.amberInk, radius: 22 });
  b.button(rDock, { x: 22, y: 348, width: 320, height: 42, label: "Buka Group Telegram Ciel HQ", bg: t.elevated, border: t.borderDefault, color: t.textPrimary, radius: 21 });
}

/* ============================================================================
 * PAGE 4: HEALTH, SCANNER FLOW & CRAVING / WATCH FIT 5 (4 SCREENS)
 * ========================================================================== */
function buildHealthPage(b, t, { name, x, y }) {
  const root = b.createRootFrame({ name, x, y, width: 1440, height: 960, fill: t.canvas });
  b.floatingRail(root, t, "health");

  b.text(root, { x: 112, y: 28, width: 340, text: "Body & Calorie AI", size: 26, weight: 700, color: t.textPrimary });
  b.pill(root, { x: 778, y: 30, width: 194, height: 32, label: "Target Cut · 2.050 kcal", bg: t.surface, border: t.borderSubtle, color: t.amber, size: 11 });

  const bodyCard = b.frame(root, { name: "BodyOverviewDark", x: 112, y: 84, width: 430, height: 300, fill: "#17151D", radius: 26, clip: true, shadow: t.shadow });
  b.text(bodyCard, { x: 24, y: 20, width: 220, text: "Body Overview", size: 16, weight: 700, color: "#F5F1E8" });
  b.statusPill(bodyCard, TOKENS.night, { x: 300, y: 18, width: 106, height: 26, label: "Defisit -565", dotColor: TOKENS.night.sage, size: 10, mono: true });
  b.radialSegmentedDial(bodyCard, TOKENS.night, { x: 24, y: 54, size: 174, activeTicks: 20, centerVal: "1.485", centerUnit: "kcal masuk" });
  b.text(bodyCard, { x: 18, y: 256, width: 202, text: "Base 2.050 · Burn -320 · Net -885", size: 9.5, weight: 600, color: "#C5BEB8", mono: true });

  [
    { l: "Protein", p: "80%", r: 0.80, c: TOKENS.night.tone1 },
    { l: "Carbo", p: "77%", r: 0.77, c: TOKENS.night.tone2 },
    { l: "Fiber", p: "73%", r: 0.73, c: TOKENS.night.tone3 },
  ].forEach((br, i) => {
    const ry = 66 + i * 72;
    b.miniRing(bodyCard, TOKENS.night, { x: 224, y: ry, size: 52, ratio: br.r, color: br.c });
    b.text(bodyCard, { x: 288, y: ry + 8, width: 120, text: br.l, size: 13, weight: 700, color: "#F5F1E8" });
    b.text(bodyCard, { x: 288, y: ry + 28, width: 120, text: `${br.p} target`, size: 11, weight: 500, color: "#878191", mono: true });
  });

  [
    { t: "Air Minum", v: "2.100 ml", s: "Target 2.5L", dot: t.tone2 },
    { t: "Berat Badan", v: "71.4 kg", s: "-0.4 kg 7d avg", dot: t.sage },
    { t: "Lingkar Perut", v: "86 cm", s: "WHO Asia < 90", dot: t.amber },
    { t: "Watch Fit 5", v: "320 kcal", s: "5.2 km · Burn (Strava)", dot: t.tone2 },
  ].forEach((tg, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const card = b.softCard(root, t, { name: `DailyTarget_${i}`, x: 562 + col * 212, y: 84 + row * 156, width: 198, height: 144, radius: 22 });
    b.rect(card, { name: "IconDot", x: 18, y: 18, width: 32, height: 32, fill: t.elevated, stroke: t.borderSubtle, radius: 10 });
    b.ellipse(card, { name: "Dot", x: 30, y: 30, width: 8, height: 8, fill: tg.dot });
    b.text(card, { x: 60, y: 24, width: 124, text: tg.t, size: 13, weight: 700, color: t.textPrimary });
    b.text(card, { x: 18, y: 70, width: 162, text: tg.v, size: 22, weight: 700, color: t.textPrimary, mono: true });
    b.text(card, { x: 18, y: 104, width: 162, text: tg.s, size: 11, weight: 500, color: t.textMuted });
  });

  const scan = b.softCard(root, t, { name: "ScannerPhotoCard", x: 112, y: 404, width: 860, height: 254 });
  b.photoCard(scan, t, { name: "ScanDish", assetPath: ASSETS.mealLunch, x: 20, y: 20, width: 254, height: 214, radius: 18, badgeText: "565 kcal", badgeColor: t.amber });
  b.text(scan, { x: 296, y: 22, width: 360, text: "AI Calorie Scanner · Makanan Indo", size: 18, weight: 700, color: t.textPrimary });
  b.statusPill(scan, t, { x: 726, y: 20, width: 114, height: 26, label: "TKPI Verified", dotColor: t.sage, size: 10 });
  b.text(scan, { x: 296, y: 52, width: 540, text: "Nasi 150g + Ayam Bakar Dada + Tumis Kangkung + Es Teh Tawar", size: 13, weight: 500, color: t.textSecondary });
  [
    { n: "Protein", v: "42g", r: 0.78, c: t.tone1 },
    { n: "Carbs", v: "64g", r: 0.65, c: t.tone2 },
    { n: "Fat", v: "14g", r: 0.40, c: t.tone3 },
    { n: "Fiber", v: "6g", r: 0.55, c: t.tone2 },
  ].forEach((m, i) => {
    const my = 92 + i * 26;
    b.text(scan, { x: 296, y: my, width: 76, text: m.n, size: 12, weight: 600, color: t.textMuted });
    b.progressBar(scan, t, { x: 374, y: my + 4, width: 396, height: 8, ratio: m.r, fillColor: m.c });
    b.text(scan, { x: 780, y: my, width: 60, text: m.v, size: 12, weight: 700, color: t.textPrimary, mono: true, align: "right" });
  });
  b.button(scan, { x: 296, y: 202, width: 152, height: 36, label: "Simpan Log", bg: t.amber, color: t.amberInk });
  b.button(scan, { x: 460, y: 202, width: 120, height: 36, label: "1/2 Porsi", bg: t.elevated, border: t.borderSubtle, color: t.textPrimary });
  b.button(scan, { x: 592, y: 202, width: 164, height: 36, label: "Favorit (0 Token)", bg: t.elevated, border: t.borderSubtle, color: t.textSecondary });

  const c1 = b.softCard(root, t, { name: "RokokTapering", x: 112, y: 678, width: 274, height: 258 });
  b.text(c1, { x: 20, y: 20, width: 234, text: "Kontrol Rokok", size: 16, weight: 700, color: t.textPrimary });
  b.text(c1, { x: 20, y: 52, width: 234, text: "1 / 4 batang", size: 24, weight: 700, color: t.textPrimary, mono: true });
  b.text(c1, { x: 20, y: 86, width: 234, text: "Hemat Rp 185.000", size: 13, weight: 600, color: t.sage });
  for (let s = 0; s < 4; s++) {
    b.rect(c1, { name: `RS_${s}`, x: 20 + s * 60, y: 124, width: 52, height: 10, fill: s === 0 ? t.amber : t.inset, stroke: s === 0 ? t.amber : t.borderSubtle, radius: 5 });
  }
  b.button(c1, { x: 20, y: 192, width: 234, height: 42, label: "/craving · Tahan 3m", bg: t.elevated, border: t.coralBorder, color: t.coral });

  const c2 = b.softCard(root, t, { name: "HabitMatrix", x: 405, y: 678, width: 274, height: 258 });
  b.text(c2, { x: 20, y: 20, width: 234, text: "Habit Random · 14d", size: 16, weight: 700, color: t.textPrimary });
  b.text(c2, { x: 20, y: 54, width: 150, text: "BAB Tanpa HP", size: 12, weight: 600, color: t.textSecondary });
  b.text(c2, { x: 180, y: 54, width: 74, text: "5/7", size: 12, weight: 700, color: t.textPrimary, mono: true, align: "right" });
  b.heatmapDots(c2, t, { x: 20, y: 76, states: [1, 1, 2, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 0], dotSize: 16, gap: 6 });
  b.text(c2, { x: 20, y: 132, width: 150, text: "Scroll < 30m", size: 12, weight: 600, color: t.textSecondary });
  b.text(c2, { x: 180, y: 132, width: 74, text: "4/7", size: 12, weight: 700, color: t.textPrimary, mono: true, align: "right" });
  b.heatmapDots(c2, t, { x: 20, y: 154, states: [1, 2, 1, 2, 1, 1, 1, 2, 1, 1, 2, 1, 1, 0], dotSize: 16, gap: 6 });
  b.button(c2, { x: 20, y: 204, width: 234, height: 34, label: "v Check-in Bersih Hari Ini", bg: t.amberTint, border: t.amberBorder, color: t.amber, size: 11, radius: 17 });

  const c3 = b.softCard(root, t, { name: "SleepCard", x: 698, y: 678, width: 274, height: 258, fill: "#17151D" });
  b.text(c3, { x: 20, y: 20, width: 234, text: "Sleep Tracker", size: 16, weight: 700, color: "#F5F1E8" });
  b.text(c3, { x: 20, y: 56, width: 234, text: "6j 45m", size: 28, weight: 700, color: TOKENS.night.amber, mono: true });
  b.text(c3, { x: 20, y: 94, width: 234, text: "23:15 - 06:00 · Target >= 7j", size: 12, weight: 500, color: "#878191" });
  b.progressBar(c3, TOKENS.night, { x: 20, y: 132, width: 234, height: 10, ratio: 6.75 / 8, fillColor: TOKENS.night.amber });
  b.button(c3, { x: 20, y: 192, width: 234, height: 42, label: "Mulai Tidur / v Tepat", bg: "#221F2A", border: "#332E3F", color: "#F5F1E8" });

  const rPanel = b.softCard(root, t, { name: "RightMealPlanPanel", x: 992, y: 24, width: 424, height: 912, radius: 28 });
  b.text(rPanel, { x: 26, y: 26, width: 240, text: "My Meal Plan", size: 22, weight: 700, color: t.textPrimary });
  b.button(rPanel, { x: 356, y: 20, width: 42, height: 42, label: "+", bg: t.amber, color: t.amberInk, size: 20, radius: 21 });
  b.pill(rPanel, { x: 26, y: 78, width: 372, height: 38, label: "Rab, 9 Desember 2026", bg: t.inset, border: t.borderSubtle, color: t.textPrimary, size: 12 });

  [
    { name: "Breakfast", time: "07:00 - 07:45", kcal: "290 kcal", photos: [ASSETS.mealBreakfast, ASSETS.mealDinner] },
    { name: "Lunch", time: "12:30 - 13:15", kcal: "565 kcal", photos: [ASSETS.mealLunch, ASSETS.mealBreakfast, ASSETS.mealDinner] },
    { name: "Dinner", time: "18:30 - 19:15", kcal: "400 kcal", photos: [ASSETS.mealDinner, ASSETS.mealLunch] },
  ].forEach((pr, idx) => {
    const py = 136 + idx * 144;
    const card = b.frame(rPanel, { name: `Plan_${pr.name}`, x: 26, y: py, width: 372, height: 126, fill: t.inset, stroke: t.borderSubtle, radius: 22 });
    b.text(card, { x: 18, y: 16, width: 140, text: pr.name, size: 15, weight: 700, color: t.textPrimary });
    b.text(card, { x: 214, y: 18, width: 140, text: pr.time, size: 11, weight: 500, color: t.textMuted, mono: true, align: "right" });
    b.stackedMealCircles(card, t, { x: 18, y: 54, circleSize: 44, photos: pr.photos });
    b.text(card, { x: 230, y: 66, width: 124, text: pr.kcal, size: 16, weight: 700, color: t.amber, mono: true, align: "right" });
  });

  const ana = b.frame(rPanel, { name: "CaloriesAnalysis", x: 26, y: 582, width: 372, height: 304, fill: t.inset, stroke: t.borderSubtle, radius: 24 });
  b.text(ana, { x: 20, y: 20, width: 220, text: "Calories Analysis", size: 16, weight: 700, color: t.textPrimary });
  [
    { l: "Protein", p: "80.0%", r: 0.80, c: t.tone1 },
    { l: "Carbo", p: "77.1%", r: 0.77, c: t.tone2 },
    { l: "Fiber", p: "73.3%", r: 0.73, c: t.tone2 },
    { l: "Fat", p: "68.5%", r: 0.68, c: t.tone3 },
  ].forEach((ab, i) => {
    const ay = 66 + i * 56;
    b.text(ana, { x: 20, y: ay, width: 140, text: ab.l, size: 13, weight: 600, color: t.textSecondary });
    b.text(ana, { x: 252, y: ay, width: 100, text: ab.p, size: 13, weight: 700, color: t.textPrimary, mono: true, align: "right" });
    b.progressBar(ana, t, { x: 20, y: ay + 24, width: 332, height: 9, ratio: ab.r, fillColor: ab.c });
  });
}

function buildHealthScannerFlow(b, t, { name, x, y }) {
  const root = b.createRootFrame({ name, x, y, width: 1440, height: 960, fill: t.canvas });
  b.floatingRail(root, t, "health");

  b.text(root, { x: 112, y: 26, width: 540, text: "Alur Scanner Kalori Indo & Saved Meals", size: 26, weight: 700, color: t.textPrimary });
  b.text(root, { x: 112, y: 58, width: 640, text: "4 Lapis: Foto/Caption -> TKPI Kemenkes RI -> Max 1 Hidden Calorie Check -> Favorit 0 Token AI.", size: 12.5, weight: 400, color: t.textMuted });

  // Column 1: Step 1 Upload Foto / OCR Label Kemasan (x: 112, w: 420, h: 836)
  const s1 = b.softCard(root, t, { name: "ScanStep1", x: 112, y: 98, width: 420, height: 836, radius: 26 });
  b.statusPill(s1, t, { x: 22, y: 22, width: 140, height: 26, label: "LANGKAH 1 · INPUT", dotColor: t.amber, size: 10 });
  b.text(s1, { x: 22, y: 60, width: 376, text: "Foto Piring / Label Kemasan", size: 18, weight: 700, color: t.textPrimary });
  b.photoCard(s1, t, { name: "ScanPreview", assetPath: ASSETS.mealLunch, x: 22, y: 102, width: 376, height: 230, radius: 18, badgeText: "Vision 1.2s", badgeColor: t.amber });

  const cap = b.frame(s1, { name: "CapBox", x: 22, y: 350, width: 376, height: 76, fill: t.inset, stroke: t.borderDefault, radius: 16 });
  b.text(cap, { x: 14, y: 12, width: 348, text: "Caption Opsional: \"Nasi 1 centong, ayam dada bakar, es teh tawar 25k\"", size: 12.5, weight: 500, color: t.textPrimary, lineHeight: "145%" });

  b.text(s1, { x: 22, y: 446, width: 376, text: "Favorit 1-Tap (0 Token AI)", size: 15, weight: 700, color: t.textPrimary });
  [
    { n: "Sarapan: 2 Telur Rebus + Roti", k: "290 kcal · P 18g" },
    { n: "Warteg: Nasi + Ayam Dada + Sayur", k: "565 kcal · P 42g" },
    { n: "Makan Malam: Tahu Kukus + Ayam", k: "400 kcal · P 39g" },
  ].forEach((sv, i) => {
    const row = b.frame(s1, { name: `Saved_${i}`, x: 22, y: 482 + i * 74, width: 376, height: 60, fill: t.inset, stroke: t.borderSubtle, radius: 14 });
    b.text(row, { x: 14, y: 10, width: 250, text: sv.n, size: 12, weight: 700, color: t.textPrimary });
    b.text(row, { x: 14, y: 32, width: 220, text: sv.k, size: 11, weight: 500, color: t.textMuted, mono: true });
    b.pill(row, { x: 294, y: 16, width: 68, height: 26, label: "Log 1x", bg: t.amber, color: t.amberInk, size: 10 });
  });
  b.button(s1, { x: 22, y: 764, width: 376, height: 44, label: "Atau Scan Tabel Gizi Kemasan (OCR)", bg: t.elevated, border: t.borderDefault, color: t.textPrimary, radius: 22 });

  // Column 2: Step 2 Hidden Calorie Clarify (max 1 question!) (x: 552, w: 420, h: 836)
  const s2 = b.softCard(root, t, { name: "ScanStep2", x: 552, y: 98, width: 420, height: 836, radius: 26 });
  b.statusPill(s2, t, { x: 22, y: 22, width: 170, height: 26, label: "LANGKAH 2 · VALIDASI", dotColor: t.coral, size: 10 });
  b.text(s2, { x: 22, y: 60, width: 376, text: "Cek Kalori Tersembunyi", size: 18, weight: 700, color: t.textPrimary });
  b.text(s2, { x: 22, y: 90, width: 376, text: "Maksimal hanya 1 pertanyaan klarifikasi bila ada komponen tinggi lemak/gula tersembunyi.", size: 12, weight: 400, color: t.textMuted, lineHeight: "145%" });

  const cq = b.frame(s2, { name: "CielClarifyBox", x: 22, y: 148, width: 376, height: 260, fill: t.elevated, stroke: t.amberBorder, strokeWeight: 1.5, radius: 22 });
  b.avatar(cq, t, 18, 18, 42, t.amber);
  b.text(cq, { x: 74, y: 20, width: 280, text: "Ciel · 1 Klarifikasi Cepat", size: 14, weight: 700, color: t.amber });
  b.text(cq, { x: 18, y: 74, width: 340, text: "\"Kangkungnya ditumis berminyak banget gak, dan es tehnya tawar atau manis?\"", size: 13.5, weight: 600, color: t.textPrimary, lineHeight: "150%" });
  b.button(cq, { x: 18, y: 144, width: 340, height: 38, label: "Tumis ringan + Teh tawar (+45 kcal)", bg: t.amber, border: t.amber, color: t.amberInk, size: 11.5 });
  b.button(cq, { x: 18, y: 194, width: 340, height: 38, label: "Banyak minyak + Teh manis (+170 kcal)", bg: t.inset, border: t.borderDefault, color: t.textSecondary, size: 11.5 });

  // TKPI Grounding Breakdown Table inside Step 2
  const tkpi = b.frame(s2, { name: "TkpiBreakdown", x: 22, y: 428, width: 376, height: 380, fill: t.inset, stroke: t.borderSubtle, radius: 22 });
  b.text(tkpi, { x: 18, y: 18, width: 340, text: "Referensi Porsi TKPI Kemenkes RI", size: 14, weight: 700, color: t.textPrimary });
  [
    { itm: "Nasi Putih (1.5 centong / 150g)", k: "195 kcal" },
    { itm: "Ayam Bakar Dada Tanpa Kulit", k: "245 kcal" },
    { itm: "Tumis Kangkung + Sambal", k: "125 kcal" },
    { itm: "Es Teh Tawar", k: "0 kcal" },
  ].forEach((ti, i) => {
    const row = b.frame(tkpi, { name: `TK_${i}`, x: 16, y: 58 + i * 54, width: 344, height: 44, fill: t.surface, radius: 12 });
    b.text(row, { x: 12, y: 13, width: 230, text: ti.itm, size: 11.5, weight: 600, color: t.textPrimary });
    b.text(row, { x: 250, y: 13, width: 82, text: ti.k, size: 12, weight: 700, color: t.amber, mono: true, align: "right" });
  });
  b.text(tkpi, { x: 18, y: 294, width: 340, text: "Cross-Log Finance terdeteksi: -Rp 25.000 otomatis di-link ke Diablo Finance BNI.", size: 11.5, weight: 600, color: t.textSecondary, lineHeight: "145%" });

  // Column 3: Step 3 Saved Log & Adaptive Check (x: 992, w: 424, h: 836)
  const s3 = b.softCard(root, t, { name: "ScanStep3", x: 992, y: 98, width: 424, height: 836, radius: 26 });
  b.statusPill(s3, t, { x: 22, y: 22, width: 164, height: 26, label: "LANGKAH 3 · LOGGED", dotColor: t.sage, size: 10 });
  b.text(s3, { x: 22, y: 60, width: 380, text: "Tercatat ke Health & Kas!", size: 18, weight: 700, color: t.textPrimary });
  b.radialSegmentedDial(s3, t, { x: 120, y: 104, size: 184, activeTicks: 21, centerVal: "1.485", centerUnit: "kcal / 2.050" });

  [
    { l: "Protein Harian (ISSN 1.9g/kg)", v: "108 / 135 g", r: 0.80, c: t.tone1 },
    { l: "Sisa Anggaran Kalori Malam", v: "565 kcal tersisa", r: 0.72, c: t.tone2 },
    { l: "Cross-Log Kas Diablo", v: "Sisa Jatah Rp 68.500", r: 0.33, c: t.tone3 },
  ].forEach((rs, i) => {
    const box = b.frame(s3, { name: `Res_${i}`, x: 22, y: 312 + i * 94, width: 380, height: 78, fill: t.inset, stroke: t.borderSubtle, radius: 18 });
    b.text(box, { x: 16, y: 12, width: 220, text: rs.l, size: 12, weight: 600, color: t.textSecondary });
    b.text(box, { x: 16, y: 32, width: 220, text: rs.v, size: 14, weight: 700, color: t.textPrimary, mono: true });
    b.progressBar(box, t, { x: 16, y: 58, width: 348, height: 7, ratio: rs.r, fillColor: rs.c });
  });

  b.button(s3, { x: 22, y: 646, width: 380, height: 42, label: "Simpan Menu Ini ke Favorit (0 Token)", bg: t.elevated, border: t.borderDefault, color: t.textPrimary });
  b.button(s3, { x: 22, y: 702, width: 380, height: 42, label: "Buka di #health Telegram Group", bg: t.surface, border: t.borderSubtle, color: t.textSecondary });
  b.button(s3, { x: 22, y: 760, width: 380, height: 48, label: "Kembali ke Health Overview ->", bg: t.amber, color: t.amberInk, radius: 24 });
}

function buildHealthCravingWatchFlow(b, t, { name, x, y }) {
  const root = b.createRootFrame({ name, x, y, width: 1440, height: 960, fill: t.canvas });
  b.floatingRail(root, t, "health");

  b.text(root, { x: 112, y: 26, width: 560, text: "/craving SOS & Huawei Watch Fit 5 Sync", size: 26, weight: 700, color: t.textPrimary });
  b.text(root, { x: 112, y: 58, width: 640, text: "Intervensi darurat anti-kambuh 3 menit + proteksi kalibrasi kalori smartwatch.", size: 12.5, weight: 400, color: t.textMuted });

  // Left: /craving 3-Min Emergency Flow + Trigger Heatmap
  const left = b.softCard(root, t, { name: "CravingSosCard", x: 112, y: 98, width: 642, height: 836, radius: 28 });
  b.statusPill(left, t, { x: 24, y: 22, width: 156, height: 26, label: "TOMBOL DARURAT", dotColor: t.coral, size: 10 });
  b.text(left, { x: 24, y: 58, width: 420, text: "/craving · Timer Distraksi 3 Menit", size: 20, weight: 700, color: t.textPrimary });

  const timerBox = b.frame(left, { name: "TimerHero", x: 24, y: 102, width: 594, height: 220, fill: "#16141C", stroke: t.borderDefault, radius: 24 });
  b.radialSegmentedDial(timerBox, TOKENS.night, { x: 24, y: 22, size: 176, activeTicks: 18, centerVal: "02:14", centerUnit: "napas 4-4-6" });
  b.text(timerBox, { x: 224, y: 28, width: 344, text: "Ciel (Tsundere-Caring):", size: 13, weight: 700, color: TOKENS.night.amber });
  b.text(timerBox, { x: 224, y: 54, width: 344, text: "\"Tahan 3 menit aja! Dorongan nikotin memuncak cuma sebentar. Minum air putih dingin sekarang, udah hemat Rp 185.000 bulan ini lho!\"", size: 13.5, weight: 600, color: "#F5F1E8", lineHeight: "150%" });
  b.button(timerBox, { x: 224, y: 154, width: 192, height: 38, label: "Aku Menang (Log)", bg: TOKENS.night.amber, color: "#17141C" });
  b.button(timerBox, { x: 428, y: 154, width: 140, height: 38, label: "Buka #health Chat", bg: "#221F2A", border: "#332E3F", color: "#F5F1E8" });

  b.text(left, { x: 24, y: 346, width: 320, text: "Catat Pemicu Craving (Analisis Mingguan)", size: 15, weight: 700, color: t.textPrimary });
  ["Stres Kerja", "Bosan / Bengong", "Habis Makan", "Begadang > 23:00"].forEach((tr, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    b.pill(left, { x: 24 + col * 302, y: 382 + row * 48, width: 292, height: 38, label: tr, bg: i === 2 ? t.amberTint : t.inset, border: i === 2 ? t.amber : t.borderSubtle, color: i === 2 ? t.amber : t.textPrimary, size: 12 });
  });

  const heatBox = b.frame(left, { name: "TriggerInsight", x: 24, y: 492, width: 594, height: 316, fill: t.inset, stroke: t.borderSubtle, radius: 22 });
  b.text(heatBox, { x: 20, y: 18, width: 420, text: "Pola Jam Rawan & Aksi Fisik HP", size: 15, weight: 700, color: t.textPrimary });
  b.text(heatBox, { x: 20, y: 48, width: 554, text: "• Jam rawan terbanyak: 22:00 - 23:30 (Habis Kerja + Scroll)\n• Digital Wellbeing otomatis Grayscale jam 22:30 WIB\n• Aturan WC: HP wajib ditaruh di meja (Streak 5/7 hari bersih)\n• Konversi tabungan rokok bulan ini: +Rp 185.000 -> Saqu Utama", size: 12.5, weight: 500, color: t.textSecondary, lineHeight: "165%" });
  b.heatmapDots(heatBox, t, { x: 20, y: 182, states: [1, 1, 2, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 0], dotSize: 18, gap: 7 });
  b.text(heatBox, { x: 20, y: 268, width: 420, text: "Minggu ini: 18/21 slot menang · Tapering ke 3 batang mulai Senin.", size: 11.5, weight: 600, color: t.textSecondary });

  // Right: Huawei Watch Fit 5 -> Strava Webhook Detail
  const right = b.softCard(root, t, { name: "WatchFit5Card", x: 774, y: 98, width: 642, height: 836, radius: 28 });
  b.statusPill(right, t, { x: 24, y: 22, width: 176, height: 26, label: "HUAWEI WATCH FIT 5", dotColor: t.sage, size: 10 });
  b.text(right, { x: 24, y: 58, width: 460, text: "Strava Webhook & Bridge Kebiasaan", size: 20, weight: 700, color: t.textPrimary });

  const stravaCard = b.frame(right, { name: "WorkoutSync", x: 24, y: 102, width: 594, height: 244, fill: t.inset, stroke: t.borderSubtle, radius: 22 });
  b.text(stravaCard, { x: 20, y: 18, width: 320, text: "Lari Pagi · Outdoor Run (Synced 06:42)", size: 16, weight: 700, color: t.textPrimary });
  b.pill(stravaCard, { x: 454, y: 16, width: 120, height: 26, label: "Strava Live", bg: t.amberTint, border: t.amberBorder, color: t.amber, size: 10 });
  [
    { l: "Jarak Tempuh", v: "5.20 km" },
    { l: "Durasi & Pace", v: "31m 14s (6'00\")" },
    { l: "Detak Jantung Avg", v: "152 bpm" },
    { l: "Watch Burn (Info Saja)", v: "348 kcal" },
  ].forEach((wm, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const tile = b.frame(stravaCard, { name: `WM_${i}`, x: 20 + col * 282, y: 58 + row * 82, width: 272, height: 70, fill: t.surface, radius: 14 });
    b.text(tile, { x: 14, y: 10, width: 244, text: wm.l, size: 11, weight: 500, color: t.textMuted });
    b.text(tile, { x: 14, y: 32, width: 244, text: wm.v, size: 16, weight: 700, color: t.textPrimary, mono: true });
  });

  // Safe Guard Policy Box
  const guard = b.frame(right, { name: "SafeGuardBox", x: 24, y: 368, width: 594, height: 158, fill: t.amberTint, stroke: t.amberBorder, radius: 22 });
  b.text(guard, { x: 20, y: 18, width: 554, text: "Kebijakan Medis Anti-Overestimate Smartwatch", size: 14.5, weight: 700, color: t.amber });
  b.text(guard, { x: 20, y: 46, width: 554, text: "Kajian klinis membuktikan kalori terbakar jam pintar sering overestimate 25–80%. Karena itu target makanmu tetap 2.050 kcal dan TIDAK otomatis dinaikkan sebesar +348 kcal agar progress cutting akurat.", size: 12.5, weight: 500, color: t.textPrimary, lineHeight: "150%" });

  // Telegram Quick-Reply Watch Spec
  const qr = b.frame(right, { name: "WatchQuickReply", x: 24, y: 548, width: 594, height: 260, fill: t.inset, stroke: t.borderSubtle, radius: 22 });
  b.text(qr, { x: 20, y: 18, width: 420, text: "Alur Interaksi Telegram dari Pergelangan Tangan", size: 14.5, weight: 700, color: t.textPrimary });
  b.text(qr, { x: 20, y: 50, width: 554, text: "1. DIDUKUNG DI WATCH FIT 5: Terima notifikasi sholat, reminder minum/rokok, serta balas 1-tap Quick Reply (\"Sudah\", \"Aman\", Emoji, Keyboard mini).\n\n2. BATASAN HARMONYOS: Gunakan quick-reply teks di jam atau ketik langsung lewat Telegram HP saat ingin input detail ke Ciel.", size: 12.5, weight: 400, color: t.textSecondary, lineHeight: "155%" });
  b.button(qr, { x: 20, y: 198, width: 268, height: 40, label: "Uji Kirim Notif ke Jam", bg: t.amber, color: t.amberInk });
  b.button(qr, { x: 304, y: 198, width: 270, height: 40, label: "Kelola Preset Quick Reply", bg: t.surface, border: t.borderDefault, color: t.textPrimary });
}

/* ============================================================================
 * PAGE 5: TASK & KANBAN BOARD + TASK MODAL (2 SCREENS)
 * ========================================================================== */
function buildKanbanPage(b, t, { name, x, y }) {
  const root = b.createRootFrame({ name, x, y, width: 1440, height: 960, fill: t.canvas });
  b.floatingRail(root, t, "board");

  b.text(root, { x: 112, y: 28, width: 340, text: "Task & Kanban Board", size: 26, weight: 700, color: t.textPrimary });
  ["Semua", "Kantor", "Project", "Learn", "Personal", "Deadline"].forEach((fl, i) => {
    const act = i === 0;
    b.pill(root, { x: 472 + i * 94, y: 30, width: 86, height: 32, label: fl, bg: act ? t.amber : t.surface, border: act ? t.amber : t.borderSubtle, color: act ? t.amberInk : t.textSecondary, size: 11 });
  });
  b.button(root, { x: 1276, y: 28, width: 140, height: 38, label: "+ Tugas Baru", bg: t.amber, color: t.amberInk });

  const coach = b.softCard(root, t, { name: "KanbanCielCoach", x: 112, y: 84, width: 1304, height: 74, radius: 22 });
  b.avatar(coach, t, 18, 15, 44, t.amber);
  b.text(coach, { x: 76, y: 15, width: 980, text: "Ciel: Selesaikan 2 task Kantor & Project di Fokus Sekarang dulu, lalu lanjut modul React sebelum due besok.", size: 14, weight: 600, color: t.textPrimary });
  b.text(coach, { x: 76, y: 39, width: 720, text: "Tracking bebas: tugas kantor, side-project mandiri, backlog belajar, & deadline.", size: 12, weight: 400, color: t.textMuted });
  b.statusPill(coach, t, { x: 1114, y: 23, width: 170, height: 28, label: "Gemini Advisor · Text", dotColor: t.amber, size: 10.5 });

  const cols = [
    {
      title: "Backlog / Hari Ini",
      count: "3",
      cards: [
        { tag: "Project", title: "Setup Cron Tick & Webhook Ciel", meta: "Side-project · Target minggu ini", prog: 0.45 },
        { tag: "Kantor", title: "Review PR Payment Settlement", meta: "Sprint kantor · Menunggu QA", prog: 0.7 },
        { tag: "Deadline", title: "Fisch · Limited Event Quest", meta: "Outdated 14 jam lagi · Tag: Game", prog: 0.5 },
      ],
    },
    {
      title: "Fokus Sekarang",
      count: "2",
      highlight: true,
      cards: [
        { tag: "Kantor", title: "Refactor Auth Middleware API", meta: "Target selesai 17:00 WIB", prog: 0.75 },
        { tag: "Learn", title: "React 2.4 Ecosystem & Element", meta: "ciel-learn · Due: Besok 21:00", prog: 0.68 },
      ],
    },
    {
      title: "Review",
      count: "2",
      cards: [
        { tag: "Learn", title: "Rangkuman Saku Catatan Bab 2.4", meta: "Markdown lokal · Siap export .md", prog: 0.8 },
        { tag: "Project", title: "Audit Query Raw SQL Neon DB", meta: "Benchmark index user_id", prog: 0.65 },
      ],
    },
    {
      title: "Selesai",
      count: "3",
      cards: [
        { tag: "Kantor", title: "Fix Migration Script Staging", meta: "Merged ke main pagi ini", prog: 1.0 },
        { tag: "Project", title: "Finalisasi Desain Ciel V7", meta: "FigCraft Smooth Mimikyu", prog: 1.0 },
        { tag: "Learn", title: "Lari Pagi 5.20 km · Strava", meta: "Synced ke Ciel Health", prog: 1.0 },
      ],
    },
  ];

  cols.forEach((col, ci) => {
    const cx = 112 + ci * 331;
    const colBox = b.frame(root, { name: `Col_${col.title}`, x: cx, y: 178, width: 311, height: 758, fill: t.elevated, stroke: col.highlight ? t.amberBorder : t.borderSubtle, strokeWeight: col.highlight ? 1.5 : 1, radius: 24, clip: true });
    b.text(colBox, { x: 20, y: 18, width: 200, text: col.title, size: 15, weight: 700, color: t.textPrimary });
    b.pill(colBox, { x: 252, y: 15, width: 39, height: 26, label: col.count, bg: t.surface, color: col.highlight ? t.amber : t.textSecondary, size: 11, mono: true });

    col.cards.forEach((cd, idx) => {
      const cy = 58 + idx * 170;
      const card = b.softCard(colBox, t, { name: `KbCard_${ci}_${idx}`, x: 14, y: cy, width: 283, height: 154, radius: 18 });
      b.pill(card, { x: 16, y: 16, width: 76, height: 24, label: cd.tag, bg: t.inset, border: t.borderSubtle, color: col.highlight ? t.amber : t.textSecondary, size: 10 });
      b.avatar(card, t, 238, 14, 28, col.highlight ? t.amber : t.borderDefault);
      b.text(card, { x: 16, y: 52, width: 251, text: cd.title, size: 14, weight: 700, color: t.textPrimary, lineHeight: "135%" });
      b.text(card, { x: 16, y: 98, width: 251, text: cd.meta, size: 11, weight: 500, color: t.textMuted });
      b.progressBar(card, t, { x: 16, y: 128, width: 251, height: 6, ratio: cd.prog, fillColor: col.highlight ? t.amber : t.tone2 });
    });
  });
  return root;
}

function buildKanbanTaskModal(b, t, { name, x, y }) {
  const root = buildKanbanPage(b, t, { name, x, y });
  b.rect(root, { name: "KbScrim", x: 0, y: 0, width: 1440, height: 960, fill: "#0A0810", opacity: 0.72 });

  const modal = b.softCard(root, t, { name: "TaskDetailModal", x: 380, y: 120, width: 680, height: 720, stroke: t.amber, radius: 28 });
  b.pill(modal, { x: 28, y: 26, width: 88, height: 26, label: "Learn", bg: t.inset, border: t.borderDefault, color: t.textPrimary, size: 10.5 });
  b.pill(modal, { x: 126, y: 26, width: 142, height: 26, label: "Fokus Sekarang", bg: t.amberTint, border: t.amberBorder, color: t.amber, size: 10.5 });
  b.button(modal, { x: 616, y: 22, width: 36, height: 36, label: "X", bg: t.elevated, color: t.textPrimary, size: 12, radius: 18 });

  b.text(modal, { x: 28, y: 68, width: 624, text: "React 2.4 Ecosystem & Element", size: 22, weight: 700, color: t.textPrimary });
  b.text(modal, { x: 28, y: 100, width: 624, text: "Terkait modul belajar ciel-learn + Saku Catatan .md lokal (Mode Kanan / Bawah).", size: 12.5, weight: 400, color: t.textMuted });

  // Sub-tasks Checklist
  const subBox = b.frame(modal, { name: "SubTasks", x: 28, y: 144, width: 624, height: 214, fill: t.inset, stroke: t.borderSubtle, radius: 20 });
  b.text(subBox, { x: 18, y: 16, width: 320, text: "Checklist Langkah (2 / 3 Selesai)", size: 13.5, weight: 700, color: t.textPrimary });
  [
    { t: "Baca artikel React Ecosystem & bedah diagram core", done: true },
    { t: "Ketik ulang contoh React element JSX di sandbox", done: true },
    { t: "Selesaikan Kuis 2.6 (>= 75%) & rapikan Saku Catatan (.md)", done: false },
  ].forEach((sb, i) => {
    const r = b.frame(subBox, { name: `Sub_${i}`, x: 18, y: 52 + i * 50, width: 588, height: 42, fill: t.surface, radius: 12 });
    b.ellipse(r, { name: "Chk", x: 14, y: 12, width: 18, height: 18, fill: sb.done ? t.amber : "none", stroke: sb.done ? t.amber : t.borderDefault, strokeWeight: 2 });
    b.text(r, { x: 44, y: 13, width: 520, text: sb.t, size: 12, weight: sb.done ? 500 : 700, color: sb.done ? t.textMuted : t.textPrimary });
  });

  // Integrations: Quest Alert + Reminder Schedule
  const rGate = b.frame(modal, { name: "QuestAlert", x: 28, y: 378, width: 302, height: 128, fill: t.inset, stroke: t.borderSubtle, radius: 18 });
  b.text(rGate, { x: 18, y: 16, width: 266, text: "Terkait Quest Alert", size: 13, weight: 700, color: t.amber });
  b.text(rGate, { x: 18, y: 42, width: 266, text: "Setelah Fokus selesai, keburu klaim Fisch Event Quest (berakhir 14 jam lagi).", size: 12, weight: 500, color: t.textPrimary, lineHeight: "145%" });

  const remBox = b.frame(modal, { name: "RemSched", x: 350, y: 378, width: 302, height: 128, fill: t.inset, stroke: t.borderSubtle, radius: 18 });
  b.text(remBox, { x: 18, y: 16, width: 266, text: "Pengingat Aktif (2-Arah)", size: 13, weight: 700, color: t.textPrimary });
  b.text(remBox, { x: 18, y: 42, width: 266, text: "16:00 WIB -> Web Push PWA + Mention Ciel HQ (#learn).", size: 12, weight: 500, color: t.textMuted, lineHeight: "145%" });

  // Ciel Comment
  const cNote = b.frame(modal, { name: "ModalCiel", x: 28, y: 526, width: 624, height: 96, fill: t.elevated, stroke: t.amberBorder, radius: 18 });
  b.avatar(cNote, t, 16, 26, 42, t.amber);
  b.text(cNote, { x: 74, y: 20, width: 530, text: "Ciel: \"Tinggal Kuis 2.6 doang! Sikat sekarang biar task hari ini beres dan catatan .md rapi.\"", size: 13, weight: 600, color: t.textPrimary, lineHeight: "145%" });

  b.button(modal, { x: 28, y: 648, width: 174, height: 42, label: "Pindah -> Review", bg: t.elevated, border: t.borderDefault, color: t.textPrimary });
  b.button(modal, { x: 214, y: 648, width: 174, height: 42, label: "Buka di /learn ->", bg: t.elevated, border: t.borderDefault, color: t.textPrimary });
  b.button(modal, { x: 482, y: 648, width: 170, height: 42, label: "Tandai Selesai", bg: t.amber, color: t.amberInk });
}

/* ============================================================================
 * PAGE 6: LEARN STUDIO (2-LEVEL DICODING FIDELITY · 4 SCREENS)
 * ========================================================================== */
function renderVectorCoverArt(b, parent, kind, width, height) {
  if (kind === "react") {
    const bg = b.frame(parent, { name: "VecReactCover", x: 0, y: 0, width, height, fill: "#17151D", clip: true });
    b.ellipse(bg, { name: "Glow", x: width * 0.25, y: -30, width: width * 0.7, height: height + 60, fill: "#EBD282", opacity: 0.08 });
    b.ellipse(bg, { name: "Orbit1", x: width * 0.22, y: height * 0.12, width: width * 0.56, height: height * 0.76, fill: "none", stroke: "#B8A46F", strokeWeight: 2, opacity: 0.7 });
    b.ellipse(bg, { name: "Orbit2", x: width * 0.36, y: height * 0.04, width: width * 0.28, height: height * 0.92, fill: "none", stroke: "#6E656E", strokeWeight: 1.5, opacity: 0.55 });
    b.ellipse(bg, { name: "Core", x: Math.round(width / 2 - 14), y: Math.round(height / 2 - 14), width: 28, height: 28, fill: "#EBD282" });
    b.rect(bg, { name: "Blk1", x: 22, y: 20, width: 64, height: 24, fill: "#221F2A", stroke: "#B8A46F", radius: 6, opacity: 0.9 });
    b.rect(bg, { name: "Blk2", x: width - 86, y: height - 42, width: 64, height: 24, fill: "#272219", stroke: "#EBD282", radius: 6, opacity: 0.9 });
  } else if (kind === "english") {
    const bg = b.frame(parent, { name: "VecEngCover", x: 0, y: 0, width, height, fill: "#17151D", clip: true });
    b.ellipse(bg, { name: "Glow", x: width * 0.18, y: -20, width: width * 0.64, height: height + 40, fill: "#B8A46F", opacity: 0.08 });
    const bars = [18, 34, 52, 28, 66, 44, 72, 38, 60, 30, 48, 22];
    const startX = Math.round((width - bars.length * 18) / 2);
    bars.forEach((bh, i) => {
      const col = i % 3 === 0 ? "#EBD282" : i % 2 === 0 ? "#B8A46F" : "#6E656E";
      b.rect(bg, { name: `WaveC_${i}`, x: startX + i * 18, y: Math.round((height - bh) / 2), width: 10, height: bh, fill: col, radius: 5 });
    });
  } else if (kind === "sys") {
    const bg = b.frame(parent, { name: "VecSysCover", x: 0, y: 0, width, height, fill: "#17151D", clip: true });
    b.rect(bg, { name: "LineH", x: 64, y: Math.round(height / 2 - 1), width: width - 128, height: 2, fill: "#6E656E", opacity: 0.6 });
    b.rect(bg, { name: "N1", x: 38, y: Math.round(height / 2 - 22), width: 56, height: 44, fill: "#221F2A", stroke: "#6E656E", radius: 10 });
    b.rect(bg, { name: "N2", x: Math.round(width / 2 - 34), y: Math.round(height / 2 - 26), width: 68, height: 52, fill: "#272219", stroke: "#EBD282", radius: 12 });
    b.rect(bg, { name: "N3", x: width - 94, y: Math.round(height / 2 - 22), width: 56, height: 44, fill: "#221F2A", stroke: "#B8A46F", radius: 10 });
  } else if (kind === "diablo") {
    const bg = b.frame(parent, { name: "VecDiabloCover", x: 0, y: 0, width, height, fill: "#17151D", clip: true });
    b.ellipse(bg, { name: "Glow", x: width * 0.2, y: -30, width: width * 0.6, height: height + 50, fill: "#EBD282", opacity: 0.06 });
    const cols = [24, 38, 30, 52, 42, 68, 46];
    const bx = 46;
    cols.forEach((ch, i) => {
      const col = i === 5 ? "#EBD282" : i >= 3 ? "#B8A46F" : "#3B3645";
      b.rect(bg, { name: `Led_${i}`, x: bx + i * 44, y: height - 22 - ch, width: 22, height: ch, fill: col, radius: 6 });
    });
    b.rect(bg, { name: "LedAxis", x: 46, y: height - 18, width: width - 92, height: 2, fill: "#3B3645" });
  } else {
    const bg = b.frame(parent, { name: "VecTsCover", x: 0, y: 0, width, height, fill: "#17151D", clip: true });
    b.rect(bg, { name: "Track", x: 40, y: Math.round(height / 2 - 2), width: width - 80, height: 4, fill: "#272330", radius: 2 });
    [0, 1, 2, 3].forEach((idx) => {
      const nx = 44 + idx * Math.round((width - 110) / 3);
      b.ellipse(bg, { name: `Step_${idx}`, x: nx, y: Math.round(height / 2 - 12), width: 24, height: 24, fill: idx < 2 ? "#B8A46F" : idx === 2 ? "#EBD282" : "#3B3645" });
    });
  }
}

function renderDicodingSidebar(b, t, parent, activeNum) {
  const sb = b.frame(parent, { name: "DaftarModulSidebar", x: 0, y: 48, width: 272, height: 912, fill: "#110E17", stroke: t.borderSubtle, clip: true });
  b.text(sb, { x: 18, y: 18, width: 170, text: "Daftar Modul", size: 14, weight: 700, color: t.textPrimary });
  b.rect(sb, { name: "CollapseIcon", x: 236, y: 18, width: 18, height: 16, fill: "none", stroke: t.textMuted, strokeWeight: 1.5, radius: 3 });

  const search = b.frame(sb, { name: "CariMateriInput", x: 18, y: 50, width: 236, height: 34, fill: "#191522", stroke: t.borderDefault, radius: 8 });
  b.text(search, { x: 12, y: 9, width: 140, text: "Cari materi", size: 11.5, weight: 400, color: t.textMuted });
  b.pill(search, { x: 176, y: 6, width: 52, height: 22, label: "Ctrl+/", bg: "#292434", color: t.textMuted, size: 9.5, mono: true });

  b.progressBar(sb, t, { x: 18, y: 100, width: 236, height: 5, ratio: 0.68, fillColor: t.amber, trackColor: "#292434" });
  b.text(sb, { x: 18, y: 112, width: 130, text: "38 / 56 Materi", size: 11, weight: 500, color: t.textMuted, mono: true });
  b.text(sb, { x: 180, y: 112, width: 74, text: "68%", size: 11, weight: 600, color: t.amber, mono: true, align: "right" });

  b.text(sb, { x: 18, y: 148, width: 236, text: "v  Persiapan Belajar", size: 12, weight: 700, color: t.textPrimary });
  b.text(sb, { x: 34, y: 166, width: 140, text: "7/7 Materi", size: 10.5, weight: 400, color: t.textMuted });

  b.text(sb, { x: 18, y: 198, width: 236, text: "^  Pengenalan React", size: 12, weight: 700, color: t.textPrimary });
  b.text(sb, { x: 34, y: 216, width: 140, text: "6/6 Materi", size: 10.5, weight: 400, color: t.textMuted });

  [
    { num: "2.1", title: "Pengenalan React" },
    { num: "2.2", title: "Pengertian React" },
    { num: "2.3", title: "Alasan Memilih React" },
    { num: "2.4", title: "React Ecosystem" },
    { num: "2.5", title: "Rangkuman Pengenalan" },
    { num: "2.6", title: "Kuis Pengenalan React" },
  ].forEach((item, idx) => {
    const sy = 244 + idx * 54;
    const isAct = item.num === activeNum;
    const row = b.frame(sb, { name: `Sub_${item.num}`, x: 12, y: sy, width: 248, height: 46, fill: isAct ? "#241E30" : "none", radius: 10 });
    const chk = b.frame(row, { name: "DoneCir", x: 12, y: 13, width: 18, height: 18, fill: "#16291D", stroke: t.sage, strokeWeight: 1.5, radius: 9 });
    b.vector(chk, { name: "Tick", x: 4, y: 5, width: 10, height: 8, svgPath: "M 1 4 L 4 7 L 9 1", closed: false, stroke: t.sage, strokeWeight: 1.7 });
    b.text(row, { x: 38, y: 8, width: 198, text: item.title, size: 12, weight: isAct ? 700 : 500, color: isAct ? t.textPrimary : t.textSecondary });
    b.text(row, { x: 38, y: 26, width: 100, text: item.num, size: 10.5, weight: 500, color: isAct ? t.amber : t.textMuted, mono: true });
  });

  [
    { n: "Konsep Dasar React", m: "8/8 Materi" },
    { n: "React UI Component", m: "17/17 Materi" },
    { n: "Stateful Component", m: "15/15 Materi" },
    { n: "Proyek Akhir: Web App", m: "1/1 Materi" },
  ].forEach((mm, idx) => {
    const my = 594 + idx * 62;
    b.text(sb, { x: 18, y: my, width: 236, text: `v  ${mm.n}`, size: 12, weight: 700, color: t.textPrimary });
    b.text(sb, { x: 34, y: my + 20, width: 140, text: mm.m, size: 10.5, weight: 400, color: t.textMuted });
  });

  b.button(sb, { x: 18, y: 854, width: 236, height: 36, label: "Saku Catatan (.md) · Tersimpan", bg: "#1E1A26", border: t.amberBorder, color: t.amber, size: 11, radius: 10 });
}

function renderFocusTopBar(b, t, parent, courseTitle, noteMode = "none") {
  const bar = b.frame(parent, { name: "FocusTopBar", x: 0, y: 0, width: 1440, height: 48, fill: "#0E0C12", stroke: t.borderSubtle });
  b.text(bar, { x: 20, y: 15, width: 420, text: `<-   ${courseTitle}`, size: 13.5, weight: 700, color: t.textPrimary });
  if (noteMode === "right" || noteMode === "bottom") {
    b.pill(bar, {
      x: 916,
      y: 11,
      width: 108,
      height: 26,
      label: "Catatan: Kanan",
      bg: noteMode === "right" ? t.amber : "#1E1A26",
      border: noteMode === "right" ? t.amber : t.borderSubtle,
      color: noteMode === "right" ? t.amberInk : t.textSecondary,
      size: 10,
    });
    b.pill(bar, {
      x: 1030,
      y: 11,
      width: 68,
      height: 26,
      label: "Bawah",
      bg: noteMode === "bottom" ? t.amber : "#1E1A26",
      border: noteMode === "bottom" ? t.amber : t.borderSubtle,
      color: noteMode === "bottom" ? t.amberInk : t.textSecondary,
      size: 10,
    });
    b.pill(bar, {
      x: 1106,
      y: 11,
      width: 84,
      height: 26,
      label: "Export .md",
      bg: "#1E1A26",
      border: t.amberBorder,
      color: t.amber,
      size: 10,
    });
  }
  b.pill(bar, { x: 1200, y: 11, width: 74, height: 26, label: "Streak 7", bg: t.amberTint, border: t.amberBorder, color: t.amber, size: 10.5, mono: true });
  b.pill(bar, { x: 1282, y: 11, width: 40, height: 26, label: "Aa", bg: "#1E1A26", border: t.borderSubtle, color: t.textSecondary, size: 11 });
  b.pill(bar, { x: 1330, y: 11, width: 86, height: 26, label: "Katalog", bg: "#1E1A26", border: t.borderSubtle, color: t.textSecondary, size: 10.5 });
}

function renderEcosystemDiagram(b, parent, { x, y, width, height }) {
  const diag = b.frame(parent, { name: "VectorEcosystemDiagram", x, y, width, height, fill: "#F6EFE0", stroke: "#D5C6AA", radius: 14, clip: true });
  b.text(diag, { x: 20, y: 12, width: width - 40, text: "The React Ecosystem", size: height < 200 ? 15 : 17, weight: 700, color: "#1D1924", align: "center" });

  const nodeW = Math.min(162, Math.round(width * 0.225));
  const nodeH = height < 200 ? 36 : 40;
  const hubW = 116;
  const hubH = height < 200 ? 58 : 66;
  const lx = Math.round(width * 0.04);
  const rx = width - lx - nodeW;
  const hubX = Math.round((width - hubW) / 2);
  const ny0 = height < 200 ? 42 : 50;
  const ny2 = height - (height < 200 ? 14 : 18) - nodeH;
  const ny1 = Math.round((ny0 + ny2) / 2);
  const hubY = Math.round(ny1 + nodeH / 2 - hubH / 2);
  const hubMidY = hubY + hubH / 2;

  const leftNodes = [
    { ny: ny0, title: "UI Components", sub: "JSX & Composition", fill: "#E8F1FC", bd: "#93C5FD", col: "#1D4ED8" },
    { ny: ny1, title: "Tailwind v4", sub: "Mimikyu Tokens", fill: "#EFEAFE", bd: "#C4B5FD", col: "#6D28D9" },
    { ny: ny2, title: "Testing Tools", sub: "Vitest & Playwright", fill: "#E6F5EC", bd: "#86EFAC", col: "#15803D" },
  ];
  const rightNodes = [
    { ny: ny0, title: "State & Hooks", sub: "useState / Reducer", fill: "#FCF0D2", bd: "#E8C97F", col: "#9A6708" },
    { ny: ny1, title: "Next.js Router", sub: "RSC & Streaming", fill: "#E6F5EC", bd: "#86EFAC", col: "#15803D" },
    { ny: ny2, title: "Mobile Native", sub: "PWA / Push Sync", fill: "#FDEAE8", bd: "#FCA5A5", col: "#B91C1C" },
  ];

  leftNodes.forEach((nd, i) => {
    const x1 = lx + nodeW;
    const y1 = nd.ny + nodeH / 2;
    const x2 = hubX;
    const y2 = hubMidY;
    const vw = Math.max(1, x2 - x1);
    const vh = Math.max(1, Math.abs(y2 - y1));
    const vy = Math.min(y1, y2);
    const svg = y1 <= y2 ? `M 0 0 L ${vw} ${vh}` : `M 0 ${vh} L ${vw} 0`;
    b.vector(diag, { name: `ConnL_${i}`, x: x1, y: vy, width: vw, height: vh, svgPath: svg, closed: false, stroke: "#B5AA9D", strokeWeight: 2 });
  });

  rightNodes.forEach((nd, i) => {
    const x1 = hubX + hubW;
    const y1 = hubMidY;
    const x2 = rx;
    const y2 = nd.ny + nodeH / 2;
    const vw = Math.max(1, x2 - x1);
    const vh = Math.max(1, Math.abs(y2 - y1));
    const vy = Math.min(y1, y2);
    const svg = y2 >= y1 ? `M 0 0 L ${vw} ${vh}` : `M 0 ${vh} L ${vw} 0`;
    b.vector(diag, { name: `ConnR_${i}`, x: x1, y: vy, width: vw, height: vh, svgPath: svg, closed: false, stroke: "#B5AA9D", strokeWeight: 2 });
  });

  [...leftNodes.map((n) => ({ ...n, nx: lx })), ...rightNodes.map((n) => ({ ...n, nx: rx }))].forEach((nd, i) => {
    const box = b.frame(diag, { name: `EcoNode_${i}`, x: nd.nx, y: nd.ny, width: nodeW, height: nodeH, fill: nd.fill, stroke: nd.bd, radius: 10 });
    b.text(box, { x: 6, y: 5, width: nodeW - 12, text: nd.title, size: height < 200 ? 10.5 : 11, weight: 700, color: nd.col, align: "center" });
    b.text(box, { x: 6, y: height < 200 ? 19 : 21, width: nodeW - 12, text: nd.sub, size: 9, weight: 500, color: "#4F4657", align: "center" });
  });

  const hub = b.frame(diag, { name: "ReactCoreHub", x: hubX, y: hubY, width: hubW, height: hubH, fill: "#141219", stroke: "#F3DC86", strokeWeight: 2, radius: 16 });
  b.ellipse(hub, { name: "AtomDot", x: Math.round(hubW / 2 - 7), y: 10, width: 14, height: 14, fill: "#F3DC86" });
  b.text(hub, { x: 8, y: hubH - 28, width: hubW - 16, text: "React Core", size: 12.5, weight: 700, color: "#F6EFE0", align: "center" });
}

function buildLearnCatalog(b, t, { name, x, y }) {
  const root = b.createRootFrame({ name, x, y, width: 1440, height: 960, fill: t.canvas });
  b.floatingRail(root, t, "learn");

  b.text(root, { x: 112, y: 26, width: 340, text: "Ciel Learn Library", size: 26, weight: 700, color: t.textPrimary });
  b.text(root, { x: 112, y: 58, width: 480, text: "Multi-course GitHub ciel-learn · Urut due date terdekat · Saku Catatan .md", size: 12.5, weight: 400, color: t.textMuted });

  b.statusPill(root, t, { x: 668, y: 34, width: 208, height: 30, label: "Urut: Due Date Terdekat", dotColor: t.amber, size: 10.5 });
  const search = b.frame(root, { name: "CatalogSearch", x: 890, y: 30, width: 274, height: 38, fill: t.surface, stroke: t.borderDefault, radius: 19 });
  b.text(search, { x: 16, y: 10, width: 240, text: "Cari kelas atau modul...", size: 12, weight: 400, color: t.textMuted });
  b.button(root, { x: 1178, y: 30, width: 238, height: 38, label: "+ Generate via Antigravity", bg: t.amber, color: t.amberInk, size: 12 });

  const cats = [
    { l: "Semua", w: 78, act: true },
    { l: "Frontend", w: 88 },
    { l: "Backend & SQL", w: 124 },
    { l: "System Design", w: 122 },
    { l: "English Speaking", w: 138 },
    { l: "Bedah Repo", w: 108 },
    { l: "Custom", w: 82 },
  ];
  let cx = 112;
  cats.forEach((ct) => {
    b.pill(root, { x: cx, y: 92, width: ct.w, height: 30, label: ct.l, bg: ct.act ? t.amber : t.surface, border: ct.act ? t.amber : t.borderSubtle, color: ct.act ? t.amberInk : t.textSecondary, size: 11 });
    cx += ct.w + 10;
  });

  const hero = b.softCard(root, t, { name: "ResumeHeroBanner", x: 112, y: 140, width: 1304, height: 146, radius: 24 });
  const heroArt = b.frame(hero, { name: "HeroCoverWrap", x: 16, y: 16, width: 204, height: 114, fill: "#17151D", radius: 16, clip: true });
  renderVectorCoverArt(b, heroArt, "react", 204, 114);
  b.statusPill(hero, t, { x: 242, y: 20, width: 178, height: 24, label: "DUE TERDEKAT · BESOK", dotColor: t.amber, size: 10 });
  b.text(hero, { x: 242, y: 52, width: 620, text: "Belajar Membuat Aplikasi Web dengan React", size: 20, weight: 700, color: t.textPrimary });
  b.text(hero, { x: 242, y: 82, width: 680, text: "Bab 2.4 · React Ecosystem · Due: Besok 21:00 · Saku Catatan .md", size: 12.5, weight: 500, color: t.textMuted });
  b.progressBar(hero, t, { x: 242, y: 112, width: 520, height: 8, ratio: 0.68, fillColor: t.amber });
  b.text(hero, { x: 774, y: 108, width: 120, text: "38 / 56 (68%)", size: 12, weight: 700, color: t.amber, mono: true });
  b.button(hero, { x: 1084, y: 52, width: 194, height: 42, label: "Lanjut Baca ->", bg: t.amber, color: t.amberInk, size: 13, radius: 21 });

  [
    { cat: "Frontend", lvl: "Due: Besok", title: "Belajar Membuat Aplikasi Web dengan React", stat: "38 / 56 Materi", ratio: 0.68, kind: "react", c: t.amber, urgent: true },
    { cat: "Backend & SQL", lvl: "Due: 3 hari", title: "Query Optimization & Raw SQL Postgres", stat: "18 / 42 Materi", ratio: 0.43, img: ASSETS.learnSql, c: t.tone2 },
    { cat: "English Speaking", lvl: "Next Phase", title: "Daily Shadowing & Voice Drill (Next Impl)", stat: "12 / 24 Sesi · Voice", ratio: 0.50, kind: "english", c: t.tone2 },
    { cat: "Bedah Repo", lvl: "Due: 5 hari", title: "Bedah Repo: Diablo Finance Architecture", stat: "8 / 15 Modul", ratio: 0.53, kind: "diablo", c: t.tone2 },
    { cat: "System Design", lvl: "Due: 8 hari", title: "Distributed Caching, Webhook & Queue", stat: "6 / 20 Materi", ratio: 0.30, kind: "sys", c: t.tone3 },
    { cat: "Custom", lvl: "Self-paced", title: "Fullstack TypeScript & App Router", stat: "14 / 30 Materi", ratio: 0.47, kind: "ts", c: t.tone2 },
  ].forEach((cr, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const card = b.softCard(root, t, { name: `Course_${idx}`, x: 112 + col * 441, y: 308 + row * 320, width: 421, height: 300, radius: 22 });
    const cover = b.frame(card, { name: `CCov_${idx}`, x: 14, y: 14, width: 393, height: 144, fill: t.inset, radius: 16, clip: true });
    if (cr.img) b.image(cover, { assetPath: cr.img, name: `CImg_${idx}`, width: 393, height: 144 });
    else renderVectorCoverArt(b, cover, cr.kind, 393, 144);
    b.pill(cover, { x: 12, y: 12, width: 118, height: 24, label: cr.cat, bg: t.overlayBg, border: t.borderDefault, color: t.amber, size: 10 });
    b.pill(cover, { x: 284, y: 12, width: 97, height: 24, label: cr.lvl, bg: cr.urgent ? t.amber : t.overlayBg, border: cr.urgent ? t.amber : t.borderDefault, color: cr.urgent ? t.amberInk : "#F5F1E8", size: 10 });
    b.text(card, { x: 18, y: 172, width: 385, text: cr.title, size: 16, weight: 700, color: t.textPrimary, lineHeight: "135%" });
    b.text(card, { x: 18, y: 230, width: 220, text: cr.stat, size: 12, weight: 600, color: t.textMuted, mono: true });
    b.text(card, { x: 310, y: 230, width: 93, text: `${Math.round(cr.ratio * 100)}%`, size: 12, weight: 700, color: t.textPrimary, mono: true, align: "right" });
    b.progressBar(card, t, { x: 18, y: 260, width: 385, height: 8, ratio: cr.ratio, fillColor: cr.c });
  });
}

function renderFocusArticleContent(b, t, root) {
  renderFocusTopBar(b, t, root, "Belajar Membuat Aplikasi Web dengan React", "none");
  renderDicodingSidebar(b, t, root, "2.4");

  const cx = 476;
  b.text(root, { x: cx, y: 78, width: 760, text: "React Element dan Ecosystem", size: 28, weight: 700, color: t.textPrimary });
  renderEcosystemDiagram(b, root, { x: cx, y: 126, width: 760, height: 260 });

  b.text(root, {
    x: cx,
    y: 408,
    width: 760,
    text: "Sama halnya seperti element pada standar DOM, React element sebatas objek JavaScript biasa yang menyimpan deskripsi tampilan UI. Berikut contoh struktur objek React element untuk paragraf:",
    size: 13.5,
    weight: 400,
    color: t.textSecondary,
    lineHeight: "160%",
  });

  const cb = b.codeBlockNumbered(root, {
    x: cx,
    y: 468,
    width: 760,
    lines: [
      { text: "{" },
      { text: "  type: 'p'," },
      { text: "  props: {" },
      { text: "    className: 'p-blue'," },
      { text: "    children: 'Content of paragraph.'," },
      { text: "  }," },
      { text: "}" },
    ],
  });

  b.catatanCallout(root, t, {
    x: cx,
    y: 468 + cb.height + 24,
    width: 760,
    title: "Catatan:",
    body: "React bersifat platform agnostic — ia tidak peduli di-render ke Web DOM atau Native. Virtual DOM menjaga agar element dapat disinkronkan secara efisien.",
  });

  b.button(root, { x: cx, y: 882, width: 146, height: 38, label: "<- Sebelumnya", bg: "#1E1A26", border: t.borderDefault, color: t.textPrimary, size: 12, radius: 8 });
  b.button(root, { x: cx + 614, y: 882, width: 146, height: 38, label: "Selanjutnya ->", bg: "#1E1A26", border: t.borderDefault, color: t.textPrimary, size: 12, radius: 8 });
}

function buildLearnArticleNotesRight(b, t, { name, x, y }) {
  const root = b.createRootFrame({ name, x, y, width: 1440, height: 960, fill: t.canvas });
  renderFocusTopBar(b, t, root, "Belajar Membuat Aplikasi Web dengan React", "right");
  renderDicodingSidebar(b, t, root, "2.4");

  // Middle Article Column (x: 304, width: 652)
  const cx = 304;
  const cw = 652;
  b.text(root, { x: cx, y: 74, width: cw, text: "React Element dan Ecosystem", size: 26, weight: 700, color: t.textPrimary });
  renderEcosystemDiagram(b, root, { x: cx, y: 118, width: cw, height: 224 });

  b.text(root, {
    x: cx,
    y: 360,
    width: cw,
    text: "Sama halnya seperti element pada standar DOM, React element sebatas objek JavaScript biasa yang menyimpan deskripsi tampilan UI. Berikut contoh struktur objek React element untuk paragraf:",
    size: 13,
    weight: 400,
    color: t.textSecondary,
    lineHeight: "155%",
  });

  const cb = b.codeBlockNumbered(root, {
    x: cx,
    y: 428,
    width: cw,
    lines: [
      { text: "{" },
      { text: "  type: 'p'," },
      { text: "  props: {" },
      { text: "    className: 'p-blue'," },
      { text: "    children: 'Content of paragraph.'," },
      { text: "  }," },
      { text: "}" },
    ],
  });

  b.catatanCallout(root, t, {
    x: cx,
    y: 428 + cb.height + 22,
    width: cw,
    title: "Catatan:",
    body: "React bersifat platform agnostic — ia tidak peduli di-render ke Web DOM atau Native. Virtual DOM menjaga agar element disinkronkan secara efisien.",
  });

  b.button(root, { x: cx, y: 882, width: 146, height: 38, label: "<- Sebelumnya", bg: "#1E1A26", border: t.borderDefault, color: t.textPrimary, size: 12, radius: 8 });
  b.button(root, { x: cx + cw - 146, y: 882, width: 146, height: 38, label: "Selanjutnya ->", bg: "#1E1A26", border: t.borderDefault, color: t.textPrimary, size: 12, radius: 8 });
  b.floatingMiniCiel(root, t, { x: cx + cw - 60, y: 794, label: "Tanya Ciel" });

  // Right Saku Catatan Panel (Notion-style Markdown per bab + Export .md)
  const panel = b.frame(root, { name: "SakuCatatanPanelRight", x: 988, y: 48, width: 452, height: 912, fill: t.surface, stroke: t.borderSubtle, clip: true });
  b.text(panel, { x: 22, y: 18, width: 250, text: "Saku Catatan · Bab 2.4", size: 16, weight: 700, color: t.textPrimary });
  b.statusPill(panel, t, { x: 326, y: 16, width: 104, height: 24, label: "Auto-saved", dotColor: t.sage, size: 10 });
  b.text(panel, { x: 22, y: 44, width: 320, text: "Mode Panel Kanan · Tersimpan di DB lokal", size: 11, weight: 400, color: t.textMuted });

  b.pill(panel, { x: 22, y: 74, width: 112, height: 30, label: "Mode: Kanan", bg: t.amber, color: t.amberInk, size: 10.5 });
  b.pill(panel, { x: 142, y: 74, width: 116, height: 30, label: "Pindah Bawah", bg: t.elevated, border: t.borderDefault, color: t.textSecondary, size: 10.5 });
  b.button(panel, { x: 326, y: 74, width: 104, height: 30, label: "Export .md", bg: t.elevated, border: t.amberBorder, color: t.amber, size: 10.5, radius: 15 });

  const tb = b.frame(panel, { name: "NoteBlockToolbar", x: 22, y: 118, width: 408, height: 36, fill: t.inset, stroke: t.borderSubtle, radius: 10 });
  ["H1", "H2", "List", "Todo", "Code", "Quote"].forEach((bk, i) => {
    b.pill(tb, { x: 8 + i * 66, y: 5, width: 58, height: 26, label: bk, bg: i === 0 ? t.elevated : "none", border: i === 0 ? t.borderDefault : undefined, color: i === 0 ? t.amber : t.textSecondary, size: 10, mono: true });
  });

  const ed = b.frame(panel, { name: "MarkdownEditorRight", x: 22, y: 168, width: 408, height: 650, fill: t.inset, stroke: t.borderSubtle, radius: 16, clip: true });
  b.text(ed, { x: 18, y: 18, width: 372, text: "# React Element & Virtual DOM", size: 16, weight: 700, color: t.textPrimary });
  b.text(ed, { x: 18, y: 50, width: 372, text: "• React element bukan DOM asli, cuma objek JS ringan berisi type dan props.", size: 12, weight: 400, color: t.textSecondary, lineHeight: "150%" });
  b.text(ed, { x: 18, y: 94, width: 372, text: "• Perubahan dikumpulkan di Virtual DOM lalu diffing hanya menambal bagian yang berubah.", size: 12, weight: 400, color: t.textSecondary, lineHeight: "150%" });

  [
    { txt: "Bedah struktur JSX object & props.children", done: true },
    { txt: "Selesaikan Kuis 2.6 (syarat >= 75%)", done: false },
  ].forEach((td, i) => {
    const ty = 148 + i * 36;
    b.rect(ed, { name: `TdBox_${i}`, x: 18, y: ty + 2, width: 16, height: 16, fill: td.done ? t.amber : "none", stroke: td.done ? t.amber : t.borderDefault, radius: 4 });
    b.text(ed, { x: 44, y: ty, width: 344, text: td.txt, size: 12, weight: td.done ? 500 : 600, color: td.done ? t.textMuted : t.textPrimary });
  });

  b.codeBlockNumbered(ed, {
    x: 18,
    y: 230,
    width: 372,
    fontSize: 10.5,
    lines: [
      { text: "// bab-2.4-react-element.md" },
      { text: "const el = { type: 'p', props: { children: 'Hi' } };" },
    ],
  });

  const qt = b.frame(ed, { name: "NoteQuote", x: 18, y: 356, width: 372, height: 54, fill: t.surface, stroke: t.borderSubtle, radius: 10 });
  b.rect(qt, { name: "QBar", x: 0, y: 0, width: 4, height: 54, fill: t.amber });
  b.text(qt, { x: 14, y: 10, width: 346, text: "\"Virtual DOM = kertas buram sebelum nulis ulang papan tulis.\"", size: 11.5, weight: 500, color: t.textPrimary, lineHeight: "145%" });

  const clipNote = b.frame(ed, { name: "MiniCielPastedCard", x: 18, y: 428, width: 372, height: 118, fill: t.elevated, stroke: t.amberBorder, radius: 14 });
  b.text(clipNote, { x: 14, y: 12, width: 344, text: "Tempelan dari Mini-Ciel · Bab 2.4", size: 11.5, weight: 700, color: t.amber });
  b.text(clipNote, { x: 14, y: 36, width: 344, text: "Virtual DOM menjaga render tetap cepat karena hanya patch bagian yang berubah ke Real DOM.", size: 11.5, weight: 400, color: t.textSecondary, lineHeight: "150%" });

  b.text(panel, { x: 22, y: 848, width: 256, text: "react-2.4-ecosystem.md · 142 kata", size: 11, weight: 500, color: t.textMuted, mono: true });
  b.button(panel, { x: 298, y: 838, width: 132, height: 36, label: "+ Blok Baru", bg: t.amber, color: t.amberInk, size: 11.5, radius: 18 });
}

function buildLearnArticleNotesBottom(b, t, { name, x, y }) {
  const root = b.createRootFrame({ name, x, y, width: 1440, height: 960, fill: t.canvas });
  renderFocusTopBar(b, t, root, "Belajar Membuat Aplikasi Web dengan React", "bottom");
  renderDicodingSidebar(b, t, root, "2.4");

  const cx = 356;
  const cw = 960;
  b.text(root, { x: cx, y: 66, width: cw, text: "React Element dan Ecosystem", size: 24, weight: 700, color: t.textPrimary });
  renderEcosystemDiagram(b, root, { x: cx, y: 106, width: cw, height: 184 });

  b.text(root, {
    x: cx,
    y: 304,
    width: cw,
    text: "Sama halnya seperti element pada standar DOM, React element sebatas objek JavaScript biasa yang menyimpan deskripsi tampilan UI. Berikut contoh objek React element:",
    size: 13,
    weight: 400,
    color: t.textSecondary,
    lineHeight: "150%",
  });

  b.codeBlockNumbered(root, {
    x: cx,
    y: 356,
    width: cw,
    lines: [
      { text: "{" },
      { text: "  type: 'p'," },
      { text: "  props: { className: 'p-blue', children: 'Content of paragraph.' }," },
      { text: "}" },
    ],
  });

  b.button(root, { x: cx, y: 492, width: 146, height: 36, label: "<- Sebelumnya", bg: "#1E1A26", border: t.borderDefault, color: t.textPrimary, size: 12, radius: 8 });
  b.button(root, { x: cx + cw - 146, y: 492, width: 146, height: 36, label: "Selanjutnya ->", bg: "#1E1A26", border: t.borderDefault, color: t.textPrimary, size: 12, radius: 8 });

  // Horizontal Split Resize Divider
  const div = b.frame(root, { name: "SplitResizeHandle", x: 272, y: 552, width: 1168, height: 26, fill: "#15121C", stroke: t.borderSubtle });
  b.pill(div, { x: 444, y: 3, width: 280, height: 20, label: "===  Tarik Tinggi Panel · Mode Bawah  ===", bg: t.elevated, border: t.borderDefault, color: t.textMuted, size: 9.5, mono: true });

  // Bottom Saku Catatan Drawer
  const drawer = b.frame(root, { name: "SakuCatatanDrawerBottom", x: 272, y: 578, width: 1168, height: 382, fill: t.surface, stroke: t.amberBorder, clip: true });
  b.text(drawer, { x: 28, y: 18, width: 340, text: "Saku Catatan · Bab 2.4 (Mode Bawah)", size: 16, weight: 700, color: t.textPrimary });

  const tb = b.frame(drawer, { name: "BottomToolbar", x: 376, y: 13, width: 404, height: 32, fill: t.inset, stroke: t.borderSubtle, radius: 10 });
  ["H1", "H2", "List", "Todo", "Code", "Quote"].forEach((bk, i) => {
    b.pill(tb, { x: 6 + i * 66, y: 4, width: 58, height: 24, label: bk, bg: i === 0 ? t.elevated : "none", color: i === 0 ? t.amber : t.textSecondary, size: 10, mono: true });
  });
  b.pill(drawer, { x: 806, y: 13, width: 106, height: 32, label: "Mode Kanan", bg: t.elevated, border: t.borderDefault, color: t.textSecondary, size: 10.5 });
  b.pill(drawer, { x: 920, y: 13, width: 108, height: 32, label: "Aktif: Bawah", bg: t.amber, color: t.amberInk, size: 10.5 });
  b.button(drawer, { x: 1036, y: 13, width: 104, height: 32, label: "Export .md", bg: t.elevated, border: t.amberBorder, color: t.amber, size: 10.5, radius: 16 });

  const edLeft = b.frame(drawer, { name: "BottomEditorPane", x: 28, y: 60, width: 688, height: 298, fill: t.inset, stroke: t.borderSubtle, radius: 16, clip: true });
  b.text(edLeft, { x: 20, y: 16, width: 648, text: "# React Element & Virtual DOM", size: 16, weight: 700, color: t.textPrimary });
  b.text(edLeft, { x: 20, y: 48, width: 648, text: "• Element = deskripsi UI berupa objek JS biasa (type + props) sebelum dirender ke DOM.", size: 12, weight: 400, color: t.textSecondary });
  b.rect(edLeft, { name: "BChk0", x: 20, y: 80, width: 16, height: 16, fill: t.amber, radius: 4 });
  b.text(edLeft, { x: 46, y: 78, width: 320, text: "Bedah struktur JSX object", size: 12, weight: 500, color: t.textMuted });
  b.rect(edLeft, { name: "BChk1", x: 374, y: 80, width: 16, height: 16, fill: "none", stroke: t.borderDefault, radius: 4 });
  b.text(edLeft, { x: 400, y: 78, width: 260, text: "Selesaikan Kuis 2.6 (>= 75%)", size: 12, weight: 600, color: t.textPrimary });
  b.codeBlockNumbered(edLeft, {
    x: 20,
    y: 114,
    width: 648,
    fontSize: 10.5,
    lines: [
      { text: "// react-2.4-ecosystem.md" },
      { text: "const el = { type: 'p', props: { children: 'Hi' } };" },
    ],
  });
  b.text(edLeft, { x: 20, y: 266, width: 648, text: "react-2.4-ecosystem.md · Auto-saved 2 dtk lalu · 142 kata", size: 11, weight: 500, color: t.textMuted, mono: true });

  const edRight = b.frame(drawer, { name: "BottomOutlinePane", x: 736, y: 60, width: 404, height: 298, fill: t.inset, stroke: t.borderSubtle, radius: 16, clip: true });
  b.text(edRight, { x: 18, y: 16, width: 368, text: "Outline & Tempelan Mini-Ciel", size: 13.5, weight: 700, color: t.textPrimary });
  b.text(edRight, { x: 18, y: 44, width: 368, text: "1. Definisi React Element\n2. Virtual DOM vs Real DOM\n3. Contoh Object JSX", size: 11.5, weight: 500, color: t.textSecondary, lineHeight: "155%" });
  const snip = b.frame(edRight, { name: "BottomSnippet", x: 18, y: 112, width: 368, height: 96, fill: t.elevated, stroke: t.amberBorder, radius: 14 });
  b.text(snip, { x: 14, y: 12, width: 340, text: "Tempelan Mini-Ciel · Bab 2.4", size: 11, weight: 700, color: t.amber });
  b.text(snip, { x: 14, y: 34, width: 340, text: "Virtual DOM membandingkan tree lama & baru (diffing) sebelum update DOM asli.", size: 11.5, weight: 400, color: t.textSecondary, lineHeight: "145%" });

  b.floatingMiniCiel(root, t, { x: 1344, y: 868, label: "Tanya Ciel" });
}

function buildLearnArticleMiniCielOpen(b, t, { name, x, y }) {
  const root = b.createRootFrame({ name, x, y, width: 1440, height: 960, fill: t.canvas });
  renderFocusArticleContent(b, t, root);

  // Open Floating Mini-Ciel Interactive Tutor Drawer (Text-Only Gemini + Tempel ke Catatan)
  const pop = b.softCard(root, t, { name: "MiniCielTutorPopover", x: 1004, y: 446, width: 404, height: 396, stroke: t.amber, radius: 24 });
  b.avatar(pop, t, 18, 18, 40, t.amber);
  b.text(pop, { x: 70, y: 18, width: 250, text: "Mini-Ciel Tutor · Bab 2.4", size: 15, weight: 700, color: t.textPrimary });
  b.text(pop, { x: 70, y: 39, width: 250, text: "Mode Penjelas · Gemini Free", size: 11, weight: 500, color: t.amber });
  b.button(pop, { x: 354, y: 18, width: 32, height: 32, label: "X", bg: t.elevated, color: t.textPrimary, size: 11, radius: 16 });

  const qU = b.frame(pop, { name: "MiniU", x: 124, y: 74, width: 262, height: 42, fill: t.elevated, stroke: t.amberBorder, radius: 14 });
  b.text(qU, { x: 12, y: 13, width: 238, text: "Kenapa Virtual DOM lebih cepat?", size: 12, weight: 600, color: t.textPrimary, align: "right" });

  const aC = b.frame(pop, { name: "MiniC", x: 18, y: 130, width: 368, height: 116, fill: t.inset, stroke: t.borderSubtle, radius: 16 });
  b.text(aC, { x: 14, y: 14, width: 340, text: "\"Bayangin kamu ngedit draft di kertas buram dulu sebelum nulis ulang seluruh halaman papan tulis. React ngumpulin perubahan di Virtual DOM lalu cuma update bagian yang berubah aja!\"", size: 12, weight: 500, color: t.textPrimary, lineHeight: "150%" });

  b.button(pop, { x: 18, y: 266, width: 178, height: 36, label: "Kasih 1 Soal Latihan", bg: t.elevated, border: t.borderDefault, color: t.cyan, size: 11 });
  b.button(pop, { x: 208, y: 266, width: 178, height: 36, label: "+ Tempel ke Catatan", bg: t.amber, color: t.amberInk, size: 11 });

  const inp = b.frame(pop, { name: "MiniInp", x: 18, y: 320, width: 368, height: 46, fill: t.inset, stroke: t.borderDefault, radius: 23 });
  b.text(inp, { x: 16, y: 14, width: 250, text: "Tanya Ciel soal kode ini...", size: 12, weight: 400, color: t.textMuted });
  b.button(inp, { x: 288, y: 6, width: 72, height: 34, label: "Tanya", bg: t.amber, color: t.amberInk, size: 11.5 });

  b.floatingMiniCiel(root, t, { x: 1348, y: 866, label: "Aktif" });
}

function buildLearnQuizView(b, t, { name, x, y }) {
  const root = b.createRootFrame({ name, x, y, width: 1440, height: 960, fill: t.canvas });
  renderFocusTopBar(b, t, root, "Belajar Membuat Aplikasi Web dengan React", "none");
  renderDicodingSidebar(b, t, root, "2.6");

  const cx = 476;
  b.text(root, { x: cx, y: 78, width: 400, text: "Aturan & Simulasi Kuis", size: 24, weight: 700, color: t.textPrimary });
  b.text(root, { x: cx, y: 114, width: 760, text: "Syarat nilai kelulusan: 75% · Durasi ujian: 5 menit · Cooldown ulang: 1 menit.", size: 13, weight: 500, color: t.textSecondary });

  b.catatanCallout(root, t, {
    x: cx,
    y: 148,
    width: 760,
    title: "Rekomendasi Perangkat:",
    body: "Semua soal interaktif dan cuplikan kode React sudah dioptimalkan untuk layar desktop maupun Mobile PWA.",
  });

  // Compact Active Quiz Preview Box (Question 2/4) + Ambil Ulang CTA
  const qBox = b.softCard(root, t, { name: "ActiveQuizCard", x: cx, y: 246, width: 760, height: 284, radius: 20 });
  b.pill(qBox, { x: 22, y: 18, width: 118, height: 26, label: "SOAL 2 DARI 4", bg: t.cyanTint, border: t.cyanBorder, color: t.cyan, size: 10 });
  b.pill(qBox, { x: 622, y: 18, width: 116, height: 26, label: "Sisa 04:12", bg: t.amberTint, border: t.amberBorder, color: t.amber, size: 10.5, mono: true });
  b.text(qBox, { x: 22, y: 56, width: 716, text: "Apa nilai balik dari sebuah React Functional Component sebelum dirender ke DOM?", size: 15, weight: 700, color: t.textPrimary });

  [
    { l: "A. File HTML statis yang dimuat dari server", ok: false },
    { l: "B. React Element (objek JS / JSX) yang mendeskripsikan tampilan UI", ok: true },
    { l: "C. Query SQL langsung ke database browser", ok: false },
  ].forEach((op, i) => {
    const row = b.frame(qBox, { name: `QOpt_${i}`, x: 22, y: 98 + i * 44, width: 716, height: 36, fill: op.ok ? t.amberTint : t.inset, stroke: op.ok ? t.amber : t.borderSubtle, radius: 10 });
    b.text(row, { x: 14, y: 9, width: 688, text: op.l, size: 12.5, weight: op.ok ? 700 : 500, color: op.ok ? t.amber : t.textPrimary });
  });
  b.button(qBox, { x: 590, y: 234, width: 148, height: 36, label: "Ambil ulang / Kirim", bg: t.amber, color: t.amberInk, size: 11.5 });

  // Riwayat Table below
  b.text(root, { x: cx, y: 556, width: 300, text: "Riwayat", size: 20, weight: 700, color: t.textPrimary });
  const tbl = b.frame(root, { name: "RiwayatTable", x: cx, y: 596, width: 760, height: 162, fill: "#18151F", stroke: t.borderSubtle, radius: 12, clip: true });
  const tHead = b.frame(tbl, { name: "TblHead", x: 0, y: 0, width: 760, height: 42, fill: "#1E1A26", stroke: t.borderSubtle });
  b.text(tHead, { x: 20, y: 13, width: 220, text: "Tanggal", size: 12, weight: 600, color: t.textMuted });
  b.text(tHead, { x: 300, y: 13, width: 110, text: "Persentase", size: 12, weight: 600, color: t.textMuted });
  b.text(tHead, { x: 450, y: 13, width: 100, text: "Status", size: 12, weight: 600, color: t.textMuted });
  b.text(tHead, { x: 610, y: 13, width: 120, text: "Action", size: 12, weight: 600, color: t.textMuted });

  [
    { dt: "9 Des 2026 - 19:14:22", pct: "100%" },
    { dt: "8 Des 2026 - 21:05:10", pct: "75%" },
  ].forEach((rw, i) => {
    const rBox = b.frame(tbl, { name: `Row_${i}`, x: 0, y: 42 + i * 60, width: 760, height: 60, fill: "none", stroke: t.borderSubtle });
    b.text(rBox, { x: 20, y: 21, width: 240, text: rw.dt, size: 12.5, weight: 500, color: t.textPrimary, mono: true });
    b.text(rBox, { x: 300, y: 21, width: 90, text: rw.pct, size: 12.5, weight: 700, color: t.textPrimary, mono: true });
    b.pill(rBox, { x: 446, y: 17, width: 68, height: 26, label: "Lulus", bg: t.sageTint, border: t.sageBorder, color: t.sage, size: 11 });
    b.button(rBox, { x: 606, y: 14, width: 116, height: 32, label: "Lihat Detail", bg: "#292434", border: t.borderDefault, color: t.textPrimary, size: 11.5, radius: 6 });
  });

  b.button(root, { x: cx, y: 882, width: 146, height: 38, label: "<- Sebelumnya", bg: "#1E1A26", border: t.borderDefault, color: t.textPrimary, size: 12, radius: 8 });
  b.floatingMiniCiel(root, t, { x: 1348, y: 866, label: "Tanya Ciel" });
}

export function buildCorePages(b) {
  // Page 1: Auth, Demo & Onboarding (4 frames)
  b.renameCurrentPage("01 · Auth, Demo & Onboarding");
  b.setPageBackground("#0D0B11");
  buildLoginScreen(b, TOKENS.night, { name: "01_Login_Telegram_MagicLink", x: 0, y: 0 });
  buildOnboardingBody(b, TOKENS.night, { name: "02_Onboarding_Step1_Body", x: 1540, y: 0 });
  buildOnboardingHabitsSync(b, TOKENS.night, { name: "03_Onboarding_Step2_HabitsSync", x: 0, y: 1060 });
  buildPublicDemoLanding(b, TOKENS.morning, { name: "04_Public_Demo_Landing", x: 1540, y: 1060 });

  // Page 2: Home & 4-Time Stage + Customize + QuickLog (Opening Page!)
  const homePageId = b.addPage("02 · Home & 4-Time Stage", "#0D0B11");
  buildHomeStage(b, TOKENS.night, { name: "05_Home_Night_Mimikyu", x: 0, y: 0 });
  buildHomeStage(b, TOKENS.morning, { name: "06_Home_Morning_Mimikyu", x: 1540, y: 0 });
  buildHomeStage(b, TOKENS.sunset, { name: "07_Home_Sunset_Mimikyu", x: 0, y: 1060 });
  buildHomeStage(b, TOKENS.daylight, { name: "08_Home_Daylight_Mimikyu", x: 1540, y: 1060 });
  buildHomeCustomizeWidgets(b, TOKENS.night, { name: "09_Home_Customize_Widgets", x: 3080, y: 0 });
  buildHomeQuickLogModal(b, TOKENS.night, { name: "10_Home_QuickLog_Modal", x: 3080, y: 1060 });

  // Page 3: Hybrid Chat Room (1 frame — Sleep/Voice Call removed)
  b.addPage("03 · Hybrid Chat Room", "#0D0B11");
  buildChatRoomDesktop(b, TOKENS.night, { name: "11_Chat_Room_Desktop", x: 0, y: 0 });

  // Page 4: Health, Scanner & Craving/Watch (4 frames)
  b.addPage("04 · Health, Scanner & Habits", "#0D0B11");
  buildHealthPage(b, TOKENS.night, { name: "12_Health_Overview_Night", x: 0, y: 0 });
  buildHealthPage(b, TOKENS.morning, { name: "13_Health_Overview_Morning", x: 1540, y: 0 });
  buildHealthScannerFlow(b, TOKENS.night, { name: "14_Health_Scanner_Flow", x: 0, y: 1060 });
  buildHealthCravingWatchFlow(b, TOKENS.night, { name: "15_Health_Craving_Watch_Flow", x: 1540, y: 1060 });

  // Page 5: Task & Kanban Board (2 frames)
  b.addPage("05 · Kanban Task Board", "#0D0B11");
  buildKanbanPage(b, TOKENS.night, { name: "16_Kanban_Board_Night", x: 0, y: 0 });
  buildKanbanTaskModal(b, TOKENS.night, { name: "17_Kanban_Task_Detail_Modal", x: 1540, y: 0 });

  // Page 6: Learn Studio Dicoding Fidelity (5 frames: Catalog + Notes Right + Notes Bottom + Mini-Ciel + Quiz)
  b.addPage("06 · Learn Studio (Dicoding Style)", "#0D0B11");
  buildLearnCatalog(b, TOKENS.night, { name: "18_Learn_Catalog", x: 0, y: 0 });
  buildLearnArticleNotesRight(b, TOKENS.night, { name: "19_Learn_Article_Notes_Right", x: 1540, y: 0 });
  buildLearnArticleNotesBottom(b, TOKENS.night, { name: "20_Learn_Article_Notes_Bottom", x: 0, y: 1060 });
  buildLearnArticleMiniCielOpen(b, TOKENS.night, { name: "21_Learn_Article_MiniCiel_Open", x: 1540, y: 1060 });
  buildLearnQuizView(b, TOKENS.night, { name: "22_Learn_Quiz_Aturan_Riwayat", x: 3080, y: 0 });

  return homePageId;
}
