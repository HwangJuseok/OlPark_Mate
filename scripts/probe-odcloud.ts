/**
 * data.go.kr 파일데이터 자동변환 API(odcloud) 점검 — Swagger 에서 최신 uddi 를 찾고 1페이지 호출해 필드 확인.
 * 키는 출력하지 않는다. 결과: data/processed/_odcloud-probe.json (키 없음)
 * 사용: npx tsx --env-file=.env scripts/probe-odcloud.ts
 */
import { writeFileSync } from "node:fs";
import { ODCLOUD_DATASETS, resolveOdcloud } from "../lib/data/odcloudSpec";
import { redact } from "./lib/redact";

async function main() {
  const key = process.env.DATA_GO_KR_KEY ?? "";
  const out: Record<string, unknown> = {};
  for (const [name, pk] of Object.entries(ODCLOUD_DATASETS)) {
    try {
      const spec = await resolveOdcloud(pk);
      const u = `https://api.odcloud.kr/api/${pk}/v1/${spec.uddi}?page=1&perPage=2&serviceKey=${encodeURIComponent(key)}`;
      const r = await fetch(u, { signal: AbortSignal.timeout(20000) });
      const t = await r.text();
      let j: { totalCount?: number; data?: Record<string, unknown>[] } = {};
      try {
        j = JSON.parse(t);
      } catch {
        /* non-json */
      }
      out[name] = { pk, uddi: spec.uddi, version: spec.summary, versions: spec.versions, status: r.status, totalCount: j.totalCount, fields: Object.keys(j.data?.[0] ?? {}), sample: j.data?.[0] ?? redact(t).slice(0, 300) };
      console.log(name, r.status, j.totalCount, Object.keys(j.data?.[0] ?? {}).join(","));
    } catch (e) {
      out[name] = { pk, error: e instanceof Error ? e.message : String(e) };
      console.log(name, "ERR", e instanceof Error ? e.message : e);
    }
  }
  writeFileSync("data/processed/_odcloud-probe.json", redact(JSON.stringify(out, null, 1)));
}
void main();
