import { cookies } from "next/headers";
import { DEMO_USER_ID, SESSION_COOKIE, verifySessionCookieValue } from "@/lib/auth";
import { isNeonConfigured } from "@/lib/db";
import { getLearnCatalog, mergeCatalogEntries } from "@/lib/learn";
import {
  listBestQuizScoresByCourse,
  listCompletedModulesByCourse,
  listCustomCourseBundles,
  listLearnFolders,
} from "@/lib/store";
import { LearnStudioClient } from "@/components/LearnStudioClient";

export const dynamic = "force-dynamic";

export default async function LearnPage(props: {
  searchParams: Promise<{ slug?: string }>;
}) {
  const [sp, cookieStore, baseCatalog] = await Promise.all([
    props.searchParams,
    cookies(),
    getLearnCatalog(),
  ]);
  const uid = verifySessionCookieValue(cookieStore.get(SESSION_COOKIE)?.value);
  const userId = uid || DEMO_USER_ID;
  const isDemo = !uid || uid === DEMO_USER_ID || !isNeonConfigured();
  const [customBundles, completedByCourse, bestQuizScoresByCourse, folders] =
    await Promise.all([
      listCustomCourseBundles(userId, isDemo),
      listCompletedModulesByCourse(userId, isDemo),
      listBestQuizScoresByCourse(userId, isDemo),
      listLearnFolders(userId, isDemo),
    ]);
  const catalog = mergeCatalogEntries(
    baseCatalog,
    customBundles.map((b) => b.catalog)
  );
  return (
    <LearnStudioClient
      initialCatalog={catalog}
      initialCompletedByCourse={completedByCourse}
      initialBestQuizScoresByCourse={bestQuizScoresByCourse}
      initialFolders={folders}
      isDemo={isDemo}
      initialSlug={sp.slug}
    />
  );
}
