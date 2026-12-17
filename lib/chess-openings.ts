import { Chess } from "chess.js";

export type ChessSide = "white" | "black";
export type ChessRepertoire = "danish" | "scotch" | "caro-kann" | "slav-d4";
export type BotOpeningStyle = "varied" | "greedy" | "disciplined";

export interface OpeningDrillStep {
  actor: "user" | "bot";
  san: string;
  altSan?: string[];
  note: string;
}

export interface OpeningScenario {
  id: string;
  side: ChessSide;
  repertoire: ChessRepertoire;
  title: string;
  triggerLabel: string;
  coreIdea: string;
  steps: OpeningDrillStep[];
}

export interface BookReplyOption {
  san: string;
  quality: "best" | "good" | "playable" | "trap-warning";
  note: string;
  weight?: number;
  styles?: BotOpeningStyle[];
}

export interface OpeningMoveFeedback {
  inBook: boolean;
  quality: "theory" | "good" | "principle-warning";
  headline: string;
  detail: string;
  recommendedSan?: string;
}

/** Normalize FEN to board + turn + castling + en-passant for stable position lookup. */
export function normalizeFenKey(fen: string): string {
  return fen.trim().split(/\s+/).slice(0, 4).join(" ");
}

export const CHESS_SCENARIOS: OpeningScenario[] = [
  {
    id: "danish-accepted",
    side: "white",
    repertoire: "danish",
    title: "Danish Gambit Accepted (Full Attack)",
    triggerLabel: "Lawan serakah makan c3 & b2",
    coreIdea:
      "Tukar 2 pion demi dua Gajah kembar di b2 dan c4 yang langsung menembak sayap raja Hitam. Fokus tempo dan serangan f7/g7.",
    steps: [
      { actor: "user", san: "e4", note: "Ambil pusat dan buka jalur Menteri serta Gajah terang." },
      { actor: "bot", san: "e5", note: "Hitam membalas simetris di pusat." },
      { actor: "user", san: "d4", note: "Langsung tantang e5 untuk memulai struktur Danish Gambit." },
      { actor: "bot", san: "exd4", note: "Hitam menerima tantangan pion pusat." },
      { actor: "user", san: "c3", note: "Inti Danish: umpan pion c3 agar diagonal c4 dan b2 siap terbuka." },
      { actor: "bot", san: "dxc3", note: "Hitam serakah memakan pion pertama." },
      { actor: "user", san: "Bc4", altSan: ["Nxc3"], note: "Keluarkan Gajah membidik f7 sambil menawarkan pion b2." },
      { actor: "bot", san: "cxb2", note: "Hitam memakan pion kedua." },
      { actor: "user", san: "Bxb2", note: "Dua Gajah monster aktif! Sekarang siap tekan f7/g7 dengan Qb3 atau Nf3." },
      { actor: "bot", san: "d6", note: "Hitam mencoba menutup diagonal dan membuka jalur Gajahnya." },
      { actor: "user", san: "Nf3", altSan: ["Qb3", "Nc3"], note: "Kembangkan Kuda menuju petak aktif dan siapkan rokade cepat." },
    ],
  },
  {
    id: "danish-schlechter",
    side: "white",
    repertoire: "danish",
    title: "Hadapi Schlechter Defense (5...d5!)",
    triggerLabel: "Lawan pintar balikin 1 pion lewat 5...d5",
    coreIdea:
      "Jangan panik saat lawan main 5...d5 untuk memaksa tukar Menteri. Ambil balik di d5, kembangkan buah dengan tempo, dan hindari endgame pasif.",
    steps: [
      { actor: "user", san: "e4", note: "Mulai dengan e4." },
      { actor: "bot", san: "e5", note: "Hitam balas e5." },
      { actor: "user", san: "d4", note: "Tantang pusat dengan d4." },
      { actor: "bot", san: "exd4", note: "Hitam makan d4." },
      { actor: "user", san: "c3", note: "Tawarkan Danish Gambit." },
      { actor: "bot", san: "dxc3", note: "Hitam makan c3." },
      { actor: "user", san: "Bc4", note: "Gajah aktif ke c4." },
      { actor: "bot", san: "cxb2", note: "Hitam makan b2." },
      { actor: "user", san: "Bxb2", note: "Gajah ambil balik b2." },
      { actor: "bot", san: "d5", note: "Schlechter Defense! Hitam mengembalikan 1 pion untuk menantang diagonal c4." },
      { actor: "user", san: "Bxd5", altSan: ["exd5"], note: "Ambil dengan Gajah untuk menjaga tekanan ke f7 dan siap hadapi Nf6." },
      { actor: "bot", san: "Nf6", note: "Hitam menyerang Gajah d5 dan membuka ruang rokade." },
      { actor: "user", san: "Bxf7+", altSan: ["Nc3"], note: "Taktik klasik! Korbankan Gajah f7 agar Raja Hitam kehilangan hak rokade sebelum ambil Menteri." },
    ],
  },
  {
    id: "danish-half-nxc3",
    side: "white",
    repertoire: "danish",
    title: "Half-Danish Aman (4. Nxc3)",
    triggerLabel: "Opsi lebih aman jika tidak mau minus 2 pion",
    coreIdea:
      "Setelah 3...dxc3, ambil balik dengan Kuda 4. Nxc3 (Alekhine Variation). Kamu hanya berkorban 1 pion, langsung unggul development tanpa risiko endgame minus dua pion.",
    steps: [
      { actor: "user", san: "e4", note: "Mulai e4." },
      { actor: "bot", san: "e5", note: "Hitam balas e5." },
      { actor: "user", san: "d4", note: "Dorong d4." },
      { actor: "bot", san: "exd4", note: "Hitam makan." },
      { actor: "user", san: "c3", note: "Tawarkan c3." },
      { actor: "bot", san: "dxc3", note: "Hitam makan c3." },
      { actor: "user", san: "Nxc3", note: "Half-Danish: ambil pion dengan Kuda, struktur aman hanya minus 1 pion." },
      { actor: "bot", san: "Nc6", note: "Hitam mengembangkan Kuda ke c6." },
      { actor: "user", san: "Bc4", note: "Bidik petak lemah f7 dan persiapkan Nf3 + O-O." },
    ],
  },
  {
    id: "danish-declined-d5",
    side: "white",
    repertoire: "danish",
    title: "Danish Declined (Lawan Balas 3...d5)",
    triggerLabel: "Jika musuh menolak makan c3 dan langsung d5",
    coreIdea:
      "Saat Hitam menolak 3...dxc3 dan melawan balik dengan 3...d5, ambil dulu di d5 lalu rebut pusat dengan c3xd4 saat Menteri Hitam keluar.",
    steps: [
      { actor: "user", san: "e4", note: "Kontrol pusat e4." },
      { actor: "bot", san: "e5", note: "Hitam balas e5." },
      { actor: "user", san: "d4", note: "Tantang pusat d4." },
      { actor: "bot", san: "exd4", note: "Hitam makan." },
      { actor: "user", san: "c3", note: "Dorong c3." },
      { actor: "bot", san: "d5", note: "Hitam menolak gambit dan menyerang balik pusat." },
      { actor: "user", san: "exd5", note: "Pukul d5 dulu supaya Hitam harus buang tempo ambil balik dengan Menteri." },
      { actor: "bot", san: "Qxd5", note: "Menteri Hitam keluar ke d5." },
      { actor: "user", san: "cxd4", note: "Ambil balik d4 secara gratis! Sekarang Putih punya pion pusat utuh plus tempo Nc3." },
      { actor: "bot", san: "Nc6", note: "Hitam menekan pion d4." },
      { actor: "user", san: "Nf3", note: "Lindungi d4 sambil develop Kuda secara alami." },
    ],
  },
  {
    id: "scotch-gambit",
    side: "white",
    repertoire: "scotch",
    title: "Scotch Gambit (Alternatif Putih Solid)",
    triggerLabel: "Agresif mirip Danish tapi lebih tahan banting di >1200",
    coreIdea:
      "Kembangkan Kuda f3 dulu baru dorong d4 dan Bc4. Tetap menyerang f7 dengan cepat, tapi jauh lebih sehat secara teori daripada Full Danish.",
    steps: [
      { actor: "user", san: "e4", note: "Kontrol pusat." },
      { actor: "bot", san: "e5", note: "Hitam balas e5." },
      { actor: "user", san: "Nf3", note: "Serang pion e5 sambil kembangkan Kuda." },
      { actor: "bot", san: "Nc6", note: "Hitam bertahan dengan Nc6." },
      { actor: "user", san: "d4", note: "Buka pusat dengan Scotch." },
      { actor: "bot", san: "exd4", note: "Hitam makan pion pusat." },
      { actor: "user", san: "Bc4", note: "Scotch Gambit! Biarkan pion d4 sebentar demi tempo Gajah ke f7 dan rokade cepat." },
      { actor: "bot", san: "Bc5", note: "Hitam menjaga pion d4." },
      { actor: "user", san: "c3", altSan: ["O-O", "Ng5"], note: "Tantang pion d4 atau lanjutkan dengan O-O untuk serangan bersih." },
    ],
  },
  {
    id: "caro-advance",
    side: "black",
    repertoire: "caro-kann",
    title: "Caro-Kann: Advance Variation (3. e5)",
    triggerLabel: "Paling sering ditemui di <1200: Putih dorong 3. e5",
    coreIdea:
      "Keluarkan Gajah terang ke f5 dulu sebelum menutup dengan e6, lalu serang pangkal rantai pion Putih di d4 menggunakan dorongan c5 dan Nc6.",
    steps: [
      { actor: "bot", san: "e4", note: "Putih buka e4." },
      { actor: "user", san: "c6", note: "Caro-Kann: siapkan d5 tanpa mengurung Gajah c8." },
      { actor: "bot", san: "d4", note: "Putih ambil penuh petak pusat." },
      { actor: "user", san: "d5", note: "Langsung tantang pion e4." },
      { actor: "bot", san: "e5", note: "Advance Variation! Putih merebut ruang dan menutup pusat." },
      { actor: "user", san: "Bf5", altSan: ["c5"], note: "Keluarkan Gajah terang keluar rantai pion SEBELUM langkah e6!" },
      { actor: "bot", san: "Nf3", note: "Putih mengembangkan Kuda menjaga d4." },
      { actor: "user", san: "e6", note: "Kunci struktur kokoh, buka jalan Gajah gelap ke e7." },
      { actor: "bot", san: "Be2", note: "Putih siap rokade." },
      { actor: "user", san: "c5", note: "Break wajib Caro-Kann Advance: hantam dasar rantai pion d4!" },
    ],
  },
  {
    id: "caro-classical",
    side: "black",
    repertoire: "caro-kann",
    title: "Caro-Kann: Classical & Anti-Trap Nd6#",
    triggerLabel: "Jika Putih balas 3. Nc3 (Wajib hafal h6 agar Gajah tidak terperangkap)",
    coreIdea:
      "Tukar dulu 3...dxe4 agar Kuda Putih terbuka, keluarkan 4...Bf5, lalu beri ruang mundur h6 saat Putih mendorong h4 agar Gajah aman.",
    steps: [
      { actor: "bot", san: "e4", note: "Putih buka e4." },
      { actor: "user", san: "c6", note: "Caro-Kann." },
      { actor: "bot", san: "d4", note: "Putih d4." },
      { actor: "user", san: "d5", note: "Tantang pusat d5." },
      { actor: "bot", san: "Nc3", note: "Putih menjaga e4 dengan Kuda." },
      { actor: "user", san: "dxe4", note: "Tukar di e4 agar Kuda Putih maju dan bisa diserang tempo." },
      { actor: "bot", san: "Nxe4", note: "Kuda Putih ke e4." },
      { actor: "user", san: "Bf5", altSan: ["Nd7", "Nf6"], note: "Keluarkan Gajah aktif menyerang Kuda e4." },
      { actor: "bot", san: "Ng3", note: "Putih mengusir Gajah." },
      { actor: "user", san: "Bg6", note: "Mundur ke petak aman g6 menjaga diagonal." },
      { actor: "bot", san: "h4", note: "Ancaman jebakan h5 untuk menjerat Gajah g6." },
      { actor: "user", san: "h6", note: "Kunci keselamatan! Buka pintu kabur h7 untuk Gajah dan hindari taktik h5." },
      { actor: "bot", san: "Nf3", note: "Putih develop Kuda." },
      { actor: "user", san: "Nd7", note: "Kembangkan Kuda ke d7 sambil menutup petak d6 dari jebakan smothered mate Nd6#!" },
    ],
  },
  {
    id: "caro-exchange-panov",
    side: "black",
    repertoire: "caro-kann",
    title: "Caro-Kann: Exchange & Panov (3. exd5)",
    triggerLabel: "Jika Putih langsung tukar 3. exd5 atau dorong 4. c4",
    coreIdea:
      "Ambil balik dengan pion c6 supaya lajur c terbuka untuk Benteng. Kembangkan Kuda ke f6/c6 dan Gajah ke g4/f5 dengan mudah.",
    steps: [
      { actor: "bot", san: "e4", note: "Putih buka e4." },
      { actor: "user", san: "c6", note: "Caro-Kann." },
      { actor: "bot", san: "d4", note: "Putih d4." },
      { actor: "user", san: "d5", note: "Tantang pusat d5." },
      { actor: "bot", san: "exd5", note: "Exchange Variation! Putih membuka pusat." },
      { actor: "user", san: "cxd5", note: "Ambil balik dengan pion c untuk membuka lajur c milik Hitam." },
      { actor: "bot", san: "c4", note: "Panov Attack: Putih langsung menekan d5." },
      { actor: "user", san: "Nf6", note: "Perkuat d5 dengan Kuda dan cegah Putih menguasai pusat bebas." },
      { actor: "bot", san: "Nc3", note: "Putih menambah tekanan ke d5." },
      { actor: "user", san: "Nc6", altSan: ["e6"], note: "Kembangkan Kuda ke c6 menekan balik d4 Putih." },
    ],
  },
  {
    id: "caro-sidelines",
    side: "black",
    repertoire: "caro-kann",
    title: "Caro-Kann Sideline <1200 (Hillbilly 2. Bc4)",
    triggerLabel: "Jika lawan main liar 2. Bc4 (Hillbilly) atau 3. f3 (Fantasy)",
    coreIdea:
      "Banyak pemain <1200 main 2. Bc4 seperti Scholar Mate. Jangan takut: langsung hantam d5 menyerang Gajah Putih dengan tempo!",
    steps: [
      { actor: "bot", san: "e4", note: "Putih buka e4." },
      { actor: "user", san: "c6", note: "Caro-Kann." },
      { actor: "bot", san: "Bc4", note: "Hillbilly Attack! Putih ingin menyerang cepat atau lupa d4." },
      { actor: "user", san: "d5", note: "Langsung dorong d5 menyerang Gajah c4 dan merebut pusat sekaligus!" },
      { actor: "bot", san: "exd5", note: "Putih terpaksa tukar." },
      { actor: "user", san: "cxd5", note: "Ambil balik dengan tempo menyerang Gajah c4 lagi." },
      { actor: "bot", san: "Bb3", note: "Gajah Putih mundur." },
      { actor: "user", san: "Nc6", altSan: ["Nf6"], note: "Hitam sudah unggul penuh di pusat dan bebas kembangkan buah!" },
    ],
  },
  {
    id: "slav-vs-d4",
    side: "black",
    repertoire: "slav-d4",
    title: "Bonus vs 1. d4 (Jembatan Slav Defense)",
    triggerLabel: "Jika Putih tidak buka 1. e4 melainkan 1. d4",
    coreIdea:
      "Pakai mental model yang sama persis dengan Caro-Kann: tahan pusat lewat d5 + c6 agar Gajah terang c8 tidak terkunci di belakang pion e6.",
    steps: [
      { actor: "bot", san: "d4", note: "Putih buka Queen's Pawn 1. d4." },
      { actor: "user", san: "d5", note: "Ambil ruang pusat d5 langsung." },
      { actor: "bot", san: "c4", note: "Queen's Gambit: Putih menantang pion d5." },
      { actor: "user", san: "c6", note: "Slav Defense! Mirip Caro-Kann, dukung d5 tanpa menutup Gajah terang c8." },
      { actor: "bot", san: "Nc3", note: "Putih kembangkan Kuda menekan d5." },
      { actor: "user", san: "Nf6", note: "Tambah pertahanan d5 dan kontrol petak e4." },
    ],
  },
];

interface RawBookEntry {
  moves: string[];
  replies: BookReplyOption[];
}

/**
 * Curated road-to-1200 opening tree compiled to FEN lookup keys at module load.
 * Keeps every move sequence verified via chess.js.
 */
const RAW_BOOK_LINES: RawBookEntry[] = [
  // Start position
  {
    moves: [],
    replies: [
      {
        san: "e4",
        quality: "best",
        weight: 85,
        note: "Langkah pembuka paling tajam untuk kontrol pusat dan menuju Danish / Scotch.",
      },
      {
        san: "d4",
        quality: "playable",
        weight: 15,
        styles: ["varied"],
        note: "Pembukaan Queen's Pawn untuk menguji cadangan Slav-Caro.",
      },
    ],
  },
  // After 1. e4
  {
    moves: ["e4"],
    replies: [
      {
        san: "e5",
        quality: "best",
        weight: 55,
        styles: ["greedy", "disciplined"],
        note: "Balasan simetris standar, membuka jalur Danish atau Scotch Gambit.",
      },
      {
        san: "c6",
        quality: "best",
        weight: 45,
        note: "Caro-Kann Defense: siapkan d5 tanpa mengurung Gajah c8.",
      },
    ],
  },
  // === WHITE: DANISH & SCOTCH ===
  {
    moves: ["e4", "e5"],
    replies: [
      {
        san: "d4",
        quality: "best",
        weight: 60,
        note: "Mulai Danish Gambit: langsung serang pusat e5 di langkah ke-2.",
      },
      {
        san: "Nf3",
        quality: "best",
        weight: 40,
        note: "Jalur aman menuju Scotch Gambit atau Italian Game sambil serang e5.",
      },
    ],
  },
  {
    moves: ["e4", "e5", "d4"],
    replies: [
      {
        san: "exd4",
        quality: "best",
        weight: 85,
        styles: ["greedy", "disciplined"],
        note: "Hitam mengambil pion d4 (utama).",
      },
      {
        san: "Nc6",
        quality: "playable",
        weight: 10,
        styles: ["varied"],
        note: "Hitam menolak makan d4 dan memilih melindungi e5.",
      },
      {
        san: "d6",
        quality: "playable",
        weight: 5,
        styles: ["varied"],
        note: "Hitam bertahan pasif dengan d6 (Philidor).",
      },
    ],
  },
  {
    moves: ["e4", "e5", "d4", "exd4"],
    replies: [
      {
        san: "c3",
        quality: "best",
        weight: 80,
        note: "Inti Danish Gambit! Pancing dxc3 agar diagonal Gajah b2 dan c4 terbuka.",
      },
      {
        san: "Qxd4",
        quality: "playable",
        weight: 15,
        note: "Center Game: aman tapi Menteri mudah dikejar Nc6.",
      },
      {
        san: "Nf3",
        quality: "good",
        weight: 5,
        note: "Transposisi ke Scotch Game / Scotch Gambit.",
      },
    ],
  },
  {
    moves: ["e4", "e5", "d4", "exd4", "c3"],
    replies: [
      {
        san: "dxc3",
        quality: "best",
        weight: 65,
        styles: ["greedy"],
        note: "Hitam menerima umpan pion Danish.",
      },
      {
        san: "d5",
        quality: "best",
        weight: 20,
        styles: ["disciplined"],
        note: "Sorensen / Capablanca Counter: menolak gambit dengan melawan balik pusat.",
      },
      {
        san: "Nf6",
        quality: "good",
        weight: 10,
        styles: ["varied"],
        note: "Hitam menyerang e4 daripada makan c3.",
      },
      {
        san: "Qe7",
        quality: "playable",
        weight: 5,
        styles: ["varied"],
        note: "Hitam mengikat e4, Putih tinggal ambil cxd4 gratis.",
      },
    ],
  },
  {
    moves: ["e4", "e5", "d4", "exd4", "c3", "dxc3"],
    replies: [
      {
        san: "Bc4",
        quality: "best",
        weight: 65,
        note: "Full Danish Gambit: incar f7 dan tawarkan pion b2 demi dua Gajah monster.",
      },
      {
        san: "Nxc3",
        quality: "good",
        weight: 35,
        note: "Half-Danish (Alekhine): opsi lebih aman, hanya berkorban 1 pion.",
      },
    ],
  },
  {
    moves: ["e4", "e5", "d4", "exd4", "c3", "dxc3", "Bc4"],
    replies: [
      {
        san: "cxb2",
        quality: "playable",
        weight: 65,
        styles: ["greedy"],
        note: "Hitam makan pion kedua menuju posisi klasik 5. Bxb2.",
      },
      {
        san: "Nf6",
        quality: "best",
        weight: 20,
        styles: ["disciplined"],
        note: "Hitam berhenti serakah dan mulai develop.",
      },
      {
        san: "d6",
        quality: "playable",
        weight: 15,
        styles: ["varied"],
        note: "Hitam bertahan hati-hati dengan d6.",
      },
    ],
  },
  {
    moves: ["e4", "e5", "d4", "exd4", "c3", "dxc3", "Bc4", "cxb2"],
    replies: [
      {
        san: "Bxb2",
        quality: "best",
        weight: 100,
        note: "Dua Gajah aktif membelah papan! Target berikutnya: Qb3/Nc3/Nf3 dan f7.",
      },
    ],
  },
  {
    moves: ["e4", "e5", "d4", "exd4", "c3", "dxc3", "Bc4", "cxb2", "Bxb2"],
    replies: [
      {
        san: "d5",
        quality: "best",
        weight: 40,
        styles: ["disciplined"],
        note: "Schlechter Defense! Mengembalikan 1 pion untuk meredam Gajah c4.",
      },
      {
        san: "d6",
        quality: "playable",
        weight: 30,
        styles: ["greedy", "varied"],
        note: "Hitam bermain pasif menjaga e5.",
      },
      {
        san: "Bb4+",
        quality: "playable",
        weight: 15,
        styles: ["varied"],
        note: "Skak mengganggu sebelum develop.",
      },
      {
        san: "Nf6",
        quality: "good",
        weight: 15,
        styles: ["disciplined"],
        note: "Hitam develop Kuda ke petak alami.",
      },
    ],
  },
  {
    moves: ["e4", "e5", "d4", "exd4", "c3", "dxc3", "Bc4", "cxb2", "Bxb2", "d5"],
    replies: [
      {
        san: "Bxd5",
        quality: "best",
        weight: 70,
        note: "Ambil dengan Gajah agar diagonal ke f7 tetap hidup!",
      },
      {
        san: "exd5",
        quality: "good",
        weight: 30,
        note: "Menjaga diagonal Gajah c4 tetapi membuka lajur e.",
      },
    ],
  },
  {
    moves: ["e4", "e5", "d4", "exd4", "c3", "d5"],
    replies: [
      {
        san: "exd5",
        quality: "best",
        weight: 100,
        note: "Pukul d5 dulu agar Menteri Hitam terekspos saat mengambil balik.",
      },
    ],
  },
  {
    moves: ["e4", "e5", "d4", "exd4", "c3", "d5", "exd5", "Qxd5"],
    replies: [
      {
        san: "cxd4",
        quality: "best",
        weight: 100,
        note: "Rebut pion d4 secara gratis dan langsung unggul pusat + Nc3!",
      },
    ],
  },
  {
    moves: ["e4", "e5", "d4", "exd4", "c3", "Nf6"],
    replies: [
      {
        san: "e5",
        quality: "best",
        weight: 85,
        note: "Tendang Kuda Hitam ke belakang dengan tempo!",
      },
      {
        san: "cxd4",
        quality: "good",
        weight: 15,
        note: "Atau ambil pion d4 jika Kuda mengancam e4.",
      },
    ],
  },
  // Scotch Gambit branch
  {
    moves: ["e4", "e5", "Nf3"],
    replies: [
      {
        san: "Nc6",
        quality: "best",
        weight: 85,
        note: "Hitam bertahan dengan Nc6.",
      },
      {
        san: "Nf6",
        quality: "good",
        weight: 15,
        styles: ["disciplined"],
        note: "Petrov Defense.",
      },
    ],
  },
  {
    moves: ["e4", "e5", "Nf3", "Nc6"],
    replies: [
      {
        san: "d4",
        quality: "best",
        weight: 60,
        note: "Scotch Opening: tantang pusat segera.",
      },
      {
        san: "Bc4",
        quality: "best",
        weight: 40,
        note: "Italian Game: jalur klasik solid ke f7.",
      },
    ],
  },
  {
    moves: ["e4", "e5", "Nf3", "Nc6", "d4", "exd4"],
    replies: [
      {
        san: "Bc4",
        quality: "best",
        weight: 80,
        note: "Scotch Gambit! Agresif dan lebih aman daripada Full Danish.",
      },
      {
        san: "Nxd4",
        quality: "good",
        weight: 20,
        note: "Scotch Mainline: langsung ambil balik pion pusat.",
      },
    ],
  },

  // === BLACK: CARO-KANN DEFENSE ===
  {
    moves: ["e4", "c6"],
    replies: [
      {
        san: "d4",
        quality: "best",
        weight: 70,
        styles: ["disciplined", "varied"],
        note: "Langkah utama Putih merebut ruang pusat.",
      },
      {
        san: "Nc3",
        quality: "good",
        weight: 15,
        styles: ["varied"],
        note: "Two Knights Attack.",
      },
      {
        san: "Bc4",
        quality: "playable",
        weight: 15,
        styles: ["greedy"],
        note: "Hillbilly Attack: sering muncul di bawah 1200 Elo.",
      },
    ],
  },
  {
    moves: ["e4", "c6", "Bc4"],
    replies: [
      {
        san: "d5",
        quality: "best",
        weight: 100,
        note: "Hantam Gajah c4 dan rebut pusat dengan tempo!",
      },
    ],
  },
  {
    moves: ["e4", "c6", "d4"],
    replies: [
      {
        san: "d5",
        quality: "best",
        weight: 100,
        note: "Langkah wajib Caro-Kann: tantang e4 sekarang juga.",
      },
    ],
  },
  {
    moves: ["e4", "c6", "d4", "d5"],
    replies: [
      {
        san: "e5",
        quality: "best",
        weight: 45,
        styles: ["disciplined", "varied"],
        note: "Advance Variation: Putih menutup pusat.",
      },
      {
        san: "exd5",
        quality: "good",
        weight: 25,
        styles: ["varied"],
        note: "Exchange Variation: struktur simetris atau menuju Panov.",
      },
      {
        san: "Nc3",
        quality: "best",
        weight: 20,
        styles: ["disciplined"],
        note: "Classical Variation: jaga e4 dengan Kuda.",
      },
      {
        san: "f3",
        quality: "playable",
        weight: 10,
        styles: ["greedy"],
        note: "Fantasy Variation: sangat tajam di <1200.",
      },
    ],
  },
  {
    moves: ["e4", "c6", "d4", "d5", "e5"],
    replies: [
      {
        san: "Bf5",
        quality: "best",
        weight: 70,
        note: "Keluarkan Gajah terang SEBELUM pion e6 menutup jalannya!",
      },
      {
        san: "c5",
        quality: "best",
        weight: 30,
        note: "Botvinnik-Carls: langsung hantam pangkal rantai pion d4.",
      },
    ],
  },
  {
    moves: ["e4", "c6", "d4", "d5", "e5", "Bf5"],
    replies: [
      {
        san: "Nf3",
        quality: "best",
        weight: 50,
        note: "Putih develop Kuda.",
      },
      {
        san: "h4",
        quality: "good",
        weight: 25,
        styles: ["greedy"],
        note: "Tal Variation: Putih mengancam menjebak Gajah dengan h5!",
      },
      {
        san: "Nc3",
        quality: "good",
        weight: 25,
        note: "Putih menambah kontrol d5.",
      },
    ],
  },
  {
    moves: ["e4", "c6", "d4", "d5", "e5", "Bf5", "h4"],
    replies: [
      {
        san: "h5",
        quality: "best",
        weight: 55,
        note: "Hentikan h5 Putih langsung atau main h6 untuk buat petak kabur h7!",
      },
      {
        san: "h6",
        quality: "best",
        weight: 45,
        note: "Buat ruang kabur h7 jika Putih main g4 atau h5.",
      },
    ],
  },
  {
    moves: ["e4", "c6", "d4", "d5", "e5", "Bf5", "Nf3"],
    replies: [
      {
        san: "e6",
        quality: "best",
        weight: 90,
        note: "Sekarang aman menutup rantai pion karena Gajah f5 sudah keluar! Lanjut c5 nanti.",
      },
      {
        san: "c5",
        quality: "good",
        weight: 10,
        note: "Segera serang d4 sebelum Putih nyaman.",
      },
    ],
  },
  {
    moves: ["e4", "c6", "d4", "d5", "exd5"],
    replies: [
      {
        san: "cxd5",
        quality: "best",
        weight: 100,
        note: "Ambil balik dengan pion c6 agar lajur c terbuka untuk Benteng Hitam.",
      },
    ],
  },
  {
    moves: ["e4", "c6", "d4", "d5", "exd5", "cxd5"],
    replies: [
      {
        san: "c4",
        quality: "best",
        weight: 45,
        styles: ["disciplined"],
        note: "Panov Attack: menekan d5 segera.",
      },
      {
        san: "Bd3",
        quality: "good",
        weight: 35,
        styles: ["varied"],
        note: "Exchange tenang dengan Bd3.",
      },
      {
        san: "Nf3",
        quality: "good",
        weight: 20,
        styles: ["varied"],
        note: "Exchange klasik.",
      },
    ],
  },
  {
    moves: ["e4", "c6", "d4", "d5", "Nc3"],
    replies: [
      {
        san: "dxe4",
        quality: "best",
        weight: 100,
        note: "Tukar di e4 untuk memancing Kuda Putih ke tengah sebelum diserang Bf5/Nd7.",
      },
    ],
  },
  {
    moves: ["e4", "c6", "d4", "d5", "Nc3", "dxe4", "Nxe4"],
    replies: [
      {
        san: "Bf5",
        quality: "best",
        weight: 65,
        note: "Classical Caro-Kann: rebut diagonal dengan tempo menyerang Kuda e4.",
      },
      {
        san: "Nd7",
        quality: "good",
        weight: 20,
        note: "Karpov/Smyslov: siapkan Ngf6 tanpa pion ganda.",
      },
      {
        san: "Nf6",
        quality: "good",
        weight: 15,
        note: "Tartakower: menantang langsung Kuda Putih.",
      },
    ],
  },
  {
    moves: ["e4", "c6", "d4", "d5", "Nc3", "dxe4", "Nxe4", "Bf5", "Ng3", "Bg6", "h4"],
    replies: [
      {
        san: "h6",
        quality: "best",
        weight: 100,
        note: "Wajib h6 untuk buka jalur kabur h7 dari serangan h5!",
      },
    ],
  },
  {
    moves: ["e4", "c6", "d4", "d5", "f3"],
    replies: [
      {
        san: "dxe4",
        quality: "best",
        weight: 80,
        note: "Hadapi Fantasy Variation dengan tukar e4 lalu segera pecah pusat pakai e5!",
      },
      {
        san: "e6",
        quality: "good",
        weight: 20,
        note: "Tetap solid menjaga d5.",
      },
    ],
  },
  {
    moves: ["e4", "c6", "d4", "d5", "f3", "dxe4", "fxe4"],
    replies: [
      {
        san: "e5",
        quality: "best",
        weight: 100,
        note: "Hukum kelemahan diagonal e1-h4 setelah f3 dengan menghantam pusat e5!",
      },
    ],
  },

  // === BONUS BLACK VS 1. d4 (SLAV-CARO BRIDGE) ===
  {
    moves: ["d4"],
    replies: [
      {
        san: "d5",
        quality: "best",
        weight: 100,
        note: "Jaga keseimbangan pusat langsung terhadap 1. d4.",
      },
    ],
  },
  {
    moves: ["d4", "d5"],
    replies: [
      {
        san: "c4",
        quality: "best",
        weight: 70,
        note: "Queen's Gambit.",
      },
      {
        san: "Bf4",
        quality: "good",
        weight: 30,
        note: "London System: sering dijumpai di <1200.",
      },
    ],
  },
  {
    moves: ["d4", "d5", "c4"],
    replies: [
      {
        san: "c6",
        quality: "best",
        weight: 100,
        note: "Slav Defense! Struktur kembar Caro-Kann: tahan d5 dengan c6 tanpa mengurung Gajah c8.",
      },
    ],
  },
];

function buildBookIndex(): Map<string, BookReplyOption[]> {
  const index = new Map<string, BookReplyOption[]>();
  for (const entry of RAW_BOOK_LINES) {
    const chess = new Chess();
    for (const san of entry.moves) {
      chess.move(san);
    }
    const key = normalizeFenKey(chess.fen());
    const existing = index.get(key) || [];
    index.set(key, [...existing, ...entry.replies]);
  }
  return index;
}

const BOOK_INDEX = buildBookIndex();

export function lookupBookReplies(fen: string): BookReplyOption[] {
  return BOOK_INDEX.get(normalizeFenKey(fen)) || [];
}

/** Pick a scripted/weighted bot opening reply tailored to repertoire & bot style. */
export function pickBookBotReply(params: {
  fen: string;
  repertoire?: ChessRepertoire;
  style?: BotOpeningStyle;
  moveNumber: number;
}): BookReplyOption | null {
  const options = lookupBookReplies(params.fen);
  if (options.length === 0) return null;

  // At move 1 when user plays Black Caro-Kann, force 1. e4 unless repertoire is slav-d4
  if (params.moveNumber === 1 && params.repertoire === "caro-kann") {
    const e4 = options.find((o) => o.san === "e4");
    if (e4) return e4;
  }
  if (params.moveNumber === 1 && params.repertoire === "slav-d4") {
    const d4 = options.find((o) => o.san === "d4");
    if (d4) return d4;
  }
  if (params.moveNumber === 1 && (params.repertoire === "danish" || params.repertoire === "scotch")) {
    const e5 = options.find((o) => o.san === "e5");
    if (e5) return e5;
  }

  const style = params.style || "varied";
  const styled = options.filter((o) => !o.styles || o.styles.includes(style));
  const pool = styled.length > 0 ? styled : options;

  const totalWeight = pool.reduce((sum, opt) => sum + (opt.weight || 10), 0);
  let r = Math.random() * totalWeight;
  for (const opt of pool) {
    r -= opt.weight || 10;
    if (r <= 0) return opt;
  }
  return pool[0];
}

/**
 * Evaluate a user's move against our curated opening tree and Road-to-1200 principles.
 */
export function evaluateUserMoveOpening(params: {
  fenBefore: string;
  sanPlayed: string;
  userSide: ChessSide;
  repertoire: ChessRepertoire;
  plyCountBefore: number;
}): OpeningMoveFeedback {
  const replies = lookupBookReplies(params.fenBefore);
  const matched = replies.find((r) => r.san === params.sanPlayed);

  if (matched) {
    return {
      inBook: true,
      quality: matched.quality === "trap-warning" ? "principle-warning" : "theory",
      headline:
        matched.quality === "best"
          ? `Teori Utama (${params.sanPlayed})`
          : `Opsi Valid (${params.sanPlayed})`,
      detail: matched.note,
      recommendedSan: replies[0]?.san,
    };
  }

  // Principle checks when user deviates from book in opening phase (first 12 plies)
  const gameAfter = new Chess(params.fenBefore);
  const moveObj = gameAfter.move(params.sanPlayed);

  // Common Caro-Kann mistake: blocking c8 bishop with e6 before playing Bf5 in Advance
  if (
    params.userSide === "black" &&
    params.repertoire === "caro-kann" &&
    params.sanPlayed === "e6" &&
    params.plyCountBefore <= 7
  ) {
    const c8Piece = new Chess(params.fenBefore).get("c8");
    if (c8Piece && c8Piece.type === "b" && c8Piece.color === "b") {
      return {
        inBook: false,
        quality: "principle-warning",
        headline: "Gajah c8 Masih Terkunci!",
        detail:
          "Sebaiknya keluarkan Gajah terang (Bf5) atau serang pusat (c5) dulu sebelum e6 agar tidak terjebak pasif seperti French Defense.",
        recommendedSan: replies[0]?.san,
      };
    }
  }

  // Common Danish mistake: trading Queens early or playing passive moves
  if (
    params.userSide === "white" &&
    params.repertoire === "danish" &&
    moveObj?.piece === "q" &&
    moveObj.captured === "q" &&
    params.plyCountBefore <= 14
  ) {
    return {
      inBook: false,
      quality: "principle-warning",
      headline: "Hati-hati Tukar Menteri di Gambit",
      detail:
        "Di Danish Gambit kamu sedang mengorbankan pion demi serangan raja. Menukar Menteri terlalu cepat justru membantu Hitam masuk endgame dengan pion lebih banyak.",
      recommendedSan: replies[0]?.san,
    };
  }

  if (replies.length > 0) {
    return {
      inBook: false,
      quality: "principle-warning",
      headline: `Keluar Garis Teori (${params.sanPlayed})`,
      detail: `Untuk pola ini, langkah teori utamanya adalah ${replies[0].san} (${replies[0].note})`,
      recommendedSan: replies[0].san,
    };
  }

  // General opening principles out-of-book
  if (moveObj?.san === "O-O" || moveObj?.san === "O-O-O") {
    return {
      inBook: false,
      quality: "good",
      headline: "Prinsip Bagus: Raja Aman",
      detail: "Rokade mengamankan Raja dan mengaktifkan Benteng ke permainan tengah.",
    };
  }

  return {
    inBook: false,
    quality: "good",
    headline: `Langkah Tengah (${params.sanPlayed})`,
    detail: "Sudah masuk permainan bebas di luar buku opening. Nilai akurasi dihitung oleh Stockfish lokal.",
  };
}
