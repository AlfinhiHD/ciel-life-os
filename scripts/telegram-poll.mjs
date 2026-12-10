const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET || "";
const appBase = (process.env.CIEL_LOCAL_URL || "http://127.0.0.1:3000").replace(
  /\/$/,
  ""
);

if (!token) {
  console.error("[Ciel Bot] TELEGRAM_BOT_TOKEN belum diset di .env.local");
  process.exit(1);
}

const API_BASE = `https://api.telegram.org/bot${token}`;

async function initBot() {
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      await fetch(`${API_BASE}/deleteWebhook`, {
        signal: AbortSignal.timeout(8000),
      });
      await fetch(`${API_BASE}/setMyCommands`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commands: [
            { command: "rekap", description: "Rekap kalori, rokok, & jatah kas (0 Token)" },
            { command: "jadwal", description: "Jadwal Sholat, due belajar, & agenda (0 Token)" },
            { command: "craving", description: "Timer distraksi darurat 3 menit anti-kambuh" },
            { command: "login", description: "Magic Link & kode 6 digit masuk Ciel Web" },
            { command: "id", description: "Cek User ID, Chat ID, & Thread ID" },
          ],
        }),
        signal: AbortSignal.timeout(8000),
      }).catch(() => {});
      const meRes = await fetch(`${API_BASE}/getMe`, {
        signal: AbortSignal.timeout(8000),
      });
      const meJson = await meRes.json();
      console.log(
        `[Ciel Bot] Polling aktif sebagai @${meJson?.result?.username} -> ${appBase}/api/telegram/webhook`
      );
      return;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[Ciel Bot] Init retry ${attempt}/5:`, msg);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

async function startPolling() {
  await initBot();

  let offset = 0;
  while (true) {
    try {
      const res = await fetch(
        `${API_BASE}/getUpdates?timeout=25&offset=${offset}`,
        { signal: AbortSignal.timeout(35000) }
      );
      const data = await res.json();
      if (data.ok && Array.isArray(data.result)) {
        for (const update of data.result) {
          offset = update.update_id + 1;
          await fetch(`${appBase}/api/telegram/webhook`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(secret ? { "x-telegram-bot-api-secret-token": secret } : {}),
            },
            body: JSON.stringify(update),
            signal: AbortSignal.timeout(15000),
          }).catch((err) => {
            console.error("[Ciel Bot] Webhook forward error:", err.message);
          });
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[Ciel Bot] Poll error:", msg);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

startPolling();
