export type CatalogSortMode =
  | "due"
  | "az"
  | "za"
  | "progress_desc"
  | "progress_asc"
  | "hours_asc";

export const CATALOG_SORT_STORAGE_KEY = "ciel_learn_catalog_sort_v1";

export const CATALOG_SORT_OPTIONS: Array<{
  id: CatalogSortMode;
  label: string;
}> = [
  { id: "due", label: "Due Terdekat" },
  { id: "az", label: "Judul A-Z" },
  { id: "za", label: "Judul Z-A" },
  { id: "progress_desc", label: "Progress Tertinggi" },
  { id: "progress_asc", label: "Progress Terendah" },
  { id: "hours_asc", label: "Durasi Tercepat" },
];

export function isValidCatalogSortMode(raw: string | null): raw is CatalogSortMode {
  return (
    raw === "due" ||
    raw === "az" ||
    raw === "za" ||
    raw === "progress_desc" ||
    raw === "progress_asc" ||
    raw === "hours_asc"
  );
}

export interface SortableCatalogEntry {
  slug: string;
  title: string;
  dueDate: string;
  estimatedHours: number;
  modulesCount: number;
  reportedTotalModules?: number;
}

export function getCourseProgress(
  course: Pick<SortableCatalogEntry, "slug" | "modulesCount" | "reportedTotalModules">,
  completedByCourse: Record<string, string[]>
) {
  const total = course.reportedTotalModules || course.modulesCount || 1;
  const completedIds = completedByCourse[course.slug] || [];
  const done = Math.min(total, completedIds.length);
  const pct = done === 0 ? 0 : Math.min(100, Math.round((done / total) * 100));
  return { done, total, pct };
}

export function sortCatalogCourses<T extends SortableCatalogEntry>(
  courses: T[],
  mode: CatalogSortMode,
  completedByCourse: Record<string, string[]>
): T[] {
  const list = [...courses];
  switch (mode) {
    case "az":
      return list.sort((a, b) => a.title.localeCompare(b.title, "id"));
    case "za":
      return list.sort((a, b) => b.title.localeCompare(a.title, "id"));
    case "progress_desc":
      return list.sort((a, b) => {
        const pa = getCourseProgress(a, completedByCourse);
        const pb = getCourseProgress(b, completedByCourse);
        if (pb.pct !== pa.pct) return pb.pct - pa.pct;
        if (pb.done !== pa.done) return pb.done - pa.done;
        return a.title.localeCompare(b.title, "id");
      });
    case "progress_asc":
      return list.sort((a, b) => {
        const pa = getCourseProgress(a, completedByCourse);
        const pb = getCourseProgress(b, completedByCourse);
        if (pa.pct !== pb.pct) return pa.pct - pb.pct;
        return a.dueDate.localeCompare(b.dueDate);
      });
    case "hours_asc":
      return list.sort((a, b) => {
        if (a.estimatedHours !== b.estimatedHours) {
          return a.estimatedHours - b.estimatedHours;
        }
        return a.title.localeCompare(b.title, "id");
      });
    case "due":
    default:
      return list.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }
}
