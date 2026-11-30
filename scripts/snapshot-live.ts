/**
 * live 로 받은 실시간 API 데이터를 data/processed/<key>.json 스냅샷으로 저장 → 장애 시 fixture 대신 '마지막 실데이터'로 폴백.
 * (Vercel 런타임은 파일 쓰기 불가 → 배포 전/월간 워크플로에서 실행)
 * 사용: npx tsx --conditions=react-server --env-file=.env scripts/snapshot-live.ts [key ...]   (예: perf kopis)
 */
import { writeFileSync } from "node:fs";
import { getStatuses } from "../lib/data/adapter";
import { adapters } from "../lib/data/index";
import { DATASET_MAP } from "../lib/data/registry";

// 파일(odcloud/CSV)·스크립트 수집 대상은 제외 (process-raw / fetch-linked 가 담당)
const SKIP = new Set(["linked", "inout", "inout2025", "parkingLive", "ecoPhotos", "parkingCongestion", "eventsEn", "faq", "lawn", "skatingEvents", "sportsEvents", "poolCourses", "sportsCourses", "bundangCourses", "ilsanCourses", "monthlyParking", "hotNews"]);

async function main() {
  const only = process.argv.slice(2);
  for (const [key, a] of Object.entries(adapters)) {
    if (SKIP.has(key) || (only.length && !only.includes(key))) continue;
    const info = DATASET_MAP[key];
    if (info?.auth !== "kcisa" && !only.includes(key)) continue; // KCISA 외(KOPIS 등)는 이름을 지정했을 때만
    for (let attempt = 0; attempt < 3; attempt++) {
      const ds = await a.loadFresh(); // background 모드 어댑터도 저장본이 아닌 실시간으로
      if (ds.source.mode === "live" && ds.items.length) {
        writeFileSync(
          `data/processed/${key}.json`,
          JSON.stringify({ source: { ...ds.source, mode: "file" }, fetchedAt: ds.source.fetchedAt, note: `실시간 API 스냅샷(${ds.source.fetchedAt.slice(0, 10)}) — 장애 시 폴백용`, ...(a.snapshotMeta ? { meta: a.snapshotMeta() } : {}), items: ds.items })
        );
        console.log(`${key.padEnd(14)} snapshot ${ds.items.length}`);
        break;
      }
      const st = getStatuses().find((x) => x.key === key);
      console.log(`${key.padEnd(14)} not live (${st?.liveError ?? ds.source.mode}) attempt ${attempt + 1}`);
      if (!st || st.errorKind !== "no-response") break;
      await new Promise((r) => setTimeout(r, 8000));
    }
  }
}
void main();
