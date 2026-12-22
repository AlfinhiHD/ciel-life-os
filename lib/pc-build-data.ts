export interface OwnedGearItem {
  id: string;
  category: string;
  name: string;
  specs: string;
  status: "owned" | "upgrade";
  note: string;
}

export interface PcAnatomyPart {
  id: string;
  shortName: string;
  name: string;
  role: string;
  talksTo: string[];
  detail: string;
  ifDegraded: string;
  keyMetric: string;
  priceGuide: string;
}

export interface PcWorkflowScenario {
  id: "boot" | "gaming-240hz" | "coding-docker" | "video-edit";
  label: string;
  summary: string;
  activeParts: string[];
  bottleneckWatch: string;
  pathLabels: string[];
}

export interface PcGpuSpec {
  id: string;
  brand: "AMD" | "NVIDIA" | "Intel";
  name: string;
  arch: string;
  vramGb: number;
  memType: "GDDR6" | "GDDR7";
  busBit: number;
  bandwidthGbps: number;
  tdpW: number;
  upscaler: string;
  fps1080Esports: number;
  fps1080Aaa: number;
  rtScore: number;
  priceIdr: number;
  priceRange: string;
  bestFor: string;
}

export interface PcCpuSpec {
  id: string;
  brand: "AMD" | "Intel";
  name: string;
  socket: "AM4" | "LGA1700" | "AM5";
  ramType: "DDR4" | "DDR5";
  coresThreads: string;
  l3CacheMb: number;
  tdpW: number;
  singleCoreScore: number;
  gaming240Score: number;
  priceIdr: number;
  priceRange: string;
  note: string;
}

export interface PcMonitorProfile {
  id: "1080p-240" | "1080p-144" | "1440p-165" | "4k-60";
  label: string;
  resolution: string;
  refreshHz: number;
  frameBudgetMs: number;
  cpuDemandFactor: number;
  gpuDemandFactor: number;
  note: string;
}

export interface PcMonitorPanel {
  id: "ips" | "va" | "tn" | "oled";
  name: string;
  colorAccuracy: string;
  contrast: string;
  responseTime: string;
  viewingAngle: string;
  burnInRisk: string;
  priceTier: string;
  pros: string;
  cons: string;
  bestFor: string;
}

export interface PcMouseGrip {
  id: "palm" | "claw" | "fingertip";
  name: string;
  contactPoints: string;
  humpStyle: string;
  weightIdeal: string;
  handControl: string;
  recommendedShape: string;
  examples: string;
}

export interface PcMouseSensor {
  id: "paw3311" | "paw3395" | "paw3950";
  name: string;
  tier: string;
  maxPolling: string;
  maxDpi: string;
  trackingIps: number;
  accelG: number;
  batteryImpact: string;
  verdict: string;
}

export type WishlistPriority = "high" | "medium" | "low";

export interface BuildSlotOption {
  id: string;
  label: string;
  specs: string;
  priceIdr: number;
  watt: number;
  priority: WishlistPriority;
  note: string;
  url: string;
}

export interface BuildSlot {
  slotId: string;
  slotLabel: string;
  required: boolean;
  defaultOptionId: string;
  options: BuildSlotOption[];
}

export interface PcBuildTier {
  id: "tier-a-ddr4-value" | "tier-b-ddr4-sweetspot" | "tier-c-am5-futureproof";
  shortLabel: string;
  title: string;
  subtitle: string;
  platform: string;
  targetUse: string;
  slots: BuildSlot[];
}

export interface BuildSelectionSummary {
  totalPriceIdr: number;
  totalWatt: number;
  recommendedPsuWatt: number;
  selectedItems: Array<{
    slotId: string;
    slotLabel: string;
    option: BuildSlotOption;
  }>;
}

export interface WishlistPayload {
  action: "add_wishlist";
  name: string;
  price: number;
  saved: 0;
  priority: WishlistPriority;
  note: string;
  url: string;
}

export const USER_OWNED_GEAR: OwnedGearItem[] = [
  {
    id: "owned-monitor",
    category: "Monitor",
    name: "Lenovo Legion 24-10",
    specs: '23.8" IPS, 1920x1080 FHD, 240Hz, 0.5ms MPRT / 1ms GtG OD4, 99% sRGB, 1x DP 1.4 HBR3, 2x HDMI 2.1 TMDS, FreeSync Premium',
    status: "owned",
    note: "Sudah sangat ideal untuk esports 1080p 240Hz. Wajib pakai kabel DisplayPort 1.4 ke port GPU (bukan motherboard).",
  },
  {
    id: "owned-keyboard",
    category: "Keyboard",
    name: "Ajazz AK820 V2 75%",
    specs: "82 tombol + knob volume, Real Gasket Mount, 5-layer dampening, hot-swap 3/5-pin, PC plate, PBT keycaps",
    status: "owned",
    note: "Tidak perlu diganti. Sudah nyaman untuk mengetik lama maupun gaming kompetitif.",
  },
  {
    id: "upgrade-mouse",
    category: "Mouse",
    name: "Mouse Fantech lama",
    specs: "Kandidat upgrade ke wireless ringan 45-55g dengan sensor PAW3395 / PAW3950",
    status: "upgrade",
    note: "Prioritas upgrade periferal #2 untuk mengimbangi responsivitas layar 240Hz.",
  },
  {
    id: "upgrade-chair",
    category: "Kursi",
    name: "Kursi plastik",
    specs: "Kandidat upgrade ke kursi ergonomis mesh dengan lumbar support dan headrest",
    status: "upgrade",
    note: "Prioritas upgrade #1 untuk kesehatan tulang belakang saat kerja/gaming lama.",
  },
];

export const PC_ANATOMY_PARTS: PcAnatomyPart[] = [
  {
    id: "cpu",
    shortName: "CPU",
    name: "Processor (CPU)",
    role: "Otak logika & pengatur frame rate (game logic, AI NPC, compile kode, Docker).",
    talksTo: ["ram", "mobo", "gpu", "cooler"],
    detail: "Mengambil instruksi dari RAM, memproses logika aplikasi/game, lalu mengirim perintah gambar (draw calls) ke GPU. Di 1080p 240Hz, kecepatan single-core dan L3 Cache sangat menentukan FPS maksimal.",
    ifDegraded: "CPU lemah atau kepanasan membuat GPU menganggur (CPU bottleneck): FPS tertahan dan terasa stutter saat adegan ramai.",
    keyMetric: "Core/Thread, Clock GHz, IPC, L3 Cache",
    priceGuide: "Rp2,0 jt - Rp5,6 jt (Des 2026)",
  },
  {
    id: "cooler",
    shortName: "Cooler",
    name: "CPU Cooler",
    role: "Membuang panas dari permukaan IHS CPU agar clock tetap stabil.",
    talksTo: ["cpu", "case"],
    detail: "Heatpipe tembaga menyerap panas CPU menuju sirip aluminium, lalu kipas 120mm meniupnya keluar lewat airflow casing. Air cooler tower (AK400/PA120) sudah sangat cukup untuk CPU 65W-120W.",
    ifDegraded: "Suhu menyentuh 95-100 C memicu thermal throttling: CPU otomatis menurunkan GHz sehingga FPS anjlok tiba-tiba.",
    keyMetric: "TDP rating (W), tinggi tower (mm), kebisingan",
    priceGuide: "Rp440 rb - Rp610 rb (air tower)",
  },
  {
    id: "mobo",
    shortName: "Mobo",
    name: "Motherboard",
    role: "Papan sirkuit utama yang menyatukan dan mengatur lalu lintas seluruh komponen.",
    talksTo: ["cpu", "ram", "gpu", "ssd", "psu"],
    detail: "Menentukan socket CPU (AM4/AM5/LGA1700), tipe RAM (DDR4/DDR5), jalur PCIe untuk GPU dan NVMe, kualitas listrik VRM, serta port belakang (USB, LAN, audio, Wi-Fi).",
    ifDegraded: "VRM lemah atau salah socket/chipset bisa membuat komponen tidak bisa dipasang atau clock CPU turun saat beban penuh.",
    keyMetric: "Socket, Chipset, VRM, slot M.2 & Wi-Fi",
    priceGuide: "Rp1,35 jt - Rp3,0 jt",
  },
  {
    id: "ram",
    shortName: "RAM",
    name: "Memori Utama (RAM)",
    role: "Meja kerja super cepat untuk data aplikasi dan game yang sedang aktif.",
    talksTo: ["cpu", "mobo"],
    detail: "CPU jauh lebih cepat mengambil data dari RAM dibanding SSD. Wajib dipasang Dual Channel (2 keping) dan aktifkan XMP/EXPO di BIOS agar kecepatannya tidak mentok di angka bawaan.",
    ifDegraded: "Kapasitas kurang membuat sistem memakai SSD (swap/paging) sehingga alt-tab patah-patah dan stutter saat game berat + Discord + browser.",
    keyMetric: "Kapasitas (GB), DDR4/DDR5, MT/s, CL latency",
    priceGuide: "DDR4 16-32GB Rp2,0-5,3 jt | DDR5 32GB Rp8,4-11,9 jt",
  },
  {
    id: "gpu",
    shortName: "GPU",
    name: "VGA / Graphics Card (GPU)",
    role: "Mesin render visual 3D, shader, ray tracing, serta akselerasi AI lokal.",
    talksTo: ["cpu", "mobo", "psu"],
    detail: "Menerima daftar objek dari CPU, menggambar jutaan piksel tiap detik, lalu mengirim sinyal gambar melalui kabel DisplayPort/HDMI langsung ke monitor Lenovo Legion 24-10.",
    ifDegraded: "GPU kurang kuat atau VRAM penuh memaksa game menurunkan tekstur dan membuat FPS jatuh jauh di bawah 240Hz.",
    keyMetric: "VRAM (GB), bandwidth GB/s, arsitektur, TDP",
    priceGuide: "Rp4,7 jt - Rp17,8 jt (Des 2026)",
  },
  {
    id: "ssd",
    shortName: "SSD",
    name: "Storage (SSD NVMe)",
    role: "Gudang permanen untuk Windows, aplikasi, project coding, dan file game.",
    talksTo: ["mobo", "ram"],
    detail: "NVMe PCIe Gen4 terhubung langsung lewat jalur PCIe ke CPU/chipset, jauh lebih cepat dari HDD dan SSD SATA. Mempercepat boot Windows, loading map game, dan build project.",
    ifDegraded: "Storage hampir penuh (>90%) menurunkan kecepatan tulis SSD; HDD lama bikin loading Windows dan game terasa sangat lambat.",
    keyMetric: "Protokol NVMe Gen4, kapasitas, DRAM/HMB, TBW",
    priceGuide: "500GB Rp1,83 jt | 1TB Rp2,95 jt (Des 2026)",
  },
  {
    id: "psu",
    shortName: "PSU",
    name: "Power Supply (PSU)",
    role: "Jantung penyalur listrik AC dinding menjadi DC stabil dan aman.",
    talksTo: ["mobo", "gpu", "ssd", "case"],
    detail: "Menyediakan rail tegangan presisi (+12V, +5V, +3.3V) dengan proteksi OCP/OVP/SCP/OPP. Kualitas komponen internal (PSU Tier List/Cybenetics) jauh lebih penting dari sekadar stiker Watt besar.",
    ifDegraded: "PSU abal-abal berisiko mati mendadak, restart saat GPU tarik beban penuh, bahkan merusak motherboard/GPU/SSD sekaligus.",
    keyMetric: "Watt real +12V, rating 80+ Gold, ATX 3.0/3.1, garansi",
    priceGuide: "Rp1,15 jt - Rp1,55 jt (650-750W Gold)",
  },
  {
    id: "case",
    shortName: "Casing",
    name: "Casing Airflow Mesh",
    role: "Rumah fisik yang mengatur jalur masuk udara dingin dan buang udara panas.",
    talksTo: ["cooler", "gpu", "psu", "mobo"],
    detail: "Panel depan berlubang (mesh) memungkinkan fan intake meniup udara segar ke GPU dan CPU Cooler, lalu dibuang fan exhaust di belakang/atas. Menjaga ukuran mATX/ATX dan panjang GPU.",
    ifDegraded: "Panel depan kaca tertutup tanpa celah udara menjebak panas, membuat kipas berisik dan clock CPU/GPU turun.",
    keyMetric: "Panel mesh, ukuran form factor, panjang GPU max",
    priceGuide: "Rp450 rb - Rp950 rb",
  },
];

export const PC_WORKFLOW_SCENARIOS: PcWorkflowScenario[] = [
  {
    id: "boot",
    label: "1. Boot Windows",
    summary: "Saat tombol power ditekan, PSU menyuplai daya stabil, BIOS motherboard mengecek semua part, lalu Windows dimuat dari SSD NVMe ke RAM.",
    activeParts: ["psu", "mobo", "cpu", "ram", "ssd"],
    bottleneckWatch: "SSD NVMe Gen4 membuat boot 8-12 detik; HDD lama bisa 45-90 detik.",
    pathLabels: ["PSU", "Motherboard", "SSD NVMe", "RAM", "CPU"],
  },
  {
    id: "gaming-240hz",
    label: "2. Gaming 1080p 240Hz",
    summary: "Tekstur dimuat dari SSD ke RAM/VRAM, CPU menghitung fisika & posisi pemain 240 kali per detik, GPU menggambar frame, lalu dikirim ke Lenovo Legion 24-10 via DP 1.4.",
    activeParts: ["ssd", "ram", "cpu", "gpu", "cooler", "psu"],
    bottleneckWatch: "Di 1080p 240Hz, CPU single-core/L3 cache adalah gerbang utama sebelum GPU.",
    pathLabels: ["SSD", "RAM", "CPU", "GPU", "DP 1.4 -> 240Hz"],
  },
  {
    id: "coding-docker",
    label: "3. Coding, Browser & Docker",
    summary: "IDE, puluhan tab browser, dan container Docker bersaing memakai kapasitas RAM, multi-core CPU, serta kecepatan baca/tulis acak SSD NVMe.",
    activeParts: ["cpu", "ram", "ssd", "mobo", "cooler"],
    bottleneckWatch: "RAM 32GB jauh lebih terasa lega dibanding 16GB saat Docker + IDE + browser aktif bersamaan.",
    pathLabels: ["SSD NVMe", "RAM 32GB", "CPU Multi-Core", "Motherboard"],
  },
  {
    id: "video-edit",
    label: "4. Editing Video / AI Lokal",
    summary: "File mentah dibaca cepat dari SSD, timeline memakai RAM, sedangkan efek warna, encoding, dan model AI lokal (LLM/image) bertumpu pada GPU + VRAM besar.",
    activeParts: ["ssd", "ram", "gpu", "cpu", "psu", "case"],
    bottleneckWatch: "VRAM 12GB-16GB (Arc B580 / RX 9060 XT / RTX 5060 Ti 16GB) mencegah crash out-of-memory di AI lokal.",
    pathLabels: ["SSD Gen4", "RAM", "VRAM & GPU", "PSU Stabil"],
  },
];

export const PC_GPU_CATALOG: PcGpuSpec[] = [
  {
    id: "rx-6600-xt",
    brand: "AMD",
    name: "Radeon RX 6600 XT 8GB",
    arch: "RDNA 2",
    vramGb: 8,
    memType: "GDDR6",
    busBit: 128,
    bandwidthGbps: 256,
    tdpW: 160,
    upscaler: "FSR 3",
    fps1080Esports: 265,
    fps1080Aaa: 68,
    rtScore: 38,
    priceIdr: 4690000,
    priceRange: "Rp4,5 - 4,9 jt",
    bestFor: "Entry value 1080p esports & AAA setting High",
  },
  {
    id: "rtx-4060",
    brand: "NVIDIA",
    name: "GeForce RTX 4060 8GB",
    arch: "Ada Lovelace",
    vramGb: 8,
    memType: "GDDR6",
    busBit: 128,
    bandwidthGbps: 272,
    tdpW: 115,
    upscaler: "DLSS 3 + Frame Gen",
    fps1080Esports: 280,
    fps1080Aaa: 74,
    rtScore: 56,
    priceIdr: 5200000,
    priceRange: "Rp4,3 - 5,8 jt (stok terbatas)",
    bestFor: "Hemat daya 115W, encoder NVENC & ekosistem CUDA",
  },
  {
    id: "arc-b580",
    brand: "Intel",
    name: "Intel Arc B580 12GB",
    arch: "Xe2 Battlemage",
    vramGb: 12,
    memType: "GDDR6",
    busBit: 192,
    bandwidthGbps: 456,
    tdpW: 190,
    upscaler: "XeSS 2",
    fps1080Esports: 275,
    fps1080Aaa: 82,
    rtScore: 58,
    priceIdr: 7500000,
    priceRange: "Rp7,2 - 8,0 jt",
    bestFor: "VRAM 12GB termurah & bandwidth 456 GB/s (wajib Resizable BAR)",
  },
  {
    id: "rtx-5060",
    brand: "NVIDIA",
    name: "GeForce RTX 5060 8GB",
    arch: "Blackwell",
    vramGb: 8,
    memType: "GDDR7",
    busBit: 128,
    bandwidthGbps: 448,
    tdpW: 145,
    upscaler: "DLSS 4 Multi-Frame Gen",
    fps1080Esports: 320,
    fps1080Aaa: 96,
    rtScore: 72,
    priceIdr: 8650000,
    priceRange: "Rp8,6 - 9,9 jt",
    bestFor: "1080p kencang + DLSS 4 + CUDA/NVENC terbaru",
  },
  {
    id: "rx-9060-xt-16",
    brand: "AMD",
    name: "Radeon RX 9060 XT 16GB",
    arch: "RDNA 4",
    vramGb: 16,
    memType: "GDDR6",
    busBit: 128,
    bandwidthGbps: 320,
    tdpW: 160,
    upscaler: "FSR 4 + 32MB Infinity Cache",
    fps1080Esports: 335,
    fps1080Aaa: 108,
    rtScore: 76,
    priceIdr: 10800000,
    priceRange: "Rp10,8 - 11,8 jt",
    bestFor: "Sweet spot 16GB VRAM untuk AAA Ultra jangka panjang & 1440p",
  },
  {
    id: "rtx-5060-ti-16",
    brand: "NVIDIA",
    name: "GeForce RTX 5060 Ti 16GB",
    arch: "Blackwell",
    vramGb: 16,
    memType: "GDDR7",
    busBit: 128,
    bandwidthGbps: 672,
    tdpW: 180,
    upscaler: "DLSS 4 Multi-Frame Gen",
    fps1080Esports: 350,
    fps1080Aaa: 116,
    rtScore: 84,
    priceIdr: 13000000,
    priceRange: "Rp11,5 - 18,5 jt (fluktuatif)",
    bestFor: "AI lokal (VRAM 16GB + CUDA) & creator + gaming 1080p-1440p",
  },
  {
    id: "rtx-5070",
    brand: "NVIDIA",
    name: "GeForce RTX 5070 12GB",
    arch: "Blackwell",
    vramGb: 12,
    memType: "GDDR7",
    busBit: 192,
    bandwidthGbps: 672,
    tdpW: 250,
    upscaler: "DLSS 4 Multi-Frame Gen",
    fps1080Esports: 400,
    fps1080Aaa: 142,
    rtScore: 95,
    priceIdr: 16500000,
    priceRange: "Rp16,1 - 17,8 jt",
    bestFor: "Kelas 1440p high-refresh / AAA ray tracing penuh",
  },
];

export const PC_CPU_CATALOG: PcCpuSpec[] = [
  {
    id: "ryzen-5-5600",
    brand: "AMD",
    name: "Ryzen 5 5600",
    socket: "AM4",
    ramType: "DDR4",
    coresThreads: "6C / 12T",
    l3CacheMb: 32,
    tdpW: 65,
    singleCoreScore: 70,
    gaming240Score: 72,
    priceIdr: 2000000,
    priceRange: "Rp1,97 - 2,10 jt",
    note: "Raja value DDR4 untuk hemat budget di krisis RAM 2026.",
  },
  {
    id: "i5-14400f",
    brand: "Intel",
    name: "Core i5-14400F",
    socket: "LGA1700",
    ramType: "DDR4",
    coresThreads: "10C / 16T (6P+4E)",
    l3CacheMb: 20,
    tdpW: 65,
    singleCoreScore: 81,
    gaming240Score: 81,
    priceIdr: 2600000,
    priceRange: "Rp2,50 - 2,75 jt",
    note: "Multitasking kuat (Docker/editing) di atas platform DDR4 yang lebih murah.",
  },
  {
    id: "ryzen-5-7500f",
    brand: "AMD",
    name: "Ryzen 5 7500F",
    socket: "AM5",
    ramType: "DDR5",
    coresThreads: "6C / 12T",
    l3CacheMb: 32,
    tdpW: 65,
    singleCoreScore: 86,
    gaming240Score: 87,
    priceIdr: 2510000,
    priceRange: "Rp2,33 - 2,68 jt",
    note: "Titik masuk terbaik platform AM5; jalur upgrade ke seri X3D terbuka.",
  },
  {
    id: "ryzen-5-9600x",
    brand: "AMD",
    name: "Ryzen 5 9600X",
    socket: "AM5",
    ramType: "DDR5",
    coresThreads: "6C / 12T (Zen 5)",
    l3CacheMb: 32,
    tdpW: 65,
    singleCoreScore: 95,
    gaming240Score: 92,
    priceIdr: 3700000,
    priceRange: "Rp3,50 - 4,76 jt",
    note: "IPC Zen 5 sangat kencang untuk efisiensi daya dan 240Hz kompetitif.",
  },
  {
    id: "ryzen-7-7800x3d",
    brand: "AMD",
    name: "Ryzen 7 7800X3D",
    socket: "AM5",
    ramType: "DDR5",
    coresThreads: "8C / 16T (3D V-Cache)",
    l3CacheMb: 96,
    tdpW: 120,
    singleCoreScore: 92,
    gaming240Score: 100,
    priceIdr: 5600000,
    priceRange: "Rp5,6 jt (tray)",
    note: "Raja 1080p 240Hz berkat L3 Cache 96MB yang menjaga 1% low FPS stabil.",
  },
];

export const PC_MONITOR_PROFILES: PcMonitorProfile[] = [
  {
    id: "1080p-240",
    label: "1080p 240Hz (Lenovo Legion 24-10)",
    resolution: "1920x1080",
    refreshHz: 240,
    frameBudgetMs: 4.17,
    cpuDemandFactor: 1.0,
    gpuDemandFactor: 0.72,
    note: "Target utama milikmu sekarang: CPU single-core & L3 Cache sangat penting agar 240 FPS tercapai konsisten.",
  },
  {
    id: "1080p-144",
    label: "1080p 144Hz",
    resolution: "1920x1080",
    refreshHz: 144,
    frameBudgetMs: 6.94,
    cpuDemandFactor: 0.82,
    gpuDemandFactor: 0.72,
    note: "Target lebih santai; bahkan CPU entry DDR4 sudah mudah memaksimalkan 144 FPS.",
  },
  {
    id: "1440p-165",
    label: "1440p 165Hz (2K)",
    resolution: "2560x1440",
    refreshHz: 165,
    frameBudgetMs: 6.06,
    cpuDemandFactor: 0.65,
    gpuDemandFactor: 1.15,
    note: "Beban berpindah ke GPU karena jumlah piksel naik ~78% dibanding 1080p.",
  },
  {
    id: "4k-60",
    label: "4K 60Hz (UHD)",
    resolution: "3840x2160",
    refreshHz: 60,
    frameBudgetMs: 16.67,
    cpuDemandFactor: 0.35,
    gpuDemandFactor: 1.95,
    note: "Sangat berat di GPU (4x piksel 1080p); CPU mid-range tidak akan bottleneck.",
  },
];

export const PC_MONITOR_PANELS: PcMonitorPanel[] = [
  {
    id: "ips",
    name: "IPS (In-Plane Switching)",
    colorAccuracy: "Sangat tinggi (99% sRGB+)",
    contrast: "Sedang (1000:1)",
    responseTime: "Cepat (1-4 ms GtG)",
    viewingAngle: "Sangat luas (178 derajat)",
    burnInRisk: "Tidak ada",
    priceTier: "Terjangkau - Menengah",
    pros: "Warna akurat, sudut pandang luas, teks tajam untuk coding, dan sangat kencang di kelas Fast IPS (termasuk Lenovo Legion 24-10).",
    cons: "Warna hitam di ruangan gelap sedikit kebiruan/glow (IPS glow).",
    bestFor: "All-rounder terbaik: coding, desain ringan, gaming kompetitif 240Hz.",
  },
  {
    id: "va",
    name: "VA (Vertical Alignment)",
    colorAccuracy: "Baik",
    contrast: "Tinggi (3000:1+)",
    responseTime: "Sedang (rawan black smearing)",
    viewingAngle: "Sedang",
    burnInRisk: "Tidak ada",
    priceTier: "Terjangkau - Menengah",
    pros: "Hitam jauh lebih pekat dibanding IPS, nyaman buat nonton film di ruang gelap.",
    cons: "Sering muncul bayangan gelap (black smearing) saat transisi cepat di game FPS.",
    bestFor: "Nonton film & game RPG santai di ruangan redup.",
  },
  {
    id: "tn",
    name: "TN (Twisted Nematic)",
    colorAccuracy: "Rendah (pucat)",
    contrast: "Rendah (<1000:1)",
    responseTime: "Sangat cepat (<1 ms)",
    viewingAngle: "Sempit (berubah warna miring)",
    burnInRisk: "Tidak ada",
    priceTier: "Entry atau Pro Esports",
    pros: "Motion clarity sangat tajam di model pro esports (misal DyAc).",
    cons: "Warna dan sudut pandang paling buruk untuk kerja, baca teks, atau nonton.",
    bestFor: "Khusus turnamen FPS murni.",
  },
  {
    id: "oled",
    name: "OLED / QD-OLED",
    colorAccuracy: "Sangat tinggi",
    contrast: "Tak terbatas (piksel mati)",
    responseTime: "Instan (0.03 ms GtG)",
    viewingAngle: "Sangat luas",
    burnInRisk: "Ada (taskbar/UI statis)",
    priceTier: "Premium (Rp8 - 18 jt+)",
    pros: "Kontras sempurna dan respons gerak nyaris tanpa blur.",
    cons: "Harga mahal, teks terkadang kurang tajam di fringing subpixel, dan butuh perawatan burn-in.",
    bestFor: "Gaming AAA sinematik & hiburan flagship dengan budget tinggi.",
  },
];

export const PC_MOUSE_GRIPS: PcMouseGrip[] = [
  {
    id: "palm",
    name: "Palm Grip",
    contactPoints: "Hampir seluruh telapak tangan & jari menempel penuh di bodi mouse.",
    humpStyle: "Tinggi & agak tengah/penuh (ergonomic contour).",
    weightIdeal: "55 - 70g",
    handControl: "Stabilitas tinggi, cocok untuk tracking panjang & kerja lama.",
    recommendedShape: "Bentuk ergonomis miring (ergo) berukuran medium-large.",
    examples: "Pulsar Xlite / Razer DeathAdder V3 / ATK Z1",
  },
  {
    id: "claw",
    name: "Claw Grip",
    contactPoints: "Pangkal telapak tangan menyentuh belakang mouse, jari melengkung seperti cakar.",
    humpStyle: "Punuk (hump) sedikit ke belakang untuk mengunci telapak.",
    weightIdeal: "42 - 55g",
    handControl: "Keseimbangan terbaik antara flick cepat dan micro-adjustment.",
    recommendedShape: "Simetris medium dengan punggung belakang sedikit terangkat.",
    examples: "VXE R1 Pro / Scyrox V8 / Endgame Gear XM2",
  },
  {
    id: "fingertip",
    name: "Fingertip Grip",
    contactPoints: "Hanya ujung jari yang menyentuh mouse; telapak tidak menyentuh bodi.",
    humpStyle: "Rendah dan bodi pendek agar jari bebas bergerak vertikal.",
    weightIdeal: "< 48g",
    handControl: "Micro-adjustment paling lincah, butuh kontrol pergelangan tangan stabil.",
    recommendedShape: "Simetris pendek, rendah, dan super ringan.",
    examples: "Scyrox V6 / Pulsar X2 Mini / Beast X Mini",
  },
];

export const PC_MOUSE_SENSORS: PcMouseSensor[] = [
  {
    id: "paw3311",
    name: "PixArt PAW3311",
    tier: "Entry Modern",
    maxPolling: "1000Hz (1 ms)",
    maxDpi: "12.000 DPI",
    trackingIps: 300,
    accelG: 35,
    batteryImpact: "Sangat irit (baterai awet mingguan)",
    verdict: "Cukup untuk kerja harian & gaming kasual, sudah jauh lebih stabil dari sensor office murah.",
  },
  {
    id: "paw3395",
    name: "PixArt PAW3395",
    tier: "Sweet Spot Kompetitif",
    maxPolling: "1000Hz - 4000Hz (0.25 ms)",
    maxDpi: "26.000 DPI",
    trackingIps: 650,
    accelG: 50,
    batteryImpact: "Seimbang di 1K; lebih boros jika dipaksa 4K",
    verdict: "Standar emas 2026 di kelas Rp700 rb - 1,1 jt (misal VXE R1 Pro). Nyaris mustahil spin-out.",
  },
  {
    id: "paw3950",
    name: "PixArt PAW3950",
    tier: "Flagship Esports",
    maxPolling: "8000Hz (0.125 ms)",
    maxDpi: "30.000 DPI",
    trackingIps: 750,
    accelG: 50,
    batteryImpact: "Tinggi di mode 4K-8K (charge tiap 1-3 hari)",
    verdict: "Tracking di permukaan kaca & 8K polling (misal Scyrox V6/V8). Butuh CPU kencang agar game tidak drop FPS saat 8K aktif.",
  },
];

export const PC_BUILD_TIERS: PcBuildTier[] = [
  {
    id: "tier-a-ddr4-value",
    shortLabel: "Tier A · Value DDR4",
    title: "Tier A: Value 240Hz Esports (AM4 DDR4)",
    subtitle: "Hemat maksimal di krisis RAM 2026. Fokus tembus 240+ FPS Valorant/CS2 & coding harian.",
    platform: "AM4 · DDR4",
    targetUse: "Esports 1080p 240Hz, AAA High 60-75 FPS, coding & multitasking harian",
    slots: [
      {
        slotId: "cpu",
        slotLabel: "Processor (CPU)",
        required: true,
        defaultOptionId: "a-cpu-5600",
        options: [
          {
            id: "a-cpu-5600",
            label: "AMD Ryzen 5 5600 (AM4, 6C/12T)",
            specs: "32MB L3 Cache, 65W, tray/box",
            priceIdr: 2000000,
            watt: 65,
            priority: "high",
            note: "Raja value AM4; cukup buat 240+ FPS game esports ringan.",
            url: "https://www.enterkomputer.com/",
          },
        ],
      },
      {
        slotId: "cooler",
        slotLabel: "CPU Cooler",
        required: true,
        defaultOptionId: "a-cooler-ak400",
        options: [
          {
            id: "a-cooler-ak400",
            label: "DeepCool AK400 120mm",
            specs: "Single tower, 4 heatpipe",
            priceIdr: 460000,
            watt: 5,
            priority: "medium",
            note: "Adem & senyap dibanding cooler bawaan.",
            url: "https://www.enterkomputer.com/",
          },
        ],
      },
      {
        slotId: "mobo",
        slotLabel: "Motherboard",
        required: true,
        defaultOptionId: "a-mobo-b550m",
        options: [
          {
            id: "a-mobo-b550m",
            label: "B550M DDR4 (Gigabyte / ASUS Prime)",
            specs: "AM4, PCIe 4.0, M.2 NVMe",
            priceIdr: 1375000,
            watt: 30,
            priority: "high",
            note: "Mendukung PCIe 4.0 penuh untuk GPU modern & NVMe Gen4.",
            url: "https://www.enterkomputer.com/",
          },
        ],
      },
      {
        slotId: "ram",
        slotLabel: "RAM",
        required: true,
        defaultOptionId: "a-ram-16",
        options: [
          {
            id: "a-ram-16",
            label: "DDR4 16GB (2x8GB) 3200MHz",
            specs: "Dual channel, XMP",
            priceIdr: 2100000,
            watt: 10,
            priority: "high",
            note: "Opsi paling hemat di harga memori 2026.",
            url: "https://www.enterkomputer.com/",
          },
          {
            id: "a-ram-32",
            label: "DDR4 32GB (2x16GB) 3200MHz",
            specs: "Team Elite Plus / V-GeN",
            priceIdr: 4820000,
            watt: 12,
            priority: "medium",
            note: "Lega untuk Docker + browser + game sekaligus.",
            url: "https://www.enterkomputer.com/",
          },
        ],
      },
      {
        slotId: "gpu",
        slotLabel: "VGA / GPU",
        required: true,
        defaultOptionId: "a-gpu-6600xt",
        options: [
          {
            id: "a-gpu-6600xt",
            label: "AMD Radeon RX 6600 XT 8GB",
            specs: "GDDR6, 128-bit, 160W TDP",
            priceIdr: 4690000,
            watt: 160,
            priority: "high",
            note: "Value FPS/Rupiah tertinggi di bawah Rp5 jt.",
            url: "https://www.enterkomputer.com/",
          },
          {
            id: "a-gpu-4060",
            label: "NVIDIA GeForce RTX 4060 8GB",
            specs: "GDDR6, DLSS 3, 115W TDP",
            priceIdr: 5200000,
            watt: 115,
            priority: "high",
            note: "Lebih irit listrik + NVENC/CUDA (cek stok lokal).",
            url: "https://www.enterkomputer.com/",
          },
        ],
      },
      {
        slotId: "ssd",
        slotLabel: "Storage (SSD NVMe)",
        required: true,
        defaultOptionId: "a-ssd-500",
        options: [
          {
            id: "a-ssd-500",
            label: "SSD NVMe Gen4 500GB",
            specs: "ADATA Legend 860 / Zhitai e7",
            priceIdr: 1830000,
            watt: 5,
            priority: "high",
            note: "Cukup untuk OS + 3-4 game utama.",
            url: "https://www.enterkomputer.com/",
          },
          {
            id: "a-ssd-1tb",
            label: "SSD NVMe Gen4 1TB",
            specs: "Klevv CRAS C715 / Zhitai e7",
            priceIdr: 2950000,
            watt: 6,
            priority: "medium",
            note: "Lebih lega biar tidak sering hapus game.",
            url: "https://www.enterkomputer.com/",
          },
        ],
      },
      {
        slotId: "psu",
        slotLabel: "Power Supply (PSU)",
        required: true,
        defaultOptionId: "a-psu-650",
        options: [
          {
            id: "a-psu-650",
            label: "PSU 650W 80+ Gold Tier Aman",
            specs: "Prime / MSI MAG A650GL / RM650e",
            priceIdr: 1300000,
            watt: 0,
            priority: "high",
            note: "Jangan pernah hemat di PSU; proteksi penuh OCP/OVP/SCP.",
            url: "https://www.enterkomputer.com/",
          },
        ],
      },
      {
        slotId: "case",
        slotLabel: "Casing Airflow Mesh",
        required: true,
        defaultOptionId: "a-case-tecware",
        options: [
          {
            id: "a-case-tecware",
            label: "Tecware Flatline / Neo M3 (Mesh)",
            specs: "mATX, panel depan mesh + fan",
            priceIdr: 550000,
            watt: 10,
            priority: "medium",
            note: "Airflow bersih dan ukuran kompak di meja.",
            url: "https://www.enterkomputer.com/",
          },
        ],
      },
    ],
  },
  {
    id: "tier-b-ddr4-sweetspot",
    shortLabel: "Tier B · Sweet Spot",
    title: "Tier B: Sweet Spot All-Rounder (LGA1700 DDR4)",
    subtitle: "Tanpa pajak DDR5 mahal, tapi CPU 10-core + RAM 32GB + GPU 12-16GB VRAM.",
    platform: "LGA1700 · DDR4",
    targetUse: "AAA 1080p Ultra, 240Hz kompetitif, Docker, editing & AI lokal ringan",
    slots: [
      {
        slotId: "cpu",
        slotLabel: "Processor (CPU)",
        required: true,
        defaultOptionId: "b-cpu-14400f",
        options: [
          {
            id: "b-cpu-14400f",
            label: "Intel Core i5-14400F (10C/16T)",
            specs: "6P+4E core, LGA1700, 65W",
            priceIdr: 2600000,
            watt: 65,
            priority: "high",
            note: "Kombinasi kuat gaming 240Hz dan multitasking berat.",
            url: "https://www.enterkomputer.com/",
          },
        ],
      },
      {
        slotId: "cooler",
        slotLabel: "CPU Cooler",
        required: true,
        defaultOptionId: "b-cooler-ak400",
        options: [
          {
            id: "b-cooler-ak400",
            label: "DeepCool AK400 120mm",
            specs: "Single tower 120mm",
            priceIdr: 460000,
            watt: 5,
            priority: "medium",
            note: "Cukup untuk i5-14400F harian.",
            url: "https://www.enterkomputer.com/",
          },
          {
            id: "b-cooler-pa120",
            label: "Thermalright Peerless Assassin 120 SE",
            specs: "Dual tower 120mm",
            priceIdr: 560000,
            watt: 8,
            priority: "medium",
            note: "Pendinginan ekstra senyap saat render panjang.",
            url: "https://www.enterkomputer.com/",
          },
        ],
      },
      {
        slotId: "mobo",
        slotLabel: "Motherboard",
        required: true,
        defaultOptionId: "b-mobo-b760m",
        options: [
          {
            id: "b-mobo-b760m",
            label: "B760M DDR4 (LGA1700)",
            specs: "PCIe 4.0, 2x M.2, XMP",
            priceIdr: 1600000,
            watt: 35,
            priority: "high",
            note: "Platform stabil, wajib aktifkan Resizable BAR untuk Arc/GPU baru.",
            url: "https://www.enterkomputer.com/",
          },
        ],
      },
      {
        slotId: "ram",
        slotLabel: "RAM",
        required: true,
        defaultOptionId: "b-ram-32",
        options: [
          {
            id: "b-ram-32",
            label: "DDR4 32GB (2x16GB) 3200MHz",
            specs: "Team Elite Plus / V-GeN",
            priceIdr: 4820000,
            watt: 12,
            priority: "high",
            note: "Hemat ~Rp4 jt dibanding DDR5 32GB di akhir 2026.",
            url: "https://www.enterkomputer.com/",
          },
        ],
      },
      {
        slotId: "gpu",
        slotLabel: "VGA / GPU",
        required: true,
        defaultOptionId: "b-gpu-b580",
        options: [
          {
            id: "b-gpu-b580",
            label: "Intel Arc B580 12GB GDDR6",
            specs: "192-bit, 456 GB/s, 190W",
            priceIdr: 7500000,
            watt: 190,
            priority: "high",
            note: "12GB VRAM value tinggi (wajib aktifkan Resizable BAR di BIOS).",
            url: "https://www.enterkomputer.com/",
          },
          {
            id: "b-gpu-5060",
            label: "NVIDIA RTX 5060 8GB GDDR7",
            specs: "Blackwell, DLSS 4, 145W",
            priceIdr: 8650000,
            watt: 145,
            priority: "high",
            note: "Ekstra kencang + DLSS 4 + CUDA stabil.",
            url: "https://www.enterkomputer.com/",
          },
          {
            id: "b-gpu-9060xt",
            label: "AMD Radeon RX 9060 XT 16GB",
            specs: "RDNA 4, FSR 4, 160W",
            priceIdr: 10800000,
            watt: 160,
            priority: "high",
            note: "16GB VRAM paling aman untuk AAA masa depan.",
            url: "https://www.enterkomputer.com/",
          },
        ],
      },
      {
        slotId: "ssd",
        slotLabel: "Storage (SSD NVMe)",
        required: true,
        defaultOptionId: "b-ssd-1tb",
        options: [
          {
            id: "b-ssd-1tb",
            label: "SSD NVMe Gen4 1TB",
            specs: "Klevv CRAS C715 / Zhitai e7",
            priceIdr: 2950000,
            watt: 6,
            priority: "high",
            note: "Ruang nyaman buat Windows, dev tools, dan banyak game.",
            url: "https://www.enterkomputer.com/",
          },
        ],
      },
      {
        slotId: "psu",
        slotLabel: "Power Supply (PSU)",
        required: true,
        defaultOptionId: "b-psu-750",
        options: [
          {
            id: "b-psu-750",
            label: "PSU 750W 80+ Gold Tier Aman",
            specs: "Super Flower Zillion FG / Antec G750",
            priceIdr: 1400000,
            watt: 0,
            priority: "high",
            note: "Headroom aman buat GPU masa depan hingga kelas 5070.",
            url: "https://www.enterkomputer.com/",
          },
        ],
      },
      {
        slotId: "case",
        slotLabel: "Casing Airflow Mesh",
        required: true,
        defaultOptionId: "b-case-montech",
        options: [
          {
            id: "b-case-montech",
            label: "Montech AIR 100 ARGB (Mesh)",
            specs: "mATX + 4 fan bawaan",
            priceIdr: 850000,
            watt: 12,
            priority: "medium",
            note: "Sudah dapat 4 fan, airflow langsung optimal tanpa beli kipas lagi.",
            url: "https://www.enterkomputer.com/",
          },
        ],
      },
    ],
  },
  {
    id: "tier-c-am5-futureproof",
    shortLabel: "Tier C · AM5 Future-Proof",
    title: "Tier C: Future-Proof AM5 (DDR5 + 16GB VRAM)",
    subtitle: "Jalur upgrade terpanjang: bisa loncat ke Ryzen X3D nanti tanpa ganti mobo atau RAM.",
    platform: "AM5 · DDR5",
    targetUse: "240Hz kompetitif maksimal, AAA Ultra, 1440p ready & AI lokal",
    slots: [
      {
        slotId: "cpu",
        slotLabel: "Processor (CPU)",
        required: true,
        defaultOptionId: "c-cpu-7500f",
        options: [
          {
            id: "c-cpu-7500f",
            label: "AMD Ryzen 5 7500F (AM5, 6C/12T)",
            specs: "32MB L3, 65W, DDR5",
            priceIdr: 2510000,
            watt: 65,
            priority: "high",
            note: "Basis AM5 paling hemat untuk upgrade ke X3D kelak.",
            url: "https://www.enterkomputer.com/",
          },
          {
            id: "c-cpu-9600x",
            label: "AMD Ryzen 5 9600X (AM5, Zen 5)",
            specs: "6C/12T IPC tinggi, 65W",
            priceIdr: 3700000,
            watt: 65,
            priority: "high",
            note: "Dorongan FPS 240Hz lebih tinggi di game CPU-bound.",
            url: "https://www.enterkomputer.com/",
          },
          {
            id: "c-cpu-7800x3d",
            label: "AMD Ryzen 7 7800X3D (3D V-Cache)",
            specs: "8C/16T, 96MB L3 Cache, 120W",
            priceIdr: 5600000,
            watt: 120,
            priority: "medium",
            note: "Puncak performa 1080p 240Hz & 1% low paling rata.",
            url: "https://www.enterkomputer.com/",
          },
        ],
      },
      {
        slotId: "cooler",
        slotLabel: "CPU Cooler",
        required: true,
        defaultOptionId: "c-cooler-pa120",
        options: [
          {
            id: "c-cooler-pa120",
            label: "Thermalright Peerless Assassin 120 SE",
            specs: "Dual tower 120mm",
            priceIdr: 560000,
            watt: 8,
            priority: "medium",
            note: "Siap mendinginkan hingga Ryzen 7 7800X3D.",
            url: "https://www.enterkomputer.com/",
          },
        ],
      },
      {
        slotId: "mobo",
        slotLabel: "Motherboard",
        required: true,
        defaultOptionId: "c-mobo-b650m",
        options: [
          {
            id: "c-mobo-b650m",
            label: "B650M DDR5 Wi-Fi (AM5)",
            specs: "VRM kokoh, PCIe 4.0, Wi-Fi",
            priceIdr: 2200000,
            watt: 35,
            priority: "high",
            note: "Investasi jangka panjang; AM5 mendukung lintas generasi CPU.",
            url: "https://www.enterkomputer.com/",
          },
        ],
      },
      {
        slotId: "ram",
        slotLabel: "RAM",
        required: true,
        defaultOptionId: "c-ram-32",
        options: [
          {
            id: "c-ram-16",
            label: "DDR5 16GB (1x16GB) 6000MHz",
            specs: "Mulai 1 keping, upgrade 32GB nanti",
            priceIdr: 5100000,
            watt: 10,
            priority: "high",
            note: "Kompromi harga 2026; tambah keping kedua saat harga turun.",
            url: "https://www.enterkomputer.com/",
          },
          {
            id: "c-ram-32",
            label: "DDR5 32GB (2x16GB) 6000MHz CL30",
            specs: "Klevv Fit V / Team T-Create, EXPO",
            priceIdr: 8860000,
            watt: 14,
            priority: "high",
            note: "Sweet spot AMD AM5 (dual channel 6000 MT/s CL30).",
            url: "https://www.enterkomputer.com/",
          },
        ],
      },
      {
        slotId: "gpu",
        slotLabel: "VGA / GPU",
        required: true,
        defaultOptionId: "c-gpu-9060xt",
        options: [
          {
            id: "c-gpu-9060xt",
            label: "AMD Radeon RX 9060 XT 16GB",
            specs: "RDNA 4, 16GB VRAM, 160W",
            priceIdr: 10800000,
            watt: 160,
            priority: "high",
            note: "Rasio VRAM/harga terbaik di kelas menengah atas.",
            url: "https://www.enterkomputer.com/",
          },
          {
            id: "c-gpu-5060ti",
            label: "NVIDIA RTX 5060 Ti 16GB GDDR7",
            specs: "Blackwell, CUDA, DLSS 4, 180W",
            priceIdr: 13000000,
            watt: 180,
            priority: "high",
            note: "Ideal untuk AI lokal 16GB VRAM + creator + 1440p.",
            url: "https://www.enterkomputer.com/",
          },
          {
            id: "c-gpu-5070",
            label: "NVIDIA RTX 5070 12GB GDDR7",
            specs: "Blackwell, 192-bit, 250W",
            priceIdr: 16500000,
            watt: 250,
            priority: "medium",
            note: "Flagship value 1440p high-refresh & ray tracing penuh.",
            url: "https://www.enterkomputer.com/",
          },
        ],
      },
      {
        slotId: "ssd",
        slotLabel: "Storage (SSD NVMe)",
        required: true,
        defaultOptionId: "c-ssd-1tb",
        options: [
          {
            id: "c-ssd-1tb",
            label: "SSD NVMe Gen4 1TB",
            specs: "Klevv CRAS C715 / Zhitai e7",
            priceIdr: 2950000,
            watt: 6,
            priority: "high",
            note: "Kecepatan tinggi untuk OS, model AI lokal & game AAA.",
            url: "https://www.enterkomputer.com/",
          },
        ],
      },
      {
        slotId: "psu",
        slotLabel: "Power Supply (PSU)",
        required: true,
        defaultOptionId: "c-psu-750",
        options: [
          {
            id: "c-psu-750",
            label: "PSU 750W 80+ Gold Tier Aman",
            specs: "Super Flower Zillion FG / Antec G750",
            priceIdr: 1450000,
            watt: 0,
            priority: "high",
            note: "Stabil untuk beban lonjakan RTX 5070 & Ryzen X3D.",
            url: "https://www.enterkomputer.com/",
          },
        ],
      },
      {
        slotId: "case",
        slotLabel: "Casing Airflow Mesh",
        required: true,
        defaultOptionId: "c-case-montech",
        options: [
          {
            id: "c-case-montech",
            label: "Montech AIR 100 ARGB (Mesh)",
            specs: "mATX + 4 fan bawaan",
            priceIdr: 850000,
            watt: 12,
            priority: "medium",
            note: "Aliran udara lega dan bersih untuk part kelas atas.",
            url: "https://www.enterkomputer.com/",
          },
        ],
      },
    ],
  },
];

export const PC_PERIPHERAL_UPGRADES: BuildSlot[] = [
  {
    slotId: "chair",
    slotLabel: "Kursi Ergonomis Mesh (Prioritas #1)",
    required: true,
    defaultOptionId: "p-chair-rexus",
    options: [
      {
        id: "p-chair-rexus",
        label: "Rexus NC3 / NC4 Ergonomic Mesh",
        specs: "Full mesh adem, headrest, lumbar support",
        priceIdr: 1350000,
        watt: 0,
        priority: "high",
        note: "Lonjakan besar dari kursi plastik; jaga postur punggung.",
        url: "https://www.tokopedia.com/",
      },
      {
        id: "p-chair-pexio",
        label: "Pexio Hervey / Fantech Ergonomic",
        specs: "Lumbar fleksibel, mesh awet jangka panjang",
        priceIdr: 2600000,
        watt: 0,
        priority: "high",
        note: "Kenyamanan duduk 6-8 jam/hari jauh lebih solid.",
        url: "https://www.tokopedia.com/",
      },
    ],
  },
  {
    slotId: "mouse",
    slotLabel: "Mouse Wireless Ringan (Prioritas #2)",
    required: true,
    defaultOptionId: "p-mouse-vxe",
    options: [
      {
        id: "p-mouse-vxe",
        label: "VXE R1 Pro (48g, PAW3395)",
        specs: "Wireless tri-mode, bentuk claw/palm-claw",
        priceIdr: 850000,
        watt: 0,
        priority: "high",
        note: "Sweet spot terbaik pengganti Fantech lama untuk layar 240Hz.",
        url: "https://www.tokopedia.com/",
      },
      {
        id: "p-mouse-scyrox",
        label: "Scyrox V6 / V8 (<45g, PAW3950, 8K)",
        specs: "Ultra ringan, polling 8K bawaan",
        priceIdr: 1250000,
        watt: 0,
        priority: "medium",
        note: "Pilihan kompetitif FPS untuk claw/fingertip grip.",
        url: "https://www.tokopedia.com/",
      },
    ],
  },
];

export function formatIdr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `Rp${Math.abs(safe).toLocaleString("id-ID")}`;
}

export function computeBottleneckSimulation(
  cpuId: string,
  gpuId: string,
  monitorId: PcMonitorProfile["id"]
): {
  cpuLoadPct: number;
  gpuLoadPct: number;
  verdict: "seimbang" | "cpu-bottleneck" | "gpu-bottleneck";
  verdictLabel: string;
  detail: string;
  estEsportsFps: number;
  estAaaFps: number;
  estSystemWatt: number;
  recommendedPsuWatt: number;
} {
  const cpu = PC_CPU_CATALOG.find((c) => c.id === cpuId) || PC_CPU_CATALOG[0];
  const gpu = PC_GPU_CATALOG.find((g) => g.id === gpuId) || PC_GPU_CATALOG[0];
  const monitor =
    PC_MONITOR_PROFILES.find((m) => m.id === monitorId) || PC_MONITOR_PROFILES[0];

  const cpuCap = cpu.gaming240Score * (1 / monitor.cpuDemandFactor);
  const gpuCap = (gpu.fps1080Aaa / 1.15) * (1 / monitor.gpuDemandFactor);

  const limiting = Math.min(cpuCap, gpuCap);
  const rawCpuLoad = Math.round(Math.min(100, Math.max(25, (limiting / cpuCap) * 96)));
  const rawGpuLoad = Math.round(Math.min(100, Math.max(25, (limiting / gpuCap) * 98)));

  const estEsportsFps = Math.round(
    Math.min(gpu.fps1080Esports * (1 / Math.sqrt(monitor.gpuDemandFactor)), cpu.gaming240Score * 3.85)
  );
  const estAaaFps = Math.round(
    Math.min(gpu.fps1080Aaa / monitor.gpuDemandFactor, cpu.gaming240Score * 1.45)
  );

  const estSystemWatt = cpu.tdpW + gpu.tdpW + 95;
  const minByGpu = gpu.tdpW >= 240 ? 750 : gpu.tdpW >= 180 ? 650 : 550;
  const recommendedPsuWatt = Math.max(
    minByGpu,
    Math.ceil((estSystemWatt * 1.45) / 50) * 50
  );

  const diff = rawCpuLoad - rawGpuLoad;
  let verdict: "seimbang" | "cpu-bottleneck" | "gpu-bottleneck" = "seimbang";
  let verdictLabel = "Seimbang (Ideal)";
  let detail = `${cpu.name} dan ${gpu.name} bekerja serasi di ${monitor.resolution} ${monitor.refreshHz}Hz tanpa ada satu pihak menganggur berat.`;

  if (diff >= 16) {
    verdict = "cpu-bottleneck";
    verdictLabel = "CPU Bottleneck";
    detail = `Pada ${monitor.resolution} ${monitor.refreshHz}Hz, ${cpu.name} bekerja penuh sementara ${gpu.name} tertahan. Pertimbangkan CPU lebih tinggi (misal Ryzen 5 7500F / 7800X3D) atau naikkan resolusi/setting grafis.`;
  } else if (diff <= -18) {
    verdict = "gpu-bottleneck";
    verdictLabel = "GPU-Bound (Normal di AAA/2K+)";
    detail = `${gpu.name} menjadi batas utama frame rate sementara ${cpu.name} masih longgar. Kondisi ini sehat untuk game AAA, tetapi untuk mengejar 240Hz konsisten kamu perlu GPU lebih kencang atau DLSS/FSR.`;
  }

  return {
    cpuLoadPct: rawCpuLoad,
    gpuLoadPct: rawGpuLoad,
    verdict,
    verdictLabel,
    detail,
    estEsportsFps,
    estAaaFps,
    estSystemWatt,
    recommendedPsuWatt,
  };
}

export function computeEdpiMetrics(
  dpi: number,
  inGameSens: number
): {
  edpi: number;
  category: "Rendah (Presisi Taktikal)" | "Sweet Spot Kompetitif" | "Tinggi (Lincah/Wrist)";
  cmPer360Val: number;
} {
  const safeDpi = Math.max(100, Math.min(32000, Number.isFinite(dpi) ? dpi : 800));
  const safeSens = Math.max(0.05, Math.min(10, Number.isFinite(inGameSens) ? inGameSens : 0.35));
  const edpi = Math.round(safeDpi * safeSens);
  // Valorant yaw = 0.07 deg per count -> cm/360 = (360 / (dpi * sens * 0.07)) * 2.54
  const cmPer360Val = Number(((360 / (safeDpi * safeSens * 0.07)) * 2.54).toFixed(1));

  let category:
    | "Rendah (Presisi Taktikal)"
    | "Sweet Spot Kompetitif"
    | "Tinggi (Lincah/Wrist)" = "Sweet Spot Kompetitif";
  if (edpi < 200) {
    category = "Rendah (Presisi Taktikal)";
  } else if (edpi > 400) {
    category = "Tinggi (Lincah/Wrist)";
  }

  return { edpi, category, cmPer360Val };
}

export function summarizeBuildSelection(
  slots: BuildSlot[],
  selectedOptionBySlot: Record<string, string>
): BuildSelectionSummary {
  const selectedItems = slots.map((slot) => {
    const chosenId = selectedOptionBySlot[slot.slotId] || slot.defaultOptionId;
    const option =
      slot.options.find((o) => o.id === chosenId) || slot.options[0];
    return {
      slotId: slot.slotId,
      slotLabel: slot.slotLabel,
      option,
    };
  });

  const totalPriceIdr = selectedItems.reduce((sum, item) => sum + item.option.priceIdr, 0);
  const totalWatt = selectedItems.reduce((sum, item) => sum + item.option.watt, 0);
  const gpuWatt =
    selectedItems.find((i) => i.slotId === "gpu")?.option.watt || 0;
  const minByGpu = gpuWatt >= 240 ? 750 : gpuWatt >= 180 ? 650 : 550;
  const recommendedPsuWatt =
    totalWatt > 0
      ? Math.max(minByGpu, Math.ceil((totalWatt * 1.45) / 50) * 50)
      : 0;

  return {
    totalPriceIdr,
    totalWatt,
    recommendedPsuWatt,
    selectedItems,
  };
}

export function buildWishlistPayload(item: {
  name: string;
  priceIdr: number;
  priority: WishlistPriority;
  note: string;
  url?: string;
}): WishlistPayload {
  return {
    action: "add_wishlist",
    name: item.name.trim().slice(0, 120),
    price: Math.max(0, Math.round(item.priceIdr)),
    saved: 0,
    priority: item.priority,
    note: item.note.trim().slice(0, 200),
    url: (item.url || "https://www.enterkomputer.com/").trim().slice(0, 300),
  };
}

export function buildBundleWishlistPayload(
  tierTitle: string,
  summary: BuildSelectionSummary,
  url?: string
): WishlistPayload {
  const partNames = summary.selectedItems
    .map((i) => i.option.label.split(" (")[0])
    .slice(0, 6)
    .join(", ");
  return buildWishlistPayload({
    name: `Paket ${tierTitle}`,
    priceIdr: summary.totalPriceIdr,
    priority: "high",
    note: `Estimasi Des 2026: ${partNames}. PSU rec ${summary.recommendedPsuWatt}W.`,
    url: url || "https://www.enterkomputer.com/",
  });
}
