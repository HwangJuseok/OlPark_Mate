/**
 * 배포 MCP 골든 — 3개 도구를 배포 서버에서 호출해 저장(E-1). 사용: npx tsx scripts/mcp-golden.ts [--check] [--force]
 *
 * 비교 규칙(F-19, D-082):
 *  - 출처 줄의 상태 표시 [live]/[file]/[fixture] 는 **정규화해서 비교한다**([mode] 로 바꾼 뒤 글자 비교).
 *    배포 인스턴스가 막 떴을 때는 저장본을 먼저 주고([file]) 뒤에서 실시간으로 바뀌므로([live]), 같은 내용인데도 호출마다 이 표시만 달라졌다
 *    (D-081 동결 뒤 확인). 본문·출처 이름·순서는 그대로 글자 비교한다. 저장 파일에는 받은 그대로(정규화 전) 둔다.
 *  - get_station_access 는 역→공연장 저장본(비공개, 환경 변수 VENUE_ACCESS_B64)에 따라 달라진다. 저장본이 2026-12-01 판(공연장마다 5개 역)으로
 *    바뀌기 전의 배포는 역이 적게 나온다 → 그때는 실패로 치지 않고 "배포 저장본이 예전 판"이라고 알린다(환경 변수를 바꾼 뒤 다시 돌리면 글자 비교).
 *  - MCP_URL 로 대상을 바꿀 수 있다(로컬 서버에서 기대 응답을 만들 때: MCP_URL=http://localhost:3101/api/mcp … --only=get_station_access --force).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
const OUT = "eval/golden/mcp-deployed.json";
const URL_ = process.env.MCP_URL ?? "https://opmate.vercel.app/api/mcp";
const ONLY = process.argv.find((a) => a.startsWith("--only="))?.split("=")[1];
const CALLS: [string, Record<string, unknown>][] = [
  ["get_station_access", { venue: "olympichall", lang: "ja" }],
  ["get_events", { date_from: "2026-11-30", date_to: "2026-11-30", lang: "en" }],
  ["get_ops_forecast", { date: "2026-11-30", lang: "en" }],
];
/** 출처 줄의 상태 표시만 가린다 */
export const normalizeMode = (s: string) => s.replace(/\[(live|file|fixture)\]/g, "[mode]");
/** 2026-12-01 판 저장본에만 있는 역(올림픽홀 기준 4·5번째) — 응답에 없으면 배포 저장본이 예전 판이다 */
const NEW_SNAPSHOT_MARK = /夢村土城駅|遁村五輪駅/;

async function main() {
  const mcp = new Client({ name: "olpark-golden", version: "1.0.0" });
  await mcp.connect(new StreamableHTTPClientTransport(new URL(URL_)));
  const out: Record<string, string> = {};
  for (const [n, a] of CALLS.filter(([n]) => !ONLY || n === ONLY)) {
    const r = await mcp.callTool({ name: n, arguments: a });
    out[`${n} ${JSON.stringify(a)}`] = (r.content as { type: string; text?: string }[]).filter((c) => c.type === "text").map((c) => c.text).join("\n");
  }
  await mcp.close();
  if (process.argv.includes("--check")) {
    const saved = JSON.parse(readFileSync(OUT, "utf8")) as Record<string, string>;
    const keys = Object.keys(out);
    const diff = keys.filter((k) => normalizeMode(saved[k] ?? "") !== normalizeMode(out[k]));
    // 역→공연장 저장본이 예전 판인 배포: 그 호출만 따로 알리고 실패로 치지 않는다
    const stale = diff.filter((k) => k.startsWith("get_station_access") && NEW_SNAPSHOT_MARK.test(saved[k] ?? "") && !NEW_SNAPSHOT_MARK.test(out[k]));
    const real = diff.filter((k) => !stale.includes(k));
    const modeOnly = keys.filter((k) => !diff.includes(k) && saved[k] !== out[k]);
    if (modeOnly.length) console.log(`상태 표시([live]/[file])만 다른 응답 ${modeOnly.length}건 — 정규화해 같음으로 본다`);
    for (const k of stale) console.log(`보류: ${k} — 배포의 역→공연장 저장본이 예전 판이다(역 수가 적음). 환경 변수 VENUE_ACCESS_B64 를 새 값으로 바꾸고 다시 배포한 뒤 재확인`);
    if (real.length) {
      console.error("배포 MCP 응답이 골든과 다름:", real);
      for (const k of real) console.error(`--- ${k}\n저장: ${saved[k]}\n지금: ${out[k]}`);
      process.exit(1);
    }
    console.log(`배포 MCP 응답 ${keys.length - stale.length}/${keys.length}건 골든과 같음(상태 표시 정규화 비교)${stale.length ? ` · 보류 ${stale.length}건(저장본 교체 전)` : ""}`);
    return;
  }
  mkdirSync("eval/golden", { recursive: true });
  if (existsSync(OUT) && !process.argv.includes("--force")) throw new Error(`${OUT} 있음 — --force`);
  // --only 로 일부만 받았으면 나머지는 저장된 값을 그대로 둔다
  const prev = existsSync(OUT) ? (JSON.parse(readFileSync(OUT, "utf8")) as Record<string, string>) : {};
  const merged = Object.fromEntries(CALLS.map(([n, a]) => `${n} ${JSON.stringify(a)}`).map((k) => [k, out[k] ?? prev[k]]));
  writeFileSync(OUT, JSON.stringify(merged, null, 1) + "\n");
  console.log("→", OUT, ONLY ? `(${ONLY} 만 갱신)` : "");
}
void main().then(() => process.exit(process.exitCode ?? 0));
