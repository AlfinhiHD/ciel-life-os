export interface LearnLabCheck {
  label: string;
  mustMatch?: string;
  mustNotMatch?: string;
  requireValidJson?: boolean;
  minLength?: number;
}

export interface LearnLabChessConfig {
  side?: "white" | "black";
  repertoire?: "danish" | "scotch" | "caro-kann" | "slav-d4";
  scenarioId?: string;
  botElo?: 800 | 1000 | 1200;
}

export interface LearnLabData {
  id: string;
  title: string;
  prompt: string;
  starterSql: string;
  mode?: "text" | "chess-drill" | "chess-sparring";
  chessConfig?: LearnLabChessConfig;
  expectedHints?: string[];
  checks?: LearnLabCheck[];
}

export interface LabCheckItemResult {
  label: string;
  ok: boolean;
  detail?: string;
}

export interface LabDeterministicResult {
  passed: boolean;
  passCount: number;
  total: number;
  items: LabCheckItemResult[];
}

export interface LabEvaluationResult {
  score: number;
  passed: boolean;
  summary: string;
  strengths: string[];
  improvements: string[];
  deterministic: LabDeterministicResult;
}

function safeRegex(pattern: string): RegExp | null {
  try {
    return new RegExp(pattern, "is");
  } catch {
    return null;
  }
}

/**
 * Pure deterministic lab structure validator (client & server safe, 0 tokens).
 */
export function evaluateLabChecksDeterministic(
  lab: Pick<LearnLabData, "starterSql" | "checks">,
  submission: string
): LabDeterministicResult {
  const trimmed = (submission || "").trim();
  const starterTrimmed = (lab.starterSql || "").trim();
  const items: LabCheckItemResult[] = [];

  if (starterTrimmed.length > 0) {
    const modified = trimmed.length > 0 && trimmed !== starterTrimmed;
    items.push({
      label: "Dimodifikasi dan dilengkapi dari starter template",
      ok: modified,
      detail: modified
        ? undefined
        : "Teks jawaban masih kosong atau persis sama dengan template awal.",
    });
  }

  if (lab.checks && lab.checks.length > 0) {
    let parsedJsonOk: boolean | null = null;
    for (const rule of lab.checks) {
      let ok = trimmed.length > 0;
      let detail: string | undefined;

      if (ok && rule.requireValidJson) {
        if (parsedJsonOk === null) {
          try {
            JSON.parse(trimmed);
            parsedJsonOk = true;
          } catch (err) {
            parsedJsonOk = false;
            detail =
              err instanceof Error
                ? `Syntax JSON belum valid (${err.message}).`
                : "Syntax JSON belum valid.";
          }
        }
        if (!parsedJsonOk) ok = false;
      }

      if (ok && typeof rule.minLength === "number" && trimmed.length < rule.minLength) {
        ok = false;
        detail = `Panjang jawaban baru ${trimmed.length} karakter (minimal ${rule.minLength}).`;
      }

      if (ok && rule.mustMatch) {
        const re = safeRegex(rule.mustMatch);
        if (re && !re.test(trimmed)) {
          ok = false;
          detail = `Belum memuat elemen wajib yang sesuai pola (${rule.label}).`;
        }
      }

      if (ok && rule.mustNotMatch) {
        const re = safeRegex(rule.mustNotMatch);
        if (re && re.test(trimmed)) {
          ok = false;
          detail = `Masih mengandung bagian yang harus diubah atau dilarang (${rule.label}).`;
        }
      }

      items.push({ label: rule.label, ok, detail });
    }
  } else {
    const minLenOk = trimmed.length >= 40;
    items.push({
      label: "Panjang jawaban memadai (minimal 40 karakter)",
      ok: minLenOk,
      detail: minLenOk ? undefined : `Baru ${trimmed.length} karakter.`,
    });

    if (starterTrimmed.startsWith("{")) {
      let jsonOk = false;
      try {
        JSON.parse(trimmed);
        jsonOk = true;
      } catch {
        jsonOk = false;
      }
      items.push({
        label: "Format JSON valid tanpa error sintaks",
        ok: jsonOk,
        detail: jsonOk ? undefined : "Periksa tanda kutip ganda, koma, dan kurung kurawal.",
      });
    } else if (/\bSELECT\b/i.test(starterTrimmed)) {
      const hasSelectWhere = /\bSELECT\b/i.test(trimmed) && /\bWHERE\b/i.test(trimmed);
      items.push({
        label: "Memuat query SELECT dan filter WHERE",
        ok: hasSelectWhere,
        detail: hasSelectWhere ? undefined : "Pastikan query SELECT dan klausa WHERE tertulis lengkap.",
      });
    }
  }

  const passCount = items.filter((it) => it.ok).length;
  const total = items.length || 1;
  return {
    passed: passCount === total,
    passCount,
    total,
    items,
  };
}
