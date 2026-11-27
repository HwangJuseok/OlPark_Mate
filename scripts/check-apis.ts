/**
 * 데이터셋별 실제 호출 점검 → data/processed/_api-status.json (키 값 없음)
 * 앱과 같은 어댑터 코드를 그대로 사용한다(react-server 조건으로 server-only 모듈 로드).
 * 사용: npx tsx --conditions=react-server --env-file=.env scripts/check-apis.ts
 */
import { existsSync, writeFileSync } from "node:fs";
import { getStatuses } from "../lib/data/adapter";
import { adapters } from "../lib/data/index";
import { kcisaKeySource } from "../lib/data/keys";
import { DATASETS } from "../lib/data/registry";
import { redact } from "./lib/redact";

const LABEL: Record<string, string> = {
  live: "live",
  "no-key": "키 없음",
  "key-error": "키오류",
  "no-response": "응답없음",
  maintenance: "점검중",
  "rate-limit": "호출제한",
  "bad-response": "응답 형식 이상",
  other: "오류",
};

/** 항목들에서 가장 최근 날짜 */
function latestDate(items: unknown[]): string | null {
  let best = "";
  for (const it of items.slice(0, 5000) as Record<string, unknown>[]) {
    for (const k of ["date", "startDate", "foundDate", "start", "ts"]) {
      const v = it?.[k];
      if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) && v.slice(0, 10) > best && v.slice(0, 4) !== "9999") best = v.slice(0, 10);
    }
    if (typeof it?.year === "number" && typeof it?.month === "number") {
      const d = `${it.year}-${String(it.month).padStart(2, "0")}-01`;
      if (d > best) best = d;
    }
  }
  return best || null;
}

async function main() {
  const out: Record<string, unknown> = {};
  for (const info of DATASETS) {
    const a = adapters[info.key as keyof typeof adapters];
    if (!a) {
      const staticFile = info.key === "realistic" ? existsSync("public/models/kspodome.glb") : false;
      out[info.key] = { status: staticFile ? "file" : info.tier === "X" ? "보조(별도 점검)" : "어댑터 없음", auth: info.auth ?? null, count: staticFile ? 1 : 0 };
      continue;
    }
    const t0 = Date.now();
    const ds = await a.load().catch((e) => ({ items: [], source: { mode: "none", note: String(e) } }) as never);
    const st = getStatuses().find((x) => x.key === info.key);
    const hasLive = "fetchLive" in a ? true : undefined;
    let status: string;
    if (ds.source?.mode === "live") status = "live";
    else if (st?.errorKind) status = LABEL[st.errorKind] ?? "오류";
    else status = ds.source?.mode ?? "none";
    out[info.key] = {
      status,
      fallback: ds.source?.mode !== "live" ? ds.source?.mode : undefined,
      count: ds.items?.length ?? 0,
      latest: latestDate(ds.items ?? []),
      error: st?.liveError ? redact(st.liveError) : undefined,
      ms: Date.now() - t0,
      auth: info.auth ?? null,
      keySource: info.auth === "kcisa" ? kcisaKeySource(info.key) : undefined,
      hasLive,
    };
    console.log(info.key.padEnd(18), String(status).padEnd(10), ds.items?.length ?? 0, st?.liveError ? redact(st.liveError) : "");
  }
  writeFileSync("data/processed/_api-status.json", redact(JSON.stringify({ checkedAt: new Date().toISOString(), datasets: out }, null, 1)));
}
void main();
