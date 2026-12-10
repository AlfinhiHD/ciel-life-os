import path from "node:path";

export const ASSETS_DIR = "D:\\PERSONAL PROJECT\\ciel\\design\\assets";
export const ASSETS = {
  avatar: path.join(ASSETS_DIR, "ciel-avatar.png"),
  companion: path.join(ASSETS_DIR, "ciel-companion.png"),
  stageTwilight: path.join(ASSETS_DIR, "ciel-stage-twilight.png"),
  stageMorning: path.join(ASSETS_DIR, "ciel-stage-morning.png"),
  stageSunset: path.join(ASSETS_DIR, "ciel-stage-sunset.png"),
  stageDaylight: path.join(ASSETS_DIR, "ciel-stage-daylight.png"),
  mealBreakfast: path.join(ASSETS_DIR, "meal-breakfast.png"),
  mealLunch: path.join(ASSETS_DIR, "meal-indo-plate.png"),
  mealDinner: path.join(ASSETS_DIR, "meal-dinner.png"),
  learnSql: path.join(ASSETS_DIR, "learn-sql-cover.png"),
  coverAnime: path.join(ASSETS_DIR, "cover-anime.png"),
  coverGame: path.join(ASSETS_DIR, "cover-game.png"),
  coverFisch: path.join(ASSETS_DIR, "cover-fisch.png"),
};

export const FONT_UI = "Inter";
export const FONT_MONO = "Liberation Mono";

/**
 * Pokemon Mimikyu 4-Time Smooth Minimalist Design Tokens (V7 - Smooth Minimalist Mimikyu):
 * - 92% calm neutral surfaces, pure textPrimary KPIs, 1 Mimikyu butter-gold accent + 4-step tonal ramp (tone1..tone4)
 * - No neon rainbows, no colored card strokes; whisper-quiet sage/coral semantics for +/- cash & craving alerts only
 */
export const TOKENS = {
  night: {
    key: "night",
    mode: "dark",
    modeName: "Night",
    label: "Mimikyu · Malam 19:20",
    greeting: "Selamat Malam, Alfin",
    stageImg: ASSETS.stageTwilight,
    stageBg: "#111015",
    stageQuote: "\"Protein baru 108g nih. Beresin tugas kantor di Kanban dulu, lalu lanjut React 2.4 sebelum due besok!\"",
    pageBg: "#0D0C10",
    canvas: "#111015",
    surface: "#19171E",
    elevated: "#221F2A",
    inset: "#15131A",
    active: "#2B2735",
    railBg: "#0D0C10",
    dockBg: "#19171E",
    codeBg: "#131118",
    borderSubtle: "#25222E",
    borderDefault: "#332E3F",
    trackBg: "#272330",
    amber: "#EBD282",
    amberInk: "#17141C",
    amberTint: "#272219",
    amberBorder: "#443A26",
    tone1: "#EBD282",
    tone2: "#B8A46F",
    tone3: "#6E656E",
    tone4: "#3B3645",
    coral: "#D4756A",
    coralTint: "#271B1D",
    coralBorder: "#3D292C",
    cyan: "#B8A46F",
    cyanTint: "#221F28",
    cyanBorder: "#353040",
    sage: "#84BA96",
    sageTint: "#1B241F",
    sageBorder: "#2A3830",
    lavender: "#9C92A8",
    lavenderTint: "#201D28",
    lavenderBorder: "#342F42",
    wood: "#B08E62",
    textPrimary: "#F5F1E8",
    textSecondary: "#C5BEB8",
    textMuted: "#878191",
    overlayBg: "#111015",
    shadow: { type: "dropShadow", color: "#00000030", offset: [0, 8], radius: 24, spread: 0 },
  },
  morning: {
    key: "morning",
    mode: "light",
    modeName: "Morning",
    label: "Mimikyu · Pagi 07:30",
    greeting: "Selamat Pagi, Alfin",
    stageImg: ASSETS.stageMorning,
    stageBg: "#F6F3EC",
    stageQuote: "\"Pagi Alfin! Udah minum air 500ml belum? Habis sarapan langsung foto makanan ke #health ya.\"",
    pageBg: "#EAE4D7",
    canvas: "#F6F3EC",
    surface: "#FFFFFF",
    elevated: "#EFEAE0",
    inset: "#F8F6F1",
    active: "#E8E1D3",
    railBg: "#19171F",
    dockBg: "#FFFFFF",
    codeBg: "#17151E",
    borderSubtle: "#EAE5DA",
    borderDefault: "#DBD4C6",
    trackBg: "#EAE4D8",
    amber: "#B88424",
    amberInk: "#FFFFFF",
    amberTint: "#FBF4E4",
    amberBorder: "#E6D2A6",
    tone1: "#C48E28",
    tone2: "#D9B878",
    tone3: "#C7BFB2",
    tone4: "#E5DFD3",
    coral: "#C2594E",
    coralTint: "#F9EEEC",
    coralBorder: "#ECCFC9",
    cyan: "#7C7469",
    cyanTint: "#F1EEE8",
    cyanBorder: "#DED8CC",
    sage: "#3A7D56",
    sageTint: "#EEF5F0",
    sageBorder: "#D4E6D9",
    lavender: "#8C847B",
    lavenderTint: "#F2EFEA",
    lavenderBorder: "#DFD9CE",
    wood: "#8A6844",
    textPrimary: "#19171C",
    textSecondary: "#524C46",
    textMuted: "#857D74",
    overlayBg: "#19171F",
    shadow: { type: "dropShadow", color: "#19171C0A", offset: [0, 6], radius: 20, spread: 0 },
  },
  daylight: {
    key: "daylight",
    mode: "light",
    modeName: "Daylight",
    label: "Mimikyu · Siang 13:10",
    greeting: "Selamat Siang, Alfin",
    stageImg: ASSETS.stageDaylight,
    stageBg: "#DDE7F0",
    stageQuote: "\"Fokus jam produktif siang ini! Pastikan makan siang ayam bakar dicatat TKPI & kas Diablo.\"",
    pageBg: "#E3E5EC",
    canvas: "#F3F4F6",
    surface: "#FFFFFF",
    elevated: "#ECEDF1",
    inset: "#F7F8FA",
    active: "#E4E6ED",
    railBg: "#191A22",
    dockBg: "#FFFFFF",
    codeBg: "#171822",
    borderSubtle: "#E7E9EF",
    borderDefault: "#D6D9E2",
    trackBg: "#E5E7EE",
    amber: "#B38222",
    amberInk: "#FFFFFF",
    amberTint: "#FAF3E2",
    amberBorder: "#E5D0A1",
    tone1: "#B88624",
    tone2: "#D4B475",
    tone3: "#B8BCC8",
    tone4: "#DFE2EA",
    coral: "#BF554B",
    coralTint: "#FAEEED",
    coralBorder: "#EDCECB",
    cyan: "#6A6F80",
    cyanTint: "#EFF0F5",
    cyanBorder: "#D9DCE6",
    sage: "#2F7A52",
    sageTint: "#EDF6F1",
    sageBorder: "#D1E8DC",
    lavender: "#7D8294",
    lavenderTint: "#F0F1F6",
    lavenderBorder: "#DCDFE8",
    wood: "#8A6844",
    textPrimary: "#17181E",
    textSecondary: "#4E5262",
    textMuted: "#7D8294",
    overlayBg: "#191A22",
    shadow: { type: "dropShadow", color: "#17181E0A", offset: [0, 6], radius: 20, spread: 0 },
  },
  sunset: {
    key: "sunset",
    mode: "dark",
    modeName: "Sunset",
    label: "Mimikyu · Sore 17:15",
    greeting: "Selamat Sore, Alfin",
    stageImg: ASSETS.stageSunset,
    stageBg: "#17141B",
    stageQuote: "\"Sebentar lagi Maghrib. Selesaikan 2 kartu Kanban dulu, baru nanti malam santai FC25.\"",
    pageBg: "#120F16",
    canvas: "#17141B",
    surface: "#201B26",
    elevated: "#2A2332",
    inset: "#1B1720",
    active: "#352C3F",
    railBg: "#120F16",
    dockBg: "#201B26",
    codeBg: "#15121B",
    borderSubtle: "#2D2636",
    borderDefault: "#3C3348",
    trackBg: "#30283A",
    amber: "#E8BA5D",
    amberInk: "#1A140B",
    amberTint: "#2D2519",
    amberBorder: "#4F3F25",
    tone1: "#E8BA5D",
    tone2: "#B9955A",
    tone3: "#74687D",
    tone4: "#3D3447",
    coral: "#D97568",
    coralTint: "#2D1E20",
    coralBorder: "#4A2E31",
    cyan: "#B9955A",
    cyanTint: "#26202C",
    cyanBorder: "#3B3245",
    sage: "#84BA96",
    sageTint: "#1D2621",
    sageBorder: "#2E3D34",
    lavender: "#9C90A8",
    lavenderTint: "#241E2B",
    lavenderBorder: "#3A3045",
    wood: "#BA9366",
    textPrimary: "#F6F0E4",
    textSecondary: "#C8BFB8",
    textMuted: "#908696",
    overlayBg: "#17141B",
    shadow: { type: "dropShadow", color: "#00000030", offset: [0, 8], radius: 24, spread: 0 },
  },
};

export class FigBuilder {
  constructor() {
    this.commands = [];
    this.nextId = 2;
  }

  initThemeVariables() {
    const M = TOKENS.morning;
    const D = TOKENS.daylight;
    const S = TOKENS.sunset;
    const N = TOKENS.night;
    this.commands.push({
      command: "variable.createCollection",
      params: { name: "Ciel Mimikyu Theme", modes: ["Morning", "Daylight", "Sunset", "Night"] },
    });
    const vars = [
      ["bg/canvas", M.canvas, D.canvas, S.canvas, N.canvas],
      ["bg/surface", M.surface, D.surface, S.surface, N.surface],
      ["bg/elevated", M.elevated, D.elevated, S.elevated, N.elevated],
      ["bg/rail", M.railBg, D.railBg, S.railBg, N.railBg],
      ["accent/butter-gold", M.amber, D.amber, S.amber, N.amber],
      ["accent/tone-2-wheat", M.tone2, D.tone2, S.tone2, N.tone2],
      ["accent/tone-3-stone", M.tone3, D.tone3, S.tone3, N.tone3],
      ["accent/cheek-coral", M.coral, D.coral, S.coral, N.coral],
      ["accent/quiet-sage", M.sage, D.sage, S.sage, N.sage],
      ["text/primary", M.textPrimary, D.textPrimary, S.textPrimary, N.textPrimary],
    ];
    for (const [name, mv, dv, sv, nv] of vars) {
      this.commands.push({
        command: "variable.create",
        params: {
          collection: "Ciel Mimikyu Theme",
          name,
          type: "color",
          values: { Morning: mv, Daylight: dv, Sunset: sv, Night: nv },
        },
      });
    }
  }

  renameCurrentPage(name) {
    this.commands.push({ command: "page.rename", params: { name } });
  }

  setPageBackground(color) {
    this.commands.push({ command: "page.setBackground", params: { color } });
  }

  addPage(name, bgColor = "#0D0B11") {
    const id = this.nextId++;
    this.commands.push({ command: "page.add", params: { name } });
    if (bgColor) this.setPageBackground(bgColor);
    return id;
  }

  createRootFrame({ name, x = 0, y = 0, width, height, fill, clip = true }) {
    const id = this.nextId++;
    this.commands.push({
      command: "frame.create",
      params: { name, x, y, width, height, props: { fill, clip }, select: false },
    });
    return id;
  }

  frame(parent, { name = "Frame", x, y, width, height, fill = "none", stroke, strokeWeight = 1, radius = 0, clip = false, shadow, opacity }) {
    const id = this.nextId++;
    const props = { fill, clip };
    if (stroke) {
      props.stroke = stroke;
      props.strokeWeight = strokeWeight;
      props.strokeAlign = "inside";
    }
    if (radius > 0) props.cornerRadius = radius;
    if (shadow) props.effects = [shadow];
    if (opacity !== undefined) props.opacity = opacity;
    this.commands.push({
      command: "node.create",
      params: { type: "frame", parent, name, x, y, width, height, props, select: false },
    });
    return id;
  }

  rect(parent, { name = "Rect", x, y, width, height, fill, stroke, strokeWeight = 1, radius = 0, opacity, rotation }) {
    const id = this.nextId++;
    const props = { fill };
    if (stroke) {
      props.stroke = stroke;
      props.strokeWeight = strokeWeight;
      props.strokeAlign = "inside";
    }
    if (radius > 0) props.cornerRadius = radius;
    if (opacity !== undefined) props.opacity = opacity;
    if (rotation !== undefined) props.rotation = rotation;
    this.commands.push({
      command: "node.create",
      params: { type: "rectangle", parent, name, x, y, width, height, props, select: false },
    });
    return id;
  }

  ellipse(parent, { name = "Ellipse", x, y, width, height, fill, stroke, strokeWeight = 1, opacity, arcStart, arcSweep, arcInner }) {
    const id = this.nextId++;
    const props = { fill };
    if (stroke) {
      props.stroke = stroke;
      props.strokeWeight = strokeWeight;
      props.strokeAlign = "inside";
    }
    if (opacity !== undefined) props.opacity = opacity;
    if (arcStart !== undefined) props.arcStart = arcStart;
    if (arcSweep !== undefined) props.arcSweep = arcSweep;
    if (arcInner !== undefined) props.arcInner = arcInner;
    this.commands.push({
      command: "node.create",
      params: { type: "ellipse", parent, name, x, y, width, height, props, select: false },
    });
    return id;
  }

  vector(parent, { name = "Vec", x, y, width, height, svgPath, closed = true, fill = "none", stroke, strokeWeight = 2 }) {
    const id = this.nextId++;
    const props = { fill };
    if (stroke) {
      props.stroke = stroke;
      props.strokeWeight = strokeWeight;
      props.strokeCap = "round";
      props.strokeJoin = "round";
    }
    this.commands.push({
      command: "node.create",
      params: { type: "vector", parent, name, x, y, width, height, path: svgPath, closed, props, select: false },
    });
    return id;
  }

  image(parent, { assetPath, name = "Image", x = 0, y = 0, width, height, mode = "fill" }) {
    const id = this.nextId++;
    this.commands.push({
      command: "image.place",
      params: { path: assetPath, parent, x, y, width, height, mode, name },
    });
    return id;
  }

  text(parent, {
    name,
    x,
    y,
    width,
    text,
    size = 13,
    weight = 400,
    color = "#F6EFE0",
    mono = false,
    align = "left",
    lineHeight = "135%",
    letterSpacing,
    tnum = true,
  }) {
    const id = this.nextId++;
    const props = {
      fontFamily: mono ? FONT_MONO : FONT_UI,
      fontWeight: weight,
      fontSize: size,
      fill: color,
      textAlign: align,
      lineHeight,
      textAutoResize: width ? "height" : "widthAndHeight",
    };
    if (letterSpacing) props.letterSpacing = letterSpacing;
    if (tnum && !mono) props.features = { tnum: true };
    const params = {
      type: "text",
      parent,
      name: name || String(text).slice(0, 28),
      x,
      y,
      text,
      props,
      select: false,
    };
    if (width) params.width = width;
    this.commands.push({ command: "node.create", params });
    return id;
  }

  softCard(parent, t, { name = "Card", x, y, width, height, fill = t.surface, stroke, radius = 24, clip = true }) {
    return this.frame(parent, {
      name,
      x,
      y,
      width,
      height,
      fill,
      stroke: stroke || t.borderSubtle,
      strokeWeight: 1,
      radius,
      clip,
      shadow: t.shadow,
    });
  }

  avatar(parent, t, x, y, size = 40, ringColor = t.amber) {
    const wrap = this.frame(parent, {
      name: "CielAvatar",
      x,
      y,
      width: size,
      height: size,
      fill: t.elevated,
      stroke: ringColor,
      strokeWeight: 2,
      radius: Math.round(size / 2),
      clip: true,
    });
    this.image(wrap, { assetPath: ASSETS.avatar, name: "AvatarImg", width: size, height: size });
    return wrap;
  }

  floatingMiniCiel(parent, t, { x, y, label = "Tanya Ciel" }) {
    this.pill(parent, {
      x: x - 9,
      y: y - 24,
      width: 78,
      height: 20,
      label,
      bg: t.surface,
      border: t.amberBorder,
      color: t.amber,
      size: 10,
    });
    const wrap = this.frame(parent, {
      name: "FloatingMiniCiel",
      x,
      y,
      width: 60,
      height: 60,
      fill: t.surface,
      stroke: t.amber,
      strokeWeight: 2.5,
      radius: 30,
      clip: true,
      shadow: t.shadow,
    });
    this.image(wrap, { assetPath: ASSETS.avatar, name: "MiniCielImg", width: 60, height: 60 });
    return wrap;
  }

  pill(parent, { x, y, width, height = 28, label, bg, border, color, size = 11, weight = 600, mono = false }) {
    const p = this.frame(parent, {
      name: `Pill_${String(label).slice(0, 14)}`,
      x,
      y,
      width,
      height,
      fill: bg,
      stroke: border,
      strokeWeight: 1,
      radius: Math.round(height / 2),
      clip: true,
    });
    const ty = Math.round((height - size * 1.25) / 2);
    this.text(p, { x: 4, y: ty, width: width - 8, text: label, size, weight, color, mono, align: "center", lineHeight: "120%" });
    return p;
  }

  statusPill(parent, t, { x, y, width, height = 24, label, dotColor, size = 10, mono = false }) {
    const p = this.frame(parent, {
      name: `Stat_${String(label).slice(0, 14)}`,
      x,
      y,
      width,
      height,
      fill: t.elevated,
      stroke: t.borderSubtle,
      strokeWeight: 1,
      radius: Math.round(height / 2),
      clip: true,
    });
    const ty = Math.round((height - size * 1.25) / 2);
    if (dotColor) {
      this.ellipse(p, { name: "Dot", x: 10, y: Math.round((height - 6) / 2), width: 6, height: 6, fill: dotColor });
      this.text(p, { x: 20, y: ty, width: width - 26, text: label, size, weight: 600, color: t.textSecondary, mono, align: "center", lineHeight: "120%" });
    } else {
      this.text(p, { x: 6, y: ty, width: width - 12, text: label, size, weight: 600, color: t.textSecondary, mono, align: "center", lineHeight: "120%" });
    }
    return p;
  }

  button(parent, { x, y, width, height = 38, label, bg, border, color, size = 12, weight = 600, radius = 19 }) {
    const btn = this.frame(parent, {
      name: `Btn_${String(label).slice(0, 14)}`,
      x,
      y,
      width,
      height,
      fill: bg,
      stroke: border,
      strokeWeight: 1,
      radius,
      clip: true,
    });
    const ty = Math.round((height - size * 1.25) / 2);
    this.text(btn, { x: 6, y: ty, width: width - 12, text: label, size, weight, color, align: "center", lineHeight: "120%" });
    return btn;
  }

  progressBar(parent, t, { x, y, width, height = 8, ratio, fillColor, trackColor = t.trackBg }) {
    const r = Math.max(0, Math.min(1, ratio));
    const rad = Math.round(height / 2);
    this.rect(parent, { name: "Track", x, y, width, height, fill: trackColor, radius: rad });
    const fw = Math.max(rad * 2, Math.round(width * r));
    if (r > 0) this.rect(parent, { name: "Fill", x, y, width: Math.min(width, fw), height, fill: fillColor, radius: rad });
  }

  paceRing(parent, t, { x, y, size = 84, ratio, color, valText, subText }) {
    this.ellipse(parent, { name: "PRTrack", x, y, width: size, height: size, fill: t.trackBg, arcStart: 0, arcSweep: 360, arcInner: 0.78 });
    this.ellipse(parent, {
      name: "PRFill",
      x,
      y,
      width: size,
      height: size,
      fill: color,
      arcStart: -90,
      arcSweep: Math.round(360 * ratio),
      arcInner: 0.78,
    });
    this.text(parent, { x, y: y + Math.round(size * 0.30), width: size, text: valText, size: Math.round(size * 0.21), weight: 700, color: t.textPrimary, align: "center", mono: true });
    if (subText) {
      this.text(parent, { x, y: y + Math.round(size * 0.56), width: size, text: subText, size: 9.5, weight: 500, color: t.textMuted, align: "center" });
    }
  }

  intentDonut(parent, t, { x, y, size = 152, segments, centerVal, centerSub }) {
    this.ellipse(parent, { name: "DonutBase", x, y, width: size, height: size, fill: t.trackBg, arcStart: 0, arcSweep: 360, arcInner: 0.66 });
    let startDeg = -90;
    segments.forEach((seg, idx) => {
      const sweep = Math.max(4, Math.round(360 * seg.ratio) - 3);
      this.ellipse(parent, {
        name: `Seg_${idx}`,
        x,
        y,
        width: size,
        height: size,
        fill: seg.color,
        arcStart: startDeg,
        arcSweep: sweep,
        arcInner: 0.66,
      });
      startDeg += Math.round(360 * seg.ratio);
    });
    this.text(parent, { x, y: y + Math.round(size * 0.36), width: size, text: centerVal, size: 17, weight: 700, color: t.textPrimary, align: "center", mono: true });
    this.text(parent, { x, y: y + Math.round(size * 0.56), width: size, text: centerSub, size: 10.5, weight: 500, color: t.textMuted, align: "center" });
  }

  radialSegmentedDial(parent, t, { x, y, size = 176, activeTicks = 20, totalTicks = 28, centerVal, centerUnit }) {
    const cx = x + size / 2;
    const cy = y + size / 2;
    const outerR = size * 0.44;
    const innerR = size * 0.335;
    const tickColors = [t.tone1, t.tone1, t.tone2, t.tone3];

    for (let i = 0; i < totalTicks; i++) {
      const deg = -90 + (360 / totalTicks) * i;
      const rad = (deg * Math.PI) / 180;
      const tx = cx + Math.cos(rad) * outerR - 4;
      const ty = cy + Math.sin(rad) * outerR - 9;
      const isLit = i < activeTicks;
      const cIdx = Math.min(3, Math.floor((i / Math.max(1, activeTicks)) * 3.2));
      this.rect(parent, {
        name: `DialTick_${i}`,
        x: Math.round(tx),
        y: Math.round(ty),
        width: 8,
        height: 17,
        fill: isLit ? tickColors[cIdx] : t.trackBg,
        radius: 4,
        rotation: Math.round(deg + 90),
      });
    }

    for (let d = 0; d < 20; d++) {
      const deg = -90 + (360 / 20) * d;
      const rad = (deg * Math.PI) / 180;
      const dx = cx + Math.cos(rad) * innerR - 2;
      const dy = cy + Math.sin(rad) * innerR - 2;
      this.ellipse(parent, {
        name: `DialDot_${d}`,
        x: Math.round(dx),
        y: Math.round(dy),
        width: 4,
        height: 4,
        fill: d < Math.round((activeTicks / totalTicks) * 20) ? t.textSecondary : t.trackBg,
      });
    }

    this.text(parent, {
      x,
      y: Math.round(cy - size * 0.125),
      width: size,
      text: centerVal,
      size: Math.round(size * 0.165),
      weight: 700,
      color: t.textPrimary,
      align: "center",
      lineHeight: "105%",
    });
    if (centerUnit) {
      this.text(parent, {
        x,
        y: Math.round(cy + size * 0.085),
        width: size,
        text: centerUnit,
        size: 11,
        weight: 600,
        color: t.textMuted,
        align: "center",
      });
    }
  }

  miniRing(parent, t, { x, y, size = 56, ratio, color, label, pctLabel }) {
    this.ellipse(parent, { name: "MRTrack", x, y, width: size, height: size, fill: t.trackBg, arcStart: 0, arcSweep: 360, arcInner: 0.76 });
    this.ellipse(parent, {
      name: "MRFill",
      x,
      y,
      width: size,
      height: size,
      fill: color,
      arcStart: -90,
      arcSweep: Math.round(360 * ratio),
      arcInner: 0.76,
    });
    if (label) {
      this.text(parent, { x: x - 8, y: y + size + 6, width: size + 16, text: label, size: 11, weight: 600, color: t.textPrimary, align: "center" });
    }
    if (pctLabel) {
      this.text(parent, { x: x - 8, y: y + size + 22, width: size + 16, text: pctLabel, size: 10, weight: 500, color: t.textMuted, mono: true, align: "center" });
    }
  }

  stackedMealCircles(parent, t, { x, y, circleSize = 38, photos }) {
    photos.forEach((assetPath, idx) => {
      const cx = x + idx * 24;
      const ring = this.frame(parent, {
        name: `MealCirc_${idx}`,
        x: cx,
        y,
        width: circleSize,
        height: circleSize,
        fill: t.surface,
        stroke: t.surface,
        strokeWeight: 2,
        radius: Math.round(circleSize / 2),
        clip: true,
      });
      this.image(ring, { assetPath, name: `Food_${idx}`, width: circleSize, height: circleSize });
    });
    const addX = x + photos.length * 24;
    const plus = this.frame(parent, {
      name: "MealPlus",
      x: addX,
      y,
      width: circleSize,
      height: circleSize,
      fill: t.elevated,
      stroke: t.surface,
      strokeWeight: 2,
      radius: Math.round(circleSize / 2),
      clip: true,
    });
    this.text(plus, { x: 0, y: Math.round(circleSize * 0.18), width: circleSize, text: "+", size: 18, weight: 600, color: t.textPrimary, align: "center", lineHeight: "100%" });
  }

  voiceWaveBars(parent, { x, y, heights, color, barW = 4, gap = 4, maxH = 26 }) {
    heights.forEach((h, idx) => {
      const by = y + Math.round((maxH - h) / 2);
      this.rect(parent, { name: `Wave_${idx}`, x: x + idx * (barW + gap), y: by, width: barW, height: h, fill: color, radius: 2 });
    });
  }

  heatmapDots(parent, t, { x, y, states, dotSize = 14, gap = 6 }) {
    states.forEach((st, idx) => {
      const row = Math.floor(idx / 7);
      const col = idx % 7;
      const fill = st === 1 ? t.amber : st === 2 ? t.coral : t.trackBg;
      this.rect(parent, {
        name: `Dot_${idx}`,
        x: x + col * (dotSize + gap),
        y: y + row * (dotSize + gap),
        width: dotSize,
        height: dotSize,
        fill,
        radius: 4,
      });
    });
  }

  barChart(parent, t, { x, y, width, height, bars, maxVal, refRatio }) {
    const plotH = height - 26;
    const colW = Math.floor(width / bars.length);
    const barW = Math.min(22, Math.max(12, colW - 12));
    if (refRatio !== undefined) {
      const refY = Math.round(y + plotH * (1 - refRatio));
      this.rect(parent, { name: "RefLine", x, y: refY, width, height: 1, fill: t.borderDefault, opacity: 0.7 });
    }
    bars.forEach((bar, i) => {
      const bh = Math.round(plotH * Math.max(0.1, Math.min(1, bar.val / maxVal)));
      const bx = x + i * colW + Math.round((colW - barW) / 2);
      const by = y + (plotH - bh);
      const fillC = bar.color || (bar.active ? t.amber : t.tone4);
      this.rect(parent, { name: `B_${i}`, x: bx, y: by, width: barW, height: bh, fill: fillC, radius: 5 });
      this.text(parent, { x: x + i * colW, y: y + plotH + 6, width: colW, text: bar.label, size: 10, weight: bar.active ? 700 : 500, color: bar.active ? t.textPrimary : t.textMuted, align: "center" });
    });
  }

  photoCard(parent, t, { name = "Photo", assetPath, x, y, width, height, radius = 20, stroke, badgeText, badgeBg, badgeColor, footerTitle, footerSub }) {
    const box = this.frame(parent, { name, x, y, width, height, fill: t.inset, stroke, strokeWeight: 1, radius, clip: true, shadow: t.shadow });
    const imgH = footerTitle ? height - 48 : height;
    this.image(box, { assetPath, name: `${name}_Img`, width, height: imgH });
    if (badgeText) {
      const bw = Math.min(width - 16, Math.max(66, badgeText.length * 7 + 18));
      const b = this.frame(box, {
        name: "Badge",
        x: width - bw - 10,
        y: 10,
        width: bw,
        height: 24,
        fill: badgeBg || t.overlayBg,
        stroke: badgeColor || t.amber,
        radius: 12,
      });
      this.text(b, { x: 4, y: 5, width: bw - 8, text: badgeText, size: 10, weight: 700, color: badgeColor || t.amber, mono: true, align: "center", lineHeight: "110%" });
    }
    if (footerTitle) {
      const foot = this.frame(box, { name: "Foot", x: 0, y: imgH, width, height: 48, fill: t.surface });
      this.text(foot, { x: 12, y: 8, width: width - 24, text: footerTitle, size: 12, weight: 700, color: t.textPrimary });
      if (footerSub) this.text(foot, { x: 12, y: 26, width: width - 24, text: footerSub, size: 10, weight: 500, color: t.textMuted });
    }
    return box;
  }

  floatingRail(parent, t, activeKey) {
    const rail = this.frame(parent, {
      name: "LeftIconRail",
      x: 24,
      y: 24,
      width: 64,
      height: 912,
      fill: t.railBg,
      radius: 26,
      clip: true,
      shadow: t.shadow,
    });

    const mark = this.frame(rail, { name: "CielMark", x: 14, y: 20, width: 36, height: 36, fill: t.amber, radius: 12 });
    this.text(mark, { x: 0, y: 7, width: 36, text: "C", size: 18, weight: 700, color: t.amberInk, align: "center", lineHeight: "100%" });

    const navKeys = ["home", "chat", "health", "board", "learn", "finance"];
    navKeys.forEach((key, idx) => {
      const iy = 96 + idx * 68;
      const isAct = key === activeKey;
      const icColor = isAct ? t.amberInk : "#9A93A8";
      const slot = this.frame(rail, {
        name: `Nav_${key}`,
        x: 10,
        y: iy,
        width: 44,
        height: 44,
        fill: isAct ? t.amber : "none",
        radius: 22,
      });

      if (key === "home") {
        this.vector(slot, { name: "IconHome", x: 13, y: 13, width: 18, height: 18, svgPath: "M 0 8 L 9 0 L 18 8 L 18 17 L 12 17 L 12 11 L 6 11 L 6 17 L 0 17 Z", fill: icColor });
      } else if (key === "chat") {
        this.vector(slot, { name: "IconChat", x: 12, y: 13, width: 20, height: 18, svgPath: "M 2 0 L 18 0 Q 20 0 20 2 L 20 12 Q 20 14 18 14 L 8 14 L 3 18 L 4 14 L 2 14 Q 0 14 0 12 L 0 2 Q 0 0 2 0 Z", fill: "none", stroke: icColor, strokeWeight: 1.9 });
      } else if (key === "health") {
        this.vector(slot, { name: "IconPulse", x: 12, y: 14, width: 20, height: 16, svgPath: "M 0 8 L 4 8 L 7 1 L 12 15 L 15 6 L 17 8 L 20 8", closed: false, stroke: icColor, strokeWeight: 2.2 });
      } else if (key === "board") {
        this.rect(slot, { name: "K1", x: 13, y: 13, width: 5, height: 18, fill: icColor, radius: 1.5 });
        this.rect(slot, { name: "K2", x: 20, y: 13, width: 5, height: 12, fill: icColor, radius: 1.5 });
        this.rect(slot, { name: "K3", x: 27, y: 13, width: 4, height: 15, fill: icColor, radius: 1.5 });
      } else if (key === "learn") {
        this.rect(slot, { name: "B1", x: 13, y: 13, width: 8, height: 17, fill: "none", stroke: icColor, strokeWeight: 1.8, radius: 2 });
        this.rect(slot, { name: "B2", x: 23, y: 13, width: 8, height: 17, fill: "none", stroke: icColor, strokeWeight: 1.8, radius: 2 });
      } else if (key === "finance") {
        this.rect(slot, { name: "Wal", x: 12, y: 14, width: 20, height: 15, fill: "none", stroke: icColor, strokeWeight: 1.8, radius: 3 });
        this.ellipse(slot, { name: "Coin", x: 24, y: 19, width: 4, height: 4, fill: icColor });
      }
    });

    const isSet = activeKey === "settings";
    const setSlot = this.frame(rail, {
      name: "Nav_settings",
      x: 10,
      y: 786,
      width: 44,
      height: 44,
      fill: isSet ? t.amber : "none",
      radius: 22,
    });
    const sIc = isSet ? t.amberInk : "#9A93A8";
    this.ellipse(setSlot, { name: "GearOuter", x: 13, y: 13, width: 18, height: 18, fill: "none", stroke: sIc, strokeWeight: 2.2 });
    this.ellipse(setSlot, { name: "GearInner", x: 19, y: 19, width: 6, height: 6, fill: sIc });
    this.avatar(rail, t, 14, 850, 36, t.amber);
  }

  financeSubNav(parent, t, activeTab) {
    const bar = this.softCard(parent, t, { name: "FinSubNav", x: 112, y: 24, width: 1304, height: 62, radius: 20 });
    this.avatar(bar, t, 16, 13, 36, t.amber);
    this.text(bar, { x: 64, y: 13, width: 180, text: "Ciel Finance", size: 15, weight: 700, color: t.textPrimary });
    this.text(bar, { x: 64, y: 33, width: 190, text: "Alfin · @nocelestial14", size: 10.5, weight: 500, color: t.textMuted });

    const navPill = this.frame(bar, { name: "TabBar", x: 356, y: 11, width: 486, height: 40, fill: t.inset, stroke: t.borderSubtle, radius: 20 });
    ["Beranda", "Tabungan", "Riwayat", "Laporan", "Atur"].forEach((lbl, idx) => {
      const act = lbl === activeTab;
      const bx = 6 + idx * 95;
      if (act) {
        const actBg = t.mode === "light" ? t.textPrimary : t.active;
        this.rect(navPill, { name: `ActTab_${lbl}`, x: bx, y: 4, width: 92, height: 32, fill: actBg, radius: 16 });
      }
      const actClr = t.mode === "light" ? "#FFFFFF" : t.textPrimary;
      this.text(navPill, { x: bx, y: 12, width: 92, text: lbl, size: 12, weight: act ? 700 : 500, color: act ? actClr : t.textMuted, align: "center" });
    });

    this.button(bar, { x: 1072, y: 12, width: 104, height: 38, label: "+ Catat", bg: t.amber, color: t.amberInk, size: 12 });
    this.statusPill(bar, t, { x: 1188, y: 13, width: 100, height: 36, label: "Live Sync", dotColor: t.sage, size: 10.5 });
  }

  codeBlockNumbered(parent, { x, y, width, lines, fontSize = 11.5 }) {
    const lineH = 20;
    const padY = 16;
    const h = padY * 2 + lines.length * lineH;
    const box = this.frame(parent, {
      name: "CodeBlockNumbered",
      x,
      y,
      width,
      height: h,
      fill: "#191522",
      stroke: "#342C44",
      radius: 12,
      clip: true,
    });
    const nums = lines.map((_, i) => String(i + 1)).join("\n");
    const codeText = lines.map((l) => l.text).join("\n");
    this.text(box, {
      name: "LineNums",
      x: 14,
      y: padY,
      width: 24,
      text: nums,
      size: fontSize,
      weight: 500,
      color: "#7A718C",
      mono: true,
      align: "right",
      lineHeight: "20px",
    });
    this.rect(box, { name: "GutterRule", x: 46, y: padY - 2, width: 1, height: lines.length * lineH + 4, fill: "#342C44" });
    this.text(box, {
      name: "CodeLines",
      x: 58,
      y: padY,
      width: width - 74,
      text: codeText,
      size: fontSize,
      weight: 500,
      color: "#F3DC86",
      mono: true,
      lineHeight: "20px",
    });
    return { id: box, height: h };
  }

  catatanCallout(parent, t, { x, y, width, title = "Catatan:", body }) {
    const estLines = Math.max(2, Math.ceil(body.length / Math.floor((width - 24) / 7)));
    const h = 40 + estLines * 19;
    const wrap = this.frame(parent, { name: "CatatanCallout", x, y, width, height: h, fill: "none" });
    this.rect(wrap, { name: "LeftRule", x: 0, y: 2, width: 3, height: h - 4, fill: t.amber, radius: 1.5 });
    this.text(wrap, { x: 18, y: 2, width: width - 22, text: title, size: 13, weight: 700, color: t.textPrimary });
    this.text(wrap, { x: 18, y: 26, width: width - 22, text: body, size: 12.5, weight: 400, color: t.textSecondary, lineHeight: "155%" });
    return { id: wrap, height: h };
  }

  mobileHeader(parent, t, title, badgeText) {
    const hdr = this.frame(parent, { name: "MobHdr", x: 0, y: 0, width: 390, height: 62, fill: t.canvas });
    this.avatar(hdr, t, 18, 13, 36, t.amber);
    this.text(hdr, { x: 64, y: 13, width: 170, text: title, size: 15, weight: 700, color: t.textPrimary });
    this.text(hdr, { x: 64, y: 33, width: 170, text: "Alfin · Ciel HQ", size: 11, weight: 500, color: t.textMuted });
    this.pill(hdr, { x: 268, y: 17, width: 104, height: 28, label: badgeText, bg: t.surface, border: t.borderSubtle, color: t.amber, size: 10.5, mono: true });
  }

  mobileDock(parent, t, activeTab) {
    const dock = this.frame(parent, {
      name: "MobDock",
      x: 16,
      y: 766,
      width: 358,
      height: 62,
      fill: t.railBg,
      radius: 24,
      shadow: t.shadow,
    });
    const tabs = ["Home", "Chat", "Health", "Learn", "Finance"];
    const w = 66;
    tabs.forEach((lbl, idx) => {
      const tx = 14 + idx * w;
      const act = lbl === activeTab;
      if (act) {
        this.rect(dock, { name: `DockAct_${lbl}`, x: tx, y: 8, width: w, height: 46, fill: t.amber, radius: 18 });
      }
      this.text(dock, { x: tx, y: 22, width: w, text: lbl, size: 11.5, weight: act ? 700 : 500, color: act ? t.amberInk : "#9A93A8", align: "center" });
    });
  }
}
