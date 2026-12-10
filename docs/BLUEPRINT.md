# Ciel Life OS — Master Blueprint & Architecture

> **Owner:** Alfin (`@nocelestial14`)  
> **Assistant Persona:** **Ciel** (OC — rambut pendek sebahu, berkacamata, manis, pintar, *tsundere-nurturing*)  
> **Design System V7:** **Ciel × Pokemon Mimikyu Smooth Minimalist 4-Time (`Morning / Daylight / Sunset / Night`)** — [ciel-ui.figcraft](file:///D:/PERSONAL%20PROJECT/ciel/design/ciel-ui.figcraft) & **Living Motion Prototype** [ciel-living-demo.html](file:///D:/PERSONAL%20PROJECT/ciel/design/ciel-living-demo.html)  
> **Target:** Mengubah 100% habit harian tanpa friction (Rp 0/bulan infra) sekaligus menjadi flagship portfolio Fullstack multi-user.

---

## 1. Peta Ekosistem & Struktur Repo (2 Repo Bersih)

| Repo | Path & Stack | Tanggung Jawab | Hosting |
| --- | --- | --- | --- |
| **`ciel`** *(Utama — Modular Monolith)* | `D:\PERSONAL PROJECT\ciel` · Next.js App Router, TypeScript, Tailwind CSS v4, Raw SQL (`pg` / Neon), Unit Tests | Master Dashboard (`/`), Hybrid Mirror Chat (`/chat`), Ciel Health (`/health`), Task & Kanban Board (`/board`: Kantor, Project Mandiri, Learn, Personal, Deadline), Ciel Finance (`/finance`, migrasi dari `diablo`), Learn Studio + Saku Catatan `.md` (`/learn`), Settings (`/settings`), 1 Bot Telegram (`@CielBot`), Web Push VAPID, Cron Engine (`/api/cron/tick`). *(Tanpa halaman Hobby terpisah; reminder agenda & event game tampil via Home Card `Agenda & Deadline` + tag Kanban.)* | Vercel Hobby (Rp 0) + Neon Postgres Free (Rp 0) |
| **`ciel-learn`** *(Konten Belajar)* | `D:\PERSONAL PROJECT\ciel-learn` · Markdown, JSON Quiz, Hands-on Code/SQL Labs | Library materi terstruktur ala Dicoding hasil generate Global Skill `course-architect` + Context7 (dev-time via Antigravity). Dibaca di web/PWA `/learn` langsung via fetch GitHub + cache Next.js (**0 MB di Neon DB**). Catatan belajar tersimpan di **Saku Catatan Materi** built-in (`life.learning_notes` + Export `.md`, Split Kanan / Drawer Bawah — **tanpa Notion**). | GitHub (Rp 0) + Lokal |

### Catatan Repo Existing (Tidak Dilebur Paksa)
- **`D:\PERSONAL PROJECT\diablo` (`ciel-finance`):** Tetap berjalan utuh selama Fase 1–2. Di Fase 1, topic `#finance` di Telegram cukup di-*forward* ke logic/endpoint Diablo yang sudah berbagi **1 DB Neon**; di Fase 3 barulah `/finance` dimigrasi penuh ke `ciel` dan cron lama Diablo dimatikan.
- **`fischitelegence` & `spotify-ai-studio`:** Tetap di repo masing-masing (stack Firebase/Chrome Extension berbeda). Halaman `/hobby` & watchlist terpisah dihapus agar workspace lebih fokus; agenda umum dengan tag bebas (**Game**, **Bioskop**, **Marathon**, **Event**, mis. *Fisch Limited Event Quest*) tampil di Home (`Agenda & Deadline`), Kanban filter `Deadline`, dan `#briefing`.

---

## 2. Pusat Interaksi Hybrid 2-Arah: Web PWA (`/chat`) + Telegram `Ciel HQ` (`@CielBot`)

Tidak perlu bikin Android APK native dulu — **Web PWA (`ciel`)** yang di-install lewat *Add to Home Screen* mendukung **Web Push Notification (VAPID, Rp 0)** dan Living Ciel Stage interaktif *(text-first untuk hemat token; fitur suara/Sleep Call dihapus dan modul voice practice disiapkan khusus untuk **English Speaking Learning di Fase Next**)*. Chat melakukan **mirroring 2 arah** ke **1 tabel Neon `life.chat_messages`** bersama **1 Private Supergroup Telegram `Ciel HQ`** (Alfin + `@CielBot`, 5 Topics aktif):

- **Mekanisme Mirror 2-Arah:** Pesan dari Telegram `Ciel HQ` disimpan webhook ke `life.chat_messages` lalu tampil real-time di Web `/chat`; pesan/foto dari Web `/chat` langsung diteruskan via Telegram Bot API ke topic yang sesuai.
- **Storage Media Chat (0 MB di DB):** Gambar makanan/struk dari Web `/chat` atau Telegram **tidak disimpan sebagai binary di Neon DB**. Hanya **`telegram_file_id`** yang disimpan di DB dan dirender aman lewat route proxy `/api/media/[fileId]`.

| Topic | Fungsi & Contoh Input |
| --- | --- |
| **`#briefing`** | Morning Briefing (target kalori/protein, tagihan urgent, jadwal sholat & due belajar), reminder multi-slot, check-in 1-tap (BAB tanpa HP, tidur tepat waktu), rekap defisit/surplus kalori akhir hari, & alert **Agenda & Deadline** (`Game`, `Bioskop`, `Marathon`). |
| **`#health`** | Foto/teks makan (AI Calorie Scanner TKPI via `telegram_file_id`), log olahraga, BB & lingkar perut, kontrol rokok, toxic/random habit, & tombol darurat `/craving`. |
| **`#finance`** | Catat pengeluaran/pemasukan/struk (Fase 1: forward ke `diablo`; Fase 3: native `/finance`). |
| **`#learn`** | Log selesai bab `ciel-learn`, pengingat due date materi terdekat, & skor kuis. |
| **`#general`** | Chat bebas dengan Ciel & **cross-log** (mis. *"makan ayam bakar 25k"* otomatis mencatat Finance **dan** Kalori sekaligus). |

---

## 3. Desain `Ciel Health`: Nutrisi Berbasis Fakta & Kontrol Habit

### A. Onboarding Antropometri & Target Klinis (0 Token AI)
1. **Data Fisik:** Usia, jenis kelamin biologis, tinggi (`cm`), berat (`kg`), **lingkar perut (`cm`)** (standar risiko viseral WHO Asia-Pasifik/Kemenkes: `< 90 cm` pria, `< 80 cm` wanita), dan opsional lingkar leher untuk estimasi **Body Fat % (US Navy Method)**.
2. **Pemisahan NEAT vs Olahraga:** Aktivitas kerja harian dipisah dari sesi latihan terstruktur agar tidak terjadi *double-counting* kalori.
3. **Formula Energi & Makro:**
   - **BMR:** **Mifflin-St Jeor** (validasi silang **Katch-McArdle** jika Body Fat % tersedia).
   - **Laju Goal Aman:** Cut `-300 s.d. -500 kcal/hari` (`0,3–0,7 kg/minggu`), Recomp `-150 s.d. -300 kcal/hari`, Lean Bulk `+200 s.d. +300 kcal/hari`.
   - **Protein (Konsensus ISSN):** `1.6–2.2 g/kg BB` untuk fat loss / latihan beban; lemak minimal `0.6–0.8 g/kg`; serat `25–35 g/hari`; air `30–35 ml/kg`.
4. **Adaptive TDEE Calibration (Fase 3):** Membandingkan rata-rata kalori masuk dan perubahan *7-day moving average* berat badan:
   $$\text{TDEE Aktual} \approx \text{Rata-rata Kalori Masuk} + \frac{\Delta \text{Tren BB (kg)} \times 7700}{\text{Jumlah Hari}}$$

### B. AI Calorie Scanner Makanan Indonesia (4 Lapis)
- **Grounding TKPI Kemenkes RI:** Referensi porsi lokal (1 centong nasi `~100g / 130 kcal`, porsi warteg `~180–200g`, ayam goreng vs bakar, telur dadar vs rebus, santan, bumbu kacang).
- **Foto + Caption + Maks 1 Hidden Calorie Check:** Ciel hanya menanyakan paling banyak 1 klarifikasi untuk sumber kalori tersembunyi besar (kuah santan, minyak tumis, atau gula minuman).
- **OCR Label Gizi Kemasan:** Membaca tabel *Informasi Nilai Gizi* langsung dari foto bungkus makanan/minuman.
- **`saved_meals` (0 Token AI):** Menu harian yang sering diulang disimpan sebagai template 1-tap.

### C. Kontrol Rokok, Habit Random & `/craving`
- **3 Mode Fleksibel (`health.bad_habits` + `health.habit_incidents`):**
  - `quota`: batas harian menurun bertahap (mis. rokok `6 -> 4 -> 2 -> 0` batang/hari + kalkulasi rupiah terselamatkan).
  - `tapering`: target hari bersih mingguan naik bertahap (mis. `BAB Tanpa Bawa HP` dan `Doomscroll < 30 mnt/hari` mulai `4/7` -> `5/7` -> `6/7` hari; 1 kali slip tidak menghanguskan progress minggu itu).
  - `awareness`: mencatat `slip`, `resisted` (menang menahan godaan), atau `clean_day`.
- **Perintah Darurat `/craving`:** Timer distraksi 3–5 menit dengan respons *tsundere-nurturing* + pencatatan pemicu (*stres, bosan, habis makan, begadang*) untuk deteksi jam rawan mingguan.
- **Sinergi Fisik HP:** Memanfaatkan Digital Wellbeing / Screen Time (App Timer + Grayscale 22:30) dan aturan *parking spot* HP di luar WC.

### D. Sholat 5 Waktu & Jadwal Tidur
- **Sholat 5 Waktu:** Auto-fetch harian dari **API Kemenag / MyQuran / Aladhan (Rp 0)** sesuai kota user -> jadwal reminder Subuh–Isya di `#briefing` + check-in 1-tap.
- **Tidur (`health.sleep_logs`):** Reminder *wind-down* malam; durasi `< 6 jam` ditandai sebagai faktor risiko naiknya hormon lapar (*ghrelin*) & kambuh rokok/doomscroll.

---

## 4. Arsitektur Fase Next (Fase 4): English Learning Voice & Huawei Watch Fit 5

### 4A. Voice Practice Khusus Modul English Speaking (Next Implementation)

- **Keputusan Produk (Hemat Token & Fokus):** Seluruh pemutar suara di Home (`LivingCielStage`), Chat Room, Kanban, Craving, Mini-Ciel, dan fitur **Sleep Call** resmi **dihapus**. Interaksi utama Ciel di Web PWA / APK / Telegram berjalan **100% text-first** agar kuota AI hemat dan bebas latensi.
- **Ruang Lingkup Voice (Fase Next):** Pipeline suara (*STT + TTS*) disiapkan **eksklusif hanya untuk modul belajar English Speaking** di `/learn` (latihan *shadowing* & *speaking interview drill*), bukan untuk obrolan harian maupun sleep call.
- **Opsi Implementasi Hemat Token di Fase Next:**
  1. **Cloud Neural Rp 0 (`edge-tts` + `Groq Whisper` Free):** Pelafalan aksen English natural tanpa perlu menyalakan GPU laptop.
  2. **Local GPU (RTX 3050 6 GB) / BYOK Opsional:** Bila nanti butuh voice custom atau latency lebih rendah khusus sesi latihan bahasa Inggris.
- **Batas Fase 1–3:** Seluruh fitur inti di Fase 1–3 berjalan penuh 100% lewat teks, gambar (`telegram_file_id`), dan inline button tanpa dependensi server suara.

### 4B. Integrasi Smartwatch: Huawei Watch Fit 5 (Fase Next)

| Kapabilitas | Realita Teknis Huawei Watch Fit 5 | Cara Integrasi ke `Ciel` |
| --- | --- | --- |
| **Workout Sync (Lari, Jalan, Sepeda, HR)** | Didukung penuh lewat **Huawei Health -> Strava** (*Me -> Privacy Management -> Data Sharing and Authorization -> Strava*). | `ciel` menangkap event olahraga via **Strava Webhook API (Rp 0)** dan menyimpannya ke `health.workout_logs`. |
| **Kalori Terbakar (*Calories Burned*)** | Secara klinis *calories burned* smartwatch sering overestimate **25–80%**. | Dicatat sebagai metrik latihan saja; **target kalori makan TIDAK otomatis dinaikkan** sebesar angka bakar kalori jam. |
| **Steps & Sleep** | Tersedia di Huawei Health (sinkronisasi Android Health Connect bergantung versi regional Huawei Health). | Input manual 5 detik / jembatan Android di fase ekspansi. |
| **Balas Telegram dari Jam** | Mendukung **baca notifikasi, balas teks cepat (quick reply), emoji, dan keyboard mini** langsung dari layar jam. **Tidak mendukung** rekam voice note audio baru atau voice-to-text Telegram bawaan (keterbatasan API HarmonyOS untuk chat pihak ketiga). | Gunakan teks quick-reply di jam untuk aksi 1-tap, dan gunakan **Voice Note Telegram di HP** saat ingin input suara panjang ke Ciel. |

- **Fase 1–3 vs Fase Next:** Di Fase 1–3, integrasi smartwatch cukup mengandalkan quick-log manual dan notifikasi Telegram standar yang otomatis tampil di layar jam (tanpa dependensi API jam). Integrasi penuh **Strava Webhook** + bridge **Steps/Sleep** masuk di **Fase Next (Fase 4)**.

---

## 5. Multi-Schema Neon Postgres (`user_id` Isolation)

- **`public.*`** *(existing Diablo — tidak diubah)*: `user_profiles`, `transactions`, `advisor_history`.
- **`health.*`**: `profiles`, `food_logs` *(angka makro + `telegram_file_id`, tanpa file gambar biner)*, `saved_meals`, `workout_logs`, `body_metrics`, `smoking_logs`, `bad_habits`, `habit_incidents`, `sleep_logs`.
- **`life.*`**: `users`, `auth_tokens` *(Telegram Magic Link + Demo Flag + BYOK)*, `chat_messages` *(2-way mirror Web PWA `/chat` + Telegram `Ciel HQ`, media via `telegram_file_id`)*, `push_subscriptions` *(VAPID Web Push)*, `tasks` *(Kanban `Kantor`, `Project`, `Learn`, `Personal`, `Deadline`)*, `agenda_events` *(tagging bebas: `Game`, `Bioskop`, `Marathon`, `Event`)*, `widget_layouts`, `schedules`, `reminder_logs`, `prayer_checkins`, `habit_checkins`, `learning_logs`, `learning_notes` *(Saku Catatan Markdown per bab + Export `.md`)*, `quiz_attempts`.

Estimasi pertumbuhan data ~8–12 MB/tahun vs kuota gratis Neon **512 MB** (media gambar disimpan di Telegram via `file_id` proxy = **0 MB di DB**).

---

## 6. Portfolio-Ready Multi-User & Strategi AI Hemat Token

- **Public Demo Mode (`/`):** Pengunjung portfolio bisa klik **Try Live Demo** untuk menjelajahi seluruh fitur dengan data dummy *read-only* tanpa daftar.
- **Auth Pengguna:** **Telegram Magic Link** (`/login` di `@CielBot` menghasilkan token sekali pakai untuk sesi web) + isolasi `user_id` ketat di setiap query SQL.
- **Klarifikasi AI Runtime (Antigravity vs Live App):** **Antigravity (`agy`)** hanya dipakai saat *development* & generate paket materi `ciel-learn`. Saat app Web PWA / APK live di Vercel, 100% AI memakai **Gemini API Free Tier** (Teks + Vision) dengan fallback otomatis & soft quota warning.
- **Proteksi Kuota AI (Rp 0/bulan):**
  1. **Zero-AI untuk aksi deterministik:** Klik tombol 1-tap habit check-in, rekap defisit/surplus akhir hari, `/rekap`, `/jadwal`, hitung BMR/TDEE/sisa kalori, Saku Catatan `.md`, dan `saved_meals` 100% murni SQL/kode (0 token).
  2. **Multi-Provider Fallback Resmi di Backend:** Primary **Gemini AI Studio Free Tier** (Teks + Vision foto makanan/struk via `telegram_file_id`) -> fallback teks/JSON ke **Groq Free Tier** / **OpenRouter `:free`** saat kena limit `429` + tampilkan warning halus di UI bila kuota gratis menipis.
  3. **Owner vs Tamu:** Akun owner (`OWNER_USER_ID`) memakai API key penuh; user publik mendapat kuota harian terbatas atau memakai **BYOK Gemini API Key** di `/settings`.
- **Cron Multi-Jadwal:** **cron-job.org (Rp 0)** memicu `GET /api/cron/tick` tiap 15–30 menit dengan secret header untuk mengatasi limit Vercel Hobby Cron (1x/hari) termasuk pengiriman **End-of-Day Calorie Deficit/Surplus Report**.

---

## 7. Design System V7 (`Smooth Minimalist Mimikyu 4-Time`) & Living Ciel Prototype

File desain native V7 terorganisir menjadi **11 Halaman & 36 Layar (Desktop + Mobile PWA 390px + Flow Modals)** (`10` FigCraft Variables 4 Modes Real-Time WIB, `9` images — zero rainbow/neon AI slop, 92% neutral surfaces + 1 butter-gold accent + 4-step tonal ramp) di [ciel-ui.figcraft](file:///D:/PERSONAL%20PROJECT/ciel/design/ciel-ui.figcraft) (buka via [Buka-Desain-Ciel.bat](file:///D:/PERSONAL%20PROJECT/ciel/design/Buka-Desain-Ciel.bat)) dan prototipe gerak interaktif di [Buka-Demo-Ciel-Gerak.bat](file:///D:/PERSONAL%20PROJECT/ciel/design/Buka-Demo-Ciel-Gerak.bat):

| Fase Waktu (WIB) | Tema & Karakter Mimikyu | Canvas | Surface | Floating Rail | Rag / Amber Accent | Blush Coral | Backdrop Stage |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Pagi** (`05:00–10:59`) | `Morning` · Mimikyu Rag-Cloth Cream | `#F6F3EC` | `#FFFFFF` | `#19171F` | `#B88424` | `#C2594E` | [ciel-stage-morning.png](file:///D:/PERSONAL%20PROJECT/ciel/design/assets/ciel-stage-morning.png) |
| **Siang** (`11:00–15:29`) | `Daylight` · Sunlit Midday Linen | `#F3F4F6` | `#FFFFFF` | `#191A22` | `#B38222` | `#BF554B` | [ciel-stage-daylight.png](file:///D:/PERSONAL%20PROJECT/ciel/design/assets/ciel-stage-daylight.png) *(jendela azure hand-painted anime)* |
| **Sore** (`15:30–18:29`) | `Sunset` · Golden Dusk Espresso | `#17141B` | `#201B26` | `#120F16` | `#E8BA5D` | `#D97568` | [ciel-stage-sunset.png](file:///D:/PERSONAL%20PROJECT/ciel/design/assets/ciel-stage-sunset.png) |
| **Malam** (`18:30–04:59`) | `Night` · Shadow Cloth Obsidian | `#111015` | `#19171E` | `#0D0C10` | `#EBD282` | `#D4756A` | [ciel-stage-twilight.png](file:///D:/PERSONAL%20PROJECT/ciel/design/assets/ciel-stage-twilight.png) |

*(Semua tema mengikuti jam WIB otomatis lewat `data-time-theme`, atau bisa di-override manual di `/settings` atau pill kanan atas.)*

### Arsitektur UI & Cakupan Layar V7 (36 Screens + Living Demo)
- **Auth, Onboarding & Public Demo (`01`):** Login Telegram Magic Link 3 langkah (identik dengan `@diablo_finance_bot`), Onboarding Step 1 (Antropometri Mifflin-St Jeor + WHO Asia-Pasifik + ISSN + live engine card), Onboarding Step 2 (Target Rokok, Habit Random 1-tap, Sholat Kota, Strava Watch Fit 5 & Saku Catatan `.md`), dan Landing **Try Live Demo**.
- **Home Split Layout + Customize + QuickLog (`02`):** Floating Rail kiri (`Home`, `Chat`, `Health`, `Board`, `Learn`, `Finance`, `Settings`), **Living Ciel Stage** kiri *(text-first tanpa Voice Player / Sleep Call)* dengan 4 backdrop ruang anime, dan 6 smooth cards kanan:
  1. `Calories Taken`: Dial kalori masuk + **Baseline TDEE Tanpa Olahraga (`2.050 kcal`)**, **Burn Strava (`-320 kcal`)**, **Est. Net Defisit/Surplus**, & catatan rekap akhir hari ke `#briefing`.
  2. `Ciel Learn`: Diurutkan otomatis berdasarkan **`due_date` terdekat** (`Besok`, `2 hari`, `4 hari`) + Saku Catatan `.md`.
  3. `Diablo Finance`: `Boleh Dipakai Hari Ini` + **Keluar Hari Ini vs Jatah Harian** + progress bar + **Pengingat Utang & Piutang** aktif *(tanpa bar 7 hari / hemat rokok)*.
  4. `Task & Kanban`: Tracking tugas pribadi lintas **`Kantor`**, **`Project`**, **`Learn`**, **`Personal`**, & **`Deadline`**.
  5. `Habit Reset & Sholat`: Strip sholat + **tombol 1-tap langsung** (`+1 btg`, `v Bersih` BAB tanpa HP/Scroll, `Tidur`) + tombol **`/craving`** *(dipindah dari Finance)* + sinkron inline button Telegram `#briefing`.
  6. `Agenda & Deadline`: Tagging bebas (`Game`, `Bioskop`, `Marathon`, `Event`) + tombol `+ Tambah`.
- **Living Moving Ciel Engine (`ciel-living-demo.html`, Rp 0):** Lapisan 2.5D menggunakan [bg-daylight-room.png](file:///D:/PERSONAL%20PROJECT/ciel/design/assets/bg-daylight-room.png) + cutout transparan [ciel-cutout.png](file:///D:/PERSONAL%20PROJECT/ciel/design/assets/ciel-cutout.png), CSS breathing 4.2s & micro-sway, Canvas 2D partikel suasana, mood switcher (`Caring`, `Tsundere`), dan chat teks interaktif 1-tap habit *(tanpa Web Speech / Voice Strip / Sleep Call)*.
- **Hybrid Mirror Chat Room (`03`):** 5 Topic `#briefing/#health/#finance/#learn/#general` **2-way mirror** dengan Telegram `Ciel HQ`, media via **`telegram_file_id` proxy (0 MB DB)**, kartu foto makanan TKPI interaktif, serta aksi `Rekap Akhir Hari (0 Token)` *(tanpa Voice/Sleep Call)*.
- **Ciel Health, TKPI Scanner & Watch Fit 5 (`04`):** Segmented Calorie Dial (`Masuk`, `Baseline`, `Strava Burn`, `Est. Net Defisit`), alur 3-langkah AI Calorie Scanner, 1-tap Habit check-in, `/craving` 3-menit timer, dan Strava Webhook Watch Fit 5 *(Fase Next — dengan kebijakan medis anti-overestimate burn kalori jam & quick-reply teks HarmonyOS)*.
- **Task & Kanban Board (`/board`, `05`):** 4 kolom (`Backlog / Hari Ini`, `Fokus Sekarang`, `Review`, `Selesai`) + filter pill (`Semua`, `Kantor`, `Project`, `Learn`, `Personal`, `Deadline`) + modal detail tugas *(text-first Gemini Advisor, tanpa suara/Notion)*.
- **2-Level Dicoding-Style Learn Studio (`06`):** Katalog multi-course urut **due date terdekat** (`English Speaking` ditandai `Voice Drill · Next Phase`), Focus Classroom lengkap dengan **Saku Catatan Materi** bergaya Notion (Markdown block toolbar + Neon DB + **`Export .md`**) dalam **2 mode toggle (`Split Panel Kanan` & `Drawer Bawah`)**, Floating Mini-Ciel Tutor (`+ Tempel ke Catatan`, teks Gemini Free), & Quiz `Aturan` / `Riwayat`.
- **Live Diablo Finance 5-Route Parity (`07` & `08`):** Kesesuaian 100% dengan struktur web live `D:\PERSONAL PROJECT\diablo` dalam estetika smooth minimal Mimikyu (zero colored top wallet borders / rainbow slices, **5 slot jam belanja urut `Dini Hari → Pagi → Siang → Sore → Malam`** sesuai `period-report.js`, & blok `Aset Bersih & Utang` tanpa hardcode aset/dummy hemat rokok):
  1. `Beranda`: Hero *Boleh Dipakai Hari Ini* (`PaceRing` 33% + agen note), `Sumber Dana` netral + type pills (`BNI/SAQU/CASH/LATER`), `Aset Bersih & Utang` + `Net harian`, `Tagihan Terdekat` tanggal kotak, `Transaksi Terbaru` (`NEED/WANT/MASUK`), `Pola Belanja & Rutin Variabel`.
  2. `Riwayat`: Compact Filter Card (Search + Kategori + Periode + Intent Pills + Filter Dompet) + daftar harian + switch dompet inline + delete.
  3. `Tabungan`: Sub-tab `Dompet & Pos / Gajian / Tagihan & Utang / Cicilan / Wishlist`, `Savings Pots` (`PaceRing`), `Checklist Gajian Tgl 25`, `Simplifiable` Utang/Piutang, `Cicilan Berjangka`.
  4. `Laporan`: `Download Sheet (.csv)`, 4-KPI Vault neutral-ink + bar rasio `Masuk vs Keluar`, `IntentDonut` tonal 4-step Mimikyu, `Pola Jam Belanja (5 Slot)`, `Rutin Variabel (4 Siklus)`.
  5. `Atur`: `Simulasi Alokasi Bulanan` 3-segmen, `Personalisasi Agen AI` + Live Preview Ciel, & `Tagihan Tetap & Sinking Fund`.
- **Settings & Mobile PWA 390px (`09`–`11`):** Settings (`Gemini API Free` + `Groq/OpenRouter` fallback, `Saku Catatan .md`, `Telegram file_id 0 MB DB`), **7 layar penuh Mobile PWA (`390px`)** lengkap dengan Floating Bottom Bar *(tanpa Sleep Call)*, serta **Design System Spec (`36_Design_System_Mimikyu_4Time`)**.

---

## 8. Roadmap Eksekusi Bertahap

1. **Fase 0 — `course-architect` & `ciel-learn`:** Buat Global Skill `course-architect` (grounding Context7 + Interactive Diagram + YouTube Timestamp + `due_date`) dan struktur repo `ciel-learn`. *(Catatan belajar pakai Saku Catatan `.md` built-in di `ciel`, tanpa Notion.)*
2. **Fase 1 — `ciel` Core + Health Bot (`@CielBot`):** Scaffold Next.js TS + Neon `health.*` & `life.*`, bot Telegram `Ciel HQ` 5 Topics (`#briefing`, `#health`, `#finance`, `#learn`, `#general`), Onboarding Nutrisi Indo (TKPI + Baseline TDEE), Scanner Makan Foto/Teks, Rokok + Habit Random 1-tap + `/craving`, Sholat 5 Waktu, Agenda & Deadline ber-tag, End-of-Day Calorie Deficit/Surplus Report, & forward `#finance` ke Diablo.
3. **Fase 2 — Web Mobile PWA & Living Ciel Stage:** Implementasi seluruh layar sesuai V7 `ciel-ui.figcraft` (`01` Login/Onboarding/Demo, `/` Home 6 widgets + Living Ciel text-first, `/chat` 2-Way Mirror, `/health` Dial TDEE+Strava + Scanner + `/craving`, `/board` Kanban Kantor/Project/Learn/Deadline, `/learn` 2-Level Dicoding Studio + Saku Catatan `.md` Mode Kanan/Bawah + Mini-Ciel, `/settings`, Mobile PWA `390px`), tema **Smooth Minimalist Mimikyu 4-Time (`Morning / Daylight / Sunset / Night`)**, & Live Demo Mode.
4. **Fase 3 — Unified Finance & Adaptive Intelligence:** Migrasi penuh 5 route `/finance` (`Beranda`, `Riwayat`, `Tabungan`, `Laporan`, `Atur`) sesuai live `diablo` ke `ciel`, matikan cron lama Diablo, aktifkan Adaptive TDEE & analisis jam rawan kambuh mingguan.
5. **Fase Next (Fase 4) — English Speaking Voice Practice & Huawei Watch Fit 5:**
   - **4A. Voice Practice Khusus English Speaking (`/learn`):** Aktifkan latihan *shadowing* & *speaking interview drill* khusus modul bahasa Inggris (`Groq Whisper` STT + `edge-tts` / opsional GPU lokal). Tidak dipakai di chat harian maupun sleep call untuk hemat token.
   - **4B. Huawei Watch Fit 5 Integration:** Aktifkan Huawei Health → Strava Webhook API (Rp 0) ke `health.workout_logs` (burn olahraga tampil terpisah di `Calories Taken` sebagai pembanding defisit tanpa menaikkan batas makan secara otomatis), serta optimasi format quick-reply teks Telegram untuk layar jam.
