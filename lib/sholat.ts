import type { PrayerStatusItem } from "./types";
import { getWibParts } from "./time-theme.ts";

const JAKARTA_FALLBACK_SCHEDULE: Record<
  PrayerStatusItem["name"],
  { label: string; hhmm: string }
> = {
  subuh: { label: "Sbh", hhmm: "04:15" },
  dzuhur: { label: "Dzh", hhmm: "11:48" },
  ashar: { label: "Ash", hhmm: "15:12" },
  maghrib: { label: "Mgr", hhmm: "17:58" },
  isya: { label: "Isy", hhmm: "19:14" },
};

const CITY_MYQURAN_IDS: Record<string, string> = {
  "jakarta pusat": "1301",
  "jakarta selatan": "1301",
  jakarta: "1301",
  bandung: "1219",
  surabaya: "1638",
  yogyakarta: "1505",
  semarang: "1433",
};

interface MyQuranJadwalResponse {
  status?: boolean;
  data?: {
    jadwal?: {
      subuh?: string;
      dzuhur?: string;
      ashar?: string;
      maghrib?: string;
      isya?: string;
    };
  };
}

/**
 * Fetches daily 5-prayer schedule from MyQuran API (Kemenag data, Rp 0)
 * with resilient Jakarta fallback if offline/blocked.
 */
export async function fetchDailyPrayerSchedule(
  city: string = "Jakarta Pusat",
  checkedMap: Partial<Record<PrayerStatusItem["name"], boolean>> = {},
  date: Date = new Date()
): Promise<PrayerStatusItem[]> {
  const { isoDate } = getWibParts(date);
  const cityId = CITY_MYQURAN_IDS[city.trim().toLowerCase()] || "1301";
  const [yyyy, mm, dd] = isoDate.split("-");

  let times = { ...JAKARTA_FALLBACK_SCHEDULE };

  try {
    const res = await fetch(
      `https://api.myquran.com/v2/sholat/jadwal/${cityId}/${yyyy}/${mm}/${dd}`,
      { next: { revalidate: 21600 }, signal: AbortSignal.timeout(3500) }
    );
    if (res.ok) {
      const json = (await res.json()) as MyQuranJadwalResponse;
      const j = json.data?.jadwal;
      if (j?.subuh && j?.dzuhur && j?.ashar && j?.maghrib && j?.isya) {
        times = {
          subuh: { label: "Sbh", hhmm: j.subuh },
          dzuhur: { label: "Dzh", hhmm: j.dzuhur },
          ashar: { label: "Ash", hhmm: j.ashar },
          maghrib: { label: "Mgr", hhmm: j.maghrib },
          isya: { label: "Isy", hhmm: j.isya },
        };
      }
    }
  } catch {
    // Graceful fallback keeps schedule working offline or under network timeout
  }

  return (Object.keys(times) as Array<PrayerStatusItem["name"]>).map(
    (name) => ({
      name,
      shortLabel: times[name].label,
      hhmm: times[name].hhmm,
      checkedIn: Boolean(checkedMap[name]),
    })
  );
}
