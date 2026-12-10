import { cookies } from "next/headers";
import { DEMO_COOKIE, DEMO_USER_ID, SESSION_COOKIE, verifySessionCookieValue } from "@/lib/auth";
import { getDashboardSnapshot } from "@/lib/store";
import { HomeDashboardClient } from "@/components/HomeDashboardClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const cookieStore = await cookies();
  const sessionVal = cookieStore.get(SESSION_COOKIE)?.value;
  const uid = verifySessionCookieValue(sessionVal);
  const demoFlag = cookieStore.get(DEMO_COOKIE)?.value === "1";

  const userId = uid || DEMO_USER_ID;
  const isDemo = !uid || uid === DEMO_USER_ID || demoFlag;
  const snapshot = await getDashboardSnapshot(userId, isDemo);

  return <HomeDashboardClient initialData={snapshot} />;
}
