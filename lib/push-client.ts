function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export interface SubscribePushResult {
  ok: boolean;
  isDemo?: boolean;
  subscriptionCount?: number;
  message: string;
}

export async function subscribeBrowserPush(): Promise<SubscribePushResult> {
  if (typeof window === "undefined") {
    return { ok: false, message: "Hanya tersedia di browser." };
  }
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    return {
      ok: false,
      message: "Browser ini belum mendukung Web Push Service Worker.",
    };
  }
  if (!("Notification" in window)) {
    return { ok: false, message: "Notification API tidak tersedia." };
  }

  const permission =
    Notification.permission === "granted"
      ? "granted"
      : await Notification.requestPermission();
  if (permission !== "granted") {
    return {
      ok: false,
      message: "Izin notifikasi browser ditolak atau ditutup.",
    };
  }

  const metaRes = await fetch("/api/push/subscribe");
  const meta = (await metaRes.json()) as {
    configured?: boolean;
    publicKey?: string;
  };
  if (!meta.configured || !meta.publicKey) {
    return {
      ok: false,
      message: "VAPID key belum dikonfigurasi di server (.env.local).",
    };
  }

  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;

  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(meta.publicKey),
    });
  }

  const jsonSub = sub.toJSON();
  const saveRes = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      endpoint: jsonSub.endpoint,
      keys: jsonSub.keys,
      userAgent: navigator.userAgent,
    }),
  });
  const saveJson = (await saveRes.json()) as {
    ok?: boolean;
    isDemo?: boolean;
    subscriptionCount?: number;
    note?: string;
    error?: string;
  };

  if (!saveRes.ok || !saveJson.ok) {
    return {
      ok: false,
      message: saveJson.error || "Gagal menyimpan subscription Web Push.",
    };
  }

  return {
    ok: true,
    isDemo: saveJson.isDemo,
    subscriptionCount: saveJson.subscriptionCount,
    message: saveJson.isDemo
      ? saveJson.note || "Push browser aktif (Demo mode)."
      : `Web Push VAPID aktif & tersimpan (${saveJson.subscriptionCount || 1} perangkat).`,
  };
}
