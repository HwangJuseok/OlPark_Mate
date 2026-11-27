/**
 * 올림픽공원 공연장 실감형 콘텐츠(data.go.kr 15127487, odcloud 자동변환 API) 실제 응답 확인 — 키 값은 출력하지 않음
 * 사용: npx tsx --env-file=.env scripts/probe-realistic.ts
 */
import { fetchOdcloudAll, resolveOdcloud } from "../lib/data/odcloudSpec";

async function main() {
  const spec = await resolveOdcloud("15127487");
  console.log("spec:", JSON.stringify(spec));
  const key = process.env.DATA_GO_KR_KEY;
  if (!key) throw new Error("DATA_GO_KR_KEY 없음");
  const { rows, total } = await fetchOdcloudAll("15127487", key);
  console.log("totalCount:", total);
  console.log("rows:", rows.length);
  console.log("fields:", Object.keys(rows[0] ?? {}).join(" | "));
  for (const r of rows) console.log(JSON.stringify(r));
}
main().catch((e) => {
  console.error("error:", String(e).replace(process.env.DATA_GO_KR_KEY ?? "@@", "<KEY>"));
  process.exit(1);
});
