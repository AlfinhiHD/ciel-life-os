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

async function startPolling() {
  await fetch(`${API_BASE}/deleteWebhook`).catch(() => {});
  const meRes = await fetch(`${API_BASE}/getMe`);
  const meJson = await meRes.json();
  console.log(
    `[Ciel Bot] Polling aktif sebagai @${meJson?.result?.username} -> ${appBase}/api/telegram/webhook`
  );

  let offset = 0;
  while (true) {
    try {
      const res = await fetch(
        `${API_BASE}/getUpdates?timeout=25&offset=${offset}`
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
          }).catch((err) => {
            console.error("[Ciel Bot] Webhook forward error:", err.message);
          });
        }
      }
    } catch (err) {
      console.error("[Ciel Bot] Poll error:", err.message);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

startPolling();
