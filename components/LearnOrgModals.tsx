"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Circle,
  Folder,
  FolderPlus,
  Lock,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { LearnCatalogEntry } from "@/lib/learn";
import {
  normalizeFolderColor,
  normalizeHexColor,
  type LearnFolder,
  type LearnFolderColor,
  type LearnFolderColorPreset,
  type PrerequisiteEvaluation,
} from "@/lib/learn-progress";

export interface FolderColorStyle {
  id: LearnFolderColor;
  label: string;
  dot: string;
  isCustom: boolean;
  chipActive: string;
  chipActiveStyle?: React.CSSProperties;
  border: string;
  borderStyle?: React.CSSProperties;
}

const CUSTOM_COLORS_STORAGE_KEY = "ciel_learn_custom_colors_v1";

const QUICK_CUSTOM_SWATCHES: `#${string}`[] = [
  "#6366F1",
  "#A855F7",
  "#EC4899",
  "#06B6D4",
  "#10B981",
  "#F97316",
];

function hexToRgba(hex: string, alpha: number): string {
  const norm = normalizeHexColor(hex);
  if (!norm) return `rgba(235, 210, 130, ${alpha})`;
  const r = parseInt(norm.slice(1, 3), 16);
  const g = parseInt(norm.slice(3, 5), 16);
  const b = parseInt(norm.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const FOLDER_COLOR_OPTIONS: Array<{
  id: LearnFolderColorPreset;
  label: string;
  dot: string;
  chipActive: string;
  border: string;
}> = [
  {
    id: "amber",
    label: "Amber",
    dot: "var(--amber)",
    chipActive: "bg-[var(--amber-tint)] border-[var(--amber)] text-[var(--amber)]",
    border: "border-[var(--amber-border)]",
  },
  {
    id: "sage",
    label: "Sage",
    dot: "var(--sage)",
    chipActive: "bg-[var(--sage-tint)] border-[var(--sage)] text-[var(--sage)]",
    border: "border-[var(--sage-border)]",
  },
  {
    id: "coral",
    label: "Coral",
    dot: "var(--coral)",
    chipActive: "bg-[var(--coral-tint)] border-[var(--coral)] text-[var(--coral)]",
    border: "border-[var(--coral-border)]",
  },
  {
    id: "neutral",
    label: "Netral",
    dot: "var(--text-muted)",
    chipActive:
      "bg-[var(--elevated)] border-[var(--border-default)] text-[var(--text-primary)]",
    border: "border-[var(--border-default)]",
  },
];

export function getFolderColorStyle(color: LearnFolderColor): FolderColorStyle {
  const normalized = normalizeFolderColor(color);
  const preset = FOLDER_COLOR_OPTIONS.find((opt) => opt.id === normalized);
  if (preset) {
    return {
      ...preset,
      isCustom: false,
    };
  }
  const hex = normalizeHexColor(normalized) || "#EBD282";
  return {
    id: hex,
    label: hex,
    dot: hex,
    isCustom: true,
    chipActive: "text-[var(--text-primary)]",
    chipActiveStyle: {
      backgroundColor: hexToRgba(hex, 0.16),
      borderColor: hexToRgba(hex, 0.65),
    },
    border: "",
    borderStyle: {
      borderColor: hexToRgba(hex, 0.55),
    },
  };
}

interface FolderEditorModalProps {
  folder: LearnFolder | null;
  allFolders: LearnFolder[];
  catalogItems: LearnCatalogEntry[];
  onSave: (input: {
    id?: string;
    name: string;
    color: LearnFolderColor;
    courseSlugs: string[];
  }) => void;
  onDelete?: (folderId: string) => void;
  onClose: () => void;
}

export function FolderEditorModal({
  folder,
  allFolders,
  catalogItems,
  onSave,
  onDelete,
  onClose,
}: FolderEditorModalProps) {
  const [name, setName] = useState(folder?.name || "");
  const [color, setColor] = useState<LearnFolderColor>(folder?.color || "amber");
  const [hexDraft, setHexDraft] = useState<string>(() =>
    normalizeHexColor(folder?.color || "") || "#6366F1"
  );
  const [savedSwatches, setSavedSwatches] = useState<`#${string}`[]>([]);
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>(
    folder?.courseSlugs || []
  );
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setName(folder?.name || "");
    setColor(folder?.color || "amber");
    setHexDraft(normalizeHexColor(folder?.color || "") || "#6366F1");
    setSelectedSlugs(folder?.courseSlugs || []);
    setSearch("");
    setError("");
  }, [folder]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(CUSTOM_COLORS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown[];
        if (Array.isArray(parsed)) {
          const clean = parsed
            .map((x) => (typeof x === "string" ? normalizeHexColor(x) : null))
            .filter((x): x is `#${string}` => Boolean(x))
            .slice(0, 8);
          setSavedSwatches(clean);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const ownerBySlug = useMemo(() => {
    const map = new Map<string, LearnFolder>();
    for (const f of allFolders) {
      if (folder && f.id === folder.id) continue;
      for (const s of f.courseSlugs) {
        if (!map.has(s)) map.set(s, f);
      }
    }
    return map;
  }, [allFolders, folder]);

  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return catalogItems;
    return catalogItems.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q)
    );
  }, [catalogItems, search]);

  function toggleSlug(slug: string) {
    if (ownerBySlug.has(slug)) return;
    setSelectedSlugs((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  }

  function handleSaveCustomSwatch() {
    const valid = normalizeHexColor(hexDraft);
    if (!valid) return;
    setColor(valid);
    setHexDraft(valid);
    setSavedSwatches((prev) => {
      const next = [valid, ...prev.filter((x) => x !== valid)].slice(0, 8);
      try {
        window.localStorage.setItem(CUSTOM_COLORS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage error
      }
      return next;
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError("Nama folder wajib diisi.");
      return;
    }
    onSave({
      id: folder?.id,
      name: cleanName,
      color: normalizeFolderColor(color),
      courseSlugs: selectedSlugs.filter((s) => !ownerBySlug.has(s)),
    });
  }

  const activePreviewStyle = getFolderColorStyle(color);
  const validHexDraft = normalizeHexColor(hexDraft);
  const quickSwatches = useMemo(() => {
    const set = new Set<`#${string}`>([...savedSwatches, ...QUICK_CUSTOM_SWATCHES]);
    return Array.from(set).slice(0, 12);
  }, [savedSwatches]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="folder-editor-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-default)] p-4 sm:p-5 space-y-4 shadow-2xl max-h-[90vh] flex flex-col"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5">
            <h2
              id="folder-editor-title"
              className="text-base font-bold text-[var(--text-primary)] inline-flex items-center gap-2"
            >
              <FolderPlus className="w-4 h-4 text-[var(--amber)]" />
              <span>{folder ? "Edit Folder Belajar" : "Buat Folder Baru"}</span>
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Kelompokkan beberapa kelas (mis. AI Mastery 1, 2, dan Orca) agar rapi.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal folder"
            className="p-1.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 flex-1 min-h-0 flex flex-col">
          <div className="space-y-1">
            <label
              htmlFor="folder-name-input"
              className="text-[11px] font-semibold text-[var(--text-secondary)]"
            >
              Nama Folder
            </label>
            <input
              id="folder-name-input"
              type="text"
              maxLength={48}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError("");
              }}
              placeholder="Contoh: AI Mastery, Backend Path, Finansial"
              className="w-full rounded-xl bg-[var(--inset)] border border-[var(--border-default)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--amber)]"
            />
            {error ? (
              <p className="text-[11px] text-[var(--coral)]">{error}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                Warna Penanda
              </span>
              <span
                style={activePreviewStyle.chipActiveStyle}
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${activePreviewStyle.chipActive}`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: activePreviewStyle.dot }}
                />
                <span className="truncate max-w-[140px]">
                  {name.trim() || "Preview Folder"}
                </span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {FOLDER_COLOR_OPTIONS.map((opt) => {
                const active = color === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setColor(opt.id)}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                      active
                        ? opt.chipActive
                        : "bg-[var(--inset)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-default)]"
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: opt.dot }}
                    />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl bg-[var(--inset)] border border-[var(--border-subtle)] p-2.5 space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {quickSwatches.map((hex) => {
                  const active = normalizeHexColor(color) === hex;
                  return (
                    <button
                      key={hex}
                      type="button"
                      title={hex}
                      aria-label={`Pilih warna custom ${hex}`}
                      aria-pressed={active}
                      onClick={() => {
                        setColor(hex);
                        setHexDraft(hex);
                      }}
                      className={`w-6 h-6 rounded-full border cursor-pointer transition-transform hover:scale-105 ${
                        active
                          ? "ring-2 ring-[var(--text-primary)] border-transparent"
                          : "border-white/20"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <label
                  title="Buka color picker"
                  className="relative w-8 h-8 rounded-lg border border-[var(--border-default)] overflow-hidden shrink-0 cursor-pointer"
                  style={{ backgroundColor: validHexDraft || "#6366F1" }}
                >
                  <input
                    type="color"
                    aria-label="Pilih warna folder custom"
                    value={validHexDraft || "#6366F1"}
                    onChange={(e) => {
                      const next = e.target.value.toUpperCase() as `#${string}`;
                      setHexDraft(next);
                      setColor(next);
                    }}
                    className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                  />
                </label>
                <input
                  type="text"
                  maxLength={7}
                  value={hexDraft}
                  onChange={(e) => {
                    const next = e.target.value;
                    setHexDraft(next);
                    const valid = normalizeHexColor(next);
                    if (valid) setColor(valid);
                  }}
                  placeholder="#6366F1"
                  aria-label="Kode hex warna custom"
                  className="w-28 rounded-lg bg-[var(--surface)] border border-[var(--border-default)] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--amber)]"
                />
                <button
                  type="button"
                  disabled={!validHexDraft}
                  onClick={handleSaveCustomSwatch}
                  className="px-2.5 py-1.5 rounded-lg bg-[var(--elevated)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-[11px] font-semibold text-[var(--text-primary)] cursor-pointer disabled:opacity-40"
                >
                  Simpan Warna
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-2 flex-1 min-h-0 flex flex-col">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                Pilih Kelas ({selectedSlugs.length} dipilih)
              </span>
              {selectedSlugs.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setSelectedSlugs([])}
                  className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  Kosongkan
                </button>
              ) : null}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter daftar kelas..."
                className="w-full rounded-full bg-[var(--inset)] border border-[var(--border-default)] pl-8 pr-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--amber)]"
              />
            </div>

            <div className="overflow-y-auto max-h-52 space-y-1.5 pr-1">
              {filteredCourses.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-4 text-center">
                  Tidak ada kelas yang cocok.
                </p>
              ) : (
                filteredCourses.map((c) => {
                  const owner = ownerBySlug.get(c.slug);
                  const ownerStyle = owner ? getFolderColorStyle(owner.color) : null;
                  const checked = !owner && selectedSlugs.includes(c.slug);
                  return (
                    <label
                      key={c.slug}
                      className={`flex items-start gap-2.5 rounded-xl border px-3 py-2 transition-colors ${
                        owner
                          ? "bg-[var(--inset)]/60 border-[var(--border-subtle)] opacity-60 cursor-not-allowed"
                          : checked
                            ? "bg-[var(--amber-tint)]/60 border-[var(--amber-border)] cursor-pointer"
                            : "bg-[var(--inset)] border-[var(--border-subtle)] hover:border-[var(--border-default)] cursor-pointer"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={Boolean(owner)}
                        onChange={() => toggleSlug(c.slug)}
                        className="mt-0.5 accent-[var(--amber)] cursor-pointer disabled:cursor-not-allowed"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-semibold text-[var(--text-primary)] leading-snug">
                          {c.title}
                        </span>
                        <span className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-[var(--text-muted)] mt-0.5">
                          <span>{c.level}</span>
                          <span>·</span>
                          <span>{c.modulesCount} item</span>
                          {owner && ownerStyle ? (
                            <span
                              style={ownerStyle.chipActiveStyle}
                              className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full border text-[9.5px] font-semibold ${ownerStyle.chipActive}`}
                            >
                              <span
                                className="w-1.5 h-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: ownerStyle.dot }}
                              />
                              <span>Sudah di: {owner.name}</span>
                            </span>
                          ) : null}
                          {c.prerequisite?.mode === "hard" ? (
                            <span className="px-1.5 py-0.2 rounded-full bg-[var(--surface)] border border-[var(--amber-border)] text-[var(--amber)] font-mono text-[9.5px]">
                              Prasyarat Wajib
                            </span>
                          ) : c.prerequisite?.mode === "soft" ? (
                            <span className="px-1.5 py-0.2 rounded-full bg-[var(--surface)] border border-[var(--border-default)] text-[var(--text-secondary)] font-mono text-[9.5px]">
                              Disarankan
                            </span>
                          ) : null}
                        </span>
                      </span>
                    </label>
                  );
                })
              )}
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
            {folder && onDelete ? (
              <div className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => onDelete(folder.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--coral-tint)] border border-[var(--coral-border)] text-[var(--coral)] text-xs font-semibold cursor-pointer hover:opacity-90 focus-visible:outline-2 focus-visible:outline-[var(--coral)]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus Folder</span>
                </button>
                <p className="text-[10px] text-[var(--text-muted)]">
                  Menghapus folder tidak menghapus kelas di dalamnya.
                </p>
              </div>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-1.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-xs font-semibold text-[var(--text-secondary)] cursor-pointer hover:text-[var(--text-primary)]"
              >
                Batal
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{folder ? "Simpan Perubahan" : "Buat Folder"}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

interface QuickAssignFolderModalProps {
  course: LearnCatalogEntry;
  folders: LearnFolder[];
  onToggleFolder: (folderId: string, courseSlug: string) => void;
  onQuickCreateFolder: (name: string, courseSlug: string) => void;
  onClose: () => void;
}

export function QuickAssignFolderModal({
  course,
  folders,
  onToggleFolder,
  onQuickCreateFolder,
  onClose,
}: QuickAssignFolderModalProps) {
  const [newName, setNewName] = useState("");

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const clean = newName.trim();
    if (!clean) return;
    onQuickCreateFolder(clean, course.slug);
    setNewName("");
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-assign-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[1.35rem] bg-[var(--surface)] border border-[var(--border-default)] p-4 sm:p-5 space-y-3.5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <h2
              id="quick-assign-title"
              className="text-sm font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5"
            >
              <Folder className="w-4 h-4 text-[var(--amber)] shrink-0" />
              <span>Atur Folder Kelas</span>
            </h2>
            <p className="text-xs text-[var(--text-muted)] truncate">
              {course.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog folder kelas"
            className="p-1.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
          {folders.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-3 text-center">
              Belum ada folder. Buat folder baru di bawah.
            </p>
          ) : (
            folders.map((f) => {
              const assigned = f.courseSlugs.includes(course.slug);
              const colorStyle = getFolderColorStyle(f.color);
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onToggleFolder(f.id, course.slug)}
                  aria-pressed={assigned}
                  style={assigned ? colorStyle.chipActiveStyle : undefined}
                  className={`w-full flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-[var(--amber)] ${
                    assigned
                      ? `${colorStyle.chipActive} font-semibold`
                      : "bg-[var(--inset)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-default)]"
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: colorStyle.dot }}
                    />
                    <span className="truncate">{f.name}</span>
                    <span className="text-[10px] font-mono opacity-75 shrink-0">
                      ({f.courseSlugs.length})
                    </span>
                  </span>
                  {assigned ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <Circle className="w-4 h-4 opacity-50 shrink-0" />
                  )}
                </button>
              );
            })
          )}
        </div>

        {folders.some((f) => f.courseSlugs.includes(course.slug)) ? (
          <p className="text-[10.5px] text-[var(--text-muted)] leading-snug">
            Klik folder lain untuk langsung pindah, atau klik folder aktif untuk keluarkan ke Others.
          </p>
        ) : null}

        <form
          onSubmit={handleCreate}
          className="pt-2.5 border-t border-[var(--border-subtle)] flex items-center gap-2"
        >
          <input
            type="text"
            maxLength={48}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="+ Buat folder baru & masukkan kelas ini"
            className="flex-1 min-w-0 rounded-full bg-[var(--inset)] border border-[var(--border-default)] px-3 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--amber)]"
          />
          <button
            type="submit"
            disabled={!newName.trim()}
            className="px-3.5 py-1.5 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer disabled:opacity-40 shrink-0"
          >
            Tambah
          </button>
        </form>
      </div>
    </div>
  );
}

interface PrerequisiteGateViewProps {
  variant: "modal" | "page";
  courseTitle: string;
  evaluation: PrerequisiteEvaluation;
  onJumpToCourse: (slug: string, moduleId?: string) => void;
  onClose: () => void;
}

export function PrerequisiteGateView({
  variant,
  courseTitle,
  evaluation,
  onJumpToCourse,
  onClose,
}: PrerequisiteGateViewProps) {
  const content = (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-[var(--amber-tint)] border border-[var(--amber-border)] flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5 text-[var(--amber)]" />
          </div>
          <div className="space-y-1 min-w-0">
            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[var(--amber-tint)] border border-[var(--amber-border)] text-[10px] font-mono uppercase tracking-wider font-semibold text-[var(--amber)]">
              Prasyarat Wajib Terkunci
            </span>
            <h2 className="text-base font-bold text-[var(--text-primary)] leading-snug">
              {courseTitle}
            </h2>
          </div>
        </div>
        {variant === "modal" ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog prasyarat"
            className="p-1.5 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        ) : null}
      </div>

      {evaluation.summary ? (
        <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
          {evaluation.summary}
        </p>
      ) : null}

      <div className="rounded-2xl bg-[var(--inset)] border border-[var(--border-subtle)] p-3.5 space-y-2.5">
        <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] font-semibold">
          Syarat Membuka dari: {evaluation.prereqCourseTitle}
        </div>
        <ul className="space-y-2">
          {evaluation.criteria.map((c) => (
            <li key={c.id} className="flex items-start gap-2.5">
              {c.met ? (
                <CheckCircle2 className="w-4 h-4 text-[var(--sage)] shrink-0 mt-0.5" />
              ) : (
                <Circle className="w-4 h-4 text-[var(--text-muted)] shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 space-y-0.5">
                <div
                  className={`text-xs font-semibold ${
                    c.met ? "text-[var(--sage)]" : "text-[var(--text-primary)]"
                  }`}
                >
                  {c.label}
                </div>
                <div className="text-[11px] text-[var(--text-muted)]">{c.detail}</div>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
        Setelah prasyarat terpenuhi, kamu akan disambut Pre-Test Recall wajib (0.1) di awal kelas ini agar konsep sebelumnya tetap nempel.
      </p>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {variant === "page" ? (
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Katalog</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-full bg-[var(--inset)] border border-[var(--border-default)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            Tutup
          </button>
        )}

        <div className="flex flex-wrap items-center gap-2 ml-auto">
          {evaluation.prereqCourseSlug ? (
            <button
              type="button"
              onClick={() => onJumpToCourse(evaluation.prereqCourseSlug!)}
              className="px-3.5 py-2 rounded-full bg-[var(--surface)] border border-[var(--border-default)] hover:border-[var(--amber-border)] text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
            >
              Buka Materi Prasyarat
            </button>
          ) : null}
          {evaluation.prereqCourseSlug && evaluation.primaryQuizId ? (
            <button
              type="button"
              onClick={() =>
                onJumpToCourse(evaluation.prereqCourseSlug!, evaluation.primaryQuizId!)
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--amber)] text-[var(--amber-ink)] text-xs font-bold cursor-pointer hover:opacity-95 focus-visible:outline-2 focus-visible:outline-[var(--amber)]"
            >
              <span>Kerjakan Ujian Akhir</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );

  if (variant === "page") {
    return (
      <div className="max-w-xl mx-auto my-8 rounded-[1.35rem] bg-[var(--surface)] border border-[var(--amber-border)] p-5 sm:p-6 shadow-[var(--shadow-card)]">
        {content}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Prasyarat untuk ${courseTitle}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-[1.35rem] bg-[var(--surface)] border border-[var(--amber-border)] p-5 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
      >
        {content}
      </div>
    </div>
  );
}
