import { auth } from "@/auth";
import { env } from "@/env";
import { getAnalyticsOverview } from "@/lib/get-analytics-overview";
import { AnalyticsPageClient } from "./analytics-page-client";

export default async function AnalyticsPage() {
  const session = await auth();
  const allowed = Boolean(session?.user) || env.E2E_BYPASS_AUTH === "true";

  let initialData: Awaited<ReturnType<typeof getAnalyticsOverview>> | null = null;
  if (allowed) {
    try {
      initialData = await getAnalyticsOverview(30);
    } catch {
      initialData = null;
    }
  }

  return <AnalyticsPageClient initialData={initialData} />;
}
