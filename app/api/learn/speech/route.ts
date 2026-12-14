import { NextRequest, NextResponse } from "next/server";
import { scoreShadowingTranscript } from "@/lib/learn";

/**
 * Optional Groq Whisper STT endpoint eksklusif untuk English Speaking Voice Drill (Phase 4A).
 * Jika GROQ_API_KEY kosong, mengembalikan fallback: "browser_stt" agar client memakai Web SpeechRecognition.
 */
export async function POST(req: NextRequest) {
  const groqKey = (process.env.GROQ_API_KEY || "").trim();
  const formData = await req.formData().catch(() => null);
  const expectedText = String(formData?.get("expectedText") || "").trim();
  const audioFile = formData?.get("file");

  if (!groqKey) {
    return NextResponse.json({
      ok: false,
      fallback: "browser_stt",
      error: "GROQ_API_KEY belum diset; gunakan Browser SpeechRecognition.",
    });
  }

  if (!(audioFile instanceof Blob) || audioFile.size === 0) {
    return NextResponse.json(
      { ok: false, error: "File audio rekaman kosong." },
      { status: 400 }
    );
  }

  try {
    const groqForm = new FormData();
    groqForm.append("file", audioFile, "shadowing.webm");
    groqForm.append("model", "whisper-large-v3-turbo");
    groqForm.append("language", "en");

    const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${groqKey}` },
      body: groqForm,
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      return NextResponse.json({
        ok: false,
        fallback: "browser_stt",
        error: `Groq Whisper HTTP ${res.status}`,
      });
    }
    const json = (await res.json()) as { text?: string };
    const transcript = (json.text || "").trim();
    const scored = scoreShadowingTranscript(expectedText, transcript);
    return NextResponse.json({
      ok: true,
      provider: "groq_whisper",
      transcript,
      ...scored,
    });
  } catch {
    return NextResponse.json({
      ok: false,
      fallback: "browser_stt",
      error: "Groq Whisper timeout — beralih ke Browser SpeechRecognition.",
    });
  }
}
