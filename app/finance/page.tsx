import { cookies } from "next/headers";
import { DEMO_USER_ID, SESSION_COOKIE, verifySessionCookieValue } from "@/lib/auth";
import { getDashboardSnapshot, getFinanceOverview } from "@/lib/store";
import { FinanceClient } from "@/components/FinanceClient";

export const dynamic = "force-dynamic";

export default async function FinancePage() {
  const cookieStore = await cookies();
  const uid = verifySessionCookieValue(cookieStore.get(SESSION_COOKIE)?.value);
  const userId = uid || DEMO_USER_ID;
  const isDemo = !uid || uid === DEMO_USER_ID;

  const [overview, snap] = await Promise.all([
    getFinanceOverview(userId, isDemo),
    getDashboardSnapshot(userId, isDemo),
  ]);

  return (
    <FinanceClient
      initialOverview={overview}
      initialTheme={snap.user.timeTheme}
    />
  );
}
