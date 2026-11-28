import { getTranslations } from "next-intl/server";
import { SeatExplorer } from "@/components/seats/SeatExplorer";
import { Card } from "@/components/ui/Card";
import { PageTitle } from "@/components/ui/PageTitle";
import { SourceBadge } from "@/components/ui/SourceBadge";
import { datasetInfo } from "@/lib/data/registry";
import type { SourceMeta } from "@/lib/data/types";
import { VENUE_IDS, type VenueId } from "@/lib/seatview";
import { navMeta } from "@/lib/meta";

export const generateMetadata = navMeta("seats");

/** 좌석 시야: 공연장 3곳(실감형 콘텐츠 3D 모델) — 자리별로 무대가 어떻게 보이는지 */
export default async function SeatsPage({
  searchParams,
}: {
  searchParams: Promise<{ venue?: string }>;
}) {
  const t = await getTranslations("seats");
  const sp = await searchParams;
  const initial = (VENUE_IDS as string[]).includes(sp.venue ?? "")
    ? (sp.venue as VenueId)
    : "kspodome";
  const info = datasetInfo("realistic");
  const source: SourceMeta = {
    key: info.key,
    dataset: info.nameKo,
    provider: info.provider,
    url: info.url,
    fetchedAt: "2025-03-24",
    mode: "file",
  };
  return (
    <>
      <PageTitle title={t("title")} intro={t("intro")} />
      <Card>
        <SeatExplorer initialVenue={initial} venues={VENUE_IDS} />
        <SourceBadge sources={[source]} />
      </Card>
    </>
  );
}
