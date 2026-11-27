import { createAdapter } from "../adapter";
import { fetchKcisaPage, type KcisaRecord } from "../kcisa";
import { datasetInfo } from "../registry";
import type { RentalItem } from "../types";
import { inferVenue } from "../venues";

/**
 * 올림픽공원 대관정보 — api.kcisa.kr/openapi/service/rest/meta12/getKSCD0803 (KCISA_KEY_RENTALS)
 * 실제 호출 확인: totalCount 717. 값이 있는 필드는 title(행사명)·spatial(장소)·url 뿐이며
 * **temporalCoverage 등 날짜 필드는 전부 비어 있음** → 날짜별 캘린더에는 쓰지 않고, 제목의 연도·장소별 대관 이력으로만 사용.
 */
export const rentals = createAdapter<KcisaRecord[], RentalItem>({
  key: "rentals",
  ttl: 86400,
  fetchLive: async () => (await fetchKcisaPage("rentals", datasetInfo("rentals").endpoint!, { numOfRows: 1000, revalidate: 86400 })).items,
  normalize: (raw) =>
    raw
      .filter((r) => r.title)
      .map((r, i): RentalItem => {
        const year = Number(r.title!.match(/^(20\d{2})/)?.[1]) || undefined;
        return { id: `rental-${i}`, title: r.title!.trim(), venue: (inferVenue(r.spatial) ?? inferVenue(r.title))?.id, year };
      }),
});
