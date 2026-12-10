import { getLearnCatalog } from "@/lib/learn";
import { LearnStudioClient } from "@/components/LearnStudioClient";

export const dynamic = "force-dynamic";

export default async function LearnPage(props: {
  searchParams: Promise<{ slug?: string }>;
}) {
  const sp = await props.searchParams;
  const catalog = await getLearnCatalog();
  return <LearnStudioClient initialCatalog={catalog} initialSlug={sp.slug} />;
}
