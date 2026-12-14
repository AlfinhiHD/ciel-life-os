export interface VideoEmbedInfo {
  provider: "youtube" | "direct";
  videoId?: string;
  embedUrl: string;
  watchUrl: string;
  startSeconds: number;
}

export function parseClockToSeconds(clock?: string | null): number {
  if (!clock) return 0;
  const trimmed = clock.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed) || 0;
  const parts = trimmed.split(":").map((n) => Number(n));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

function parseYouTubeStartParam(urlObj: URL): number {
  const raw = urlObj.searchParams.get("t") || urlObj.searchParams.get("start") || "";
  if (!raw) return 0;
  if (/^\d+$/.test(raw)) return Number(raw);
  const h = Number(raw.match(/(\d+)h/i)?.[1] || 0);
  const m = Number(raw.match(/(\d+)m/i)?.[1] || 0);
  const s = Number(raw.match(/(\d+)s/i)?.[1] || 0);
  return h * 3600 + m * 60 + s;
}

export function extractVideoEmbed(
  rawUrl?: string | null,
  overrideStartSec?: number
): VideoEmbedInfo | null {
  const clean = (rawUrl || "").trim();
  if (!clean) return null;

  try {
    const parsed = new URL(clean.startsWith("http") ? clean : `https://${clean}`);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();

    let videoId = "";
    if (host === "youtu.be") {
      videoId = parsed.pathname.split("/").filter(Boolean)[0] || "";
    } else if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      if (parsed.pathname === "/watch") {
        videoId = parsed.searchParams.get("v") || "";
      } else {
        const segs = parsed.pathname.split("/").filter(Boolean);
        if (segs[0] === "embed" || segs[0] === "shorts" || segs[0] === "live") {
          videoId = segs[1] || "";
        }
      }
    }

    if (videoId && /^[A-Za-z0-9_-]{6,20}$/.test(videoId)) {
      const startSeconds =
        typeof overrideStartSec === "number" && overrideStartSec >= 0
          ? Math.floor(overrideStartSec)
          : parseYouTubeStartParam(parsed);
      const startQ = startSeconds > 0 ? `&start=${startSeconds}` : "";
      return {
        provider: "youtube",
        videoId,
        embedUrl: `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1${startQ}`,
        watchUrl: `https://www.youtube.com/watch?v=${videoId}${
          startSeconds > 0 ? `&t=${startSeconds}s` : ""
        }`,
        startSeconds,
      };
    }

    if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(parsed.pathname)) {
      return {
        provider: "direct",
        embedUrl: clean,
        watchUrl: clean,
        startSeconds: overrideStartSec || 0,
      };
    }
  } catch {
    return null;
  }

  return null;
}

export async function compressImageFileToDataUrl(
  file: File,
  maxWidth = 960,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      if (!dataUrl) {
        reject(new Error("File gambar kosong."));
        return;
      }

      const img = new Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
        try {
          const ratio = img.width > maxWidth ? maxWidth / img.width : 1;
          const targetW = Math.max(1, Math.round(img.width * ratio));
          const targetH = Math.max(1, Math.round(img.height * ratio));
          const canvas = document.createElement("canvas");
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(dataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, targetW, targetH);
          const webp = canvas.toDataURL("image/webp", quality);
          if (webp.startsWith("data:image/webp")) {
            resolve(webp.length < dataUrl.length ? webp : dataUrl);
          } else {
            const jpeg = canvas.toDataURL("image/jpeg", quality);
            resolve(jpeg.length < dataUrl.length ? jpeg : dataUrl);
          }
        } catch {
          resolve(dataUrl);
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}
