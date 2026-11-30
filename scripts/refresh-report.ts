/**
 * 저장본 갱신 비교(D-078) — 갱신 전 백업 폴더와 data/processed 를 파일마다 비교해 fetchedAt·건수·최신 날짜 변화와 유지/교체 판정을 표로 만든다.
 * 판정(덮어쓰기 조건): live 스냅샷(note 에 '실시간 API 스냅샷') · 건수 0 아님 · 항목 키 집합이 기존과 같음 · 건수 30% 이상 감소면 '확인 필요'. 조건에 안 맞으면 '되돌림' 으로 적고 파일을 백업본으로 되돌린다(--apply).
 * 사용: npx tsx scripts/refresh-report.ts <backupDir> [--apply] [--protected=a.json,b.json]
 */
import { copyFileSync, existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const backup = process.argv[2];
const apply = process.argv.includes("--apply");
const protectedList = new Set((process.argv.find((a) => a.startsWith("--protected="))?.slice(12) ?? "").split(",").filter(Boolean));
type Env = { fetchedAt?: string; note?: string; via?: string; items?: Record<string, unknown>[] };
const read = (p: string): Env | null => { try { const j = JSON.parse(readFileSync(p, "utf8")); return Array.isArray(j) ? { items: j } : j; } catch { return null; } };
const latest = (items: Record<string, unknown>[] = []) => {
  let best = "";
  for (const it of items) for (const k of ["date", "startDate", "foundDate", "start", "end", "ts"]) { const v = it[k]; if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) && v.slice(0, 4) !== "9999" && v.slice(0, 10) > best) best = v.slice(0, 10); }
  return best || "—";
};
const keySet = (items: Record<string, unknown>[] = []) => [...new Set(items.slice(0, 200).flatMap((i) => Object.keys(i)))].sort().join(",");
const rows: string[] = [];
let replaced = 0, kept = 0, reverted = 0, protectedN = 0;
for (const f of readdirSync("data/processed").filter((x) => x.endsWith(".json")).sort()) {
  const cur = path.join("data/processed", f), old = path.join(backup, f);
  if (!existsSync(old)) continue;
  const same = readFileSync(cur, "utf8") === readFileSync(old, "utf8");
  if (protectedList.has(f)) { protectedN++; if (!same && apply) copyFileSync(old, cur); rows.push(`| ${f} | 보호 | ${same ? "그대로" : "**바뀌어 되돌림**"} | | | |`); continue; }
  if (same) { kept++; rows.push(`| ${f} | 유지 | 변화 없음 | | | |`); continue; }
  if (f.startsWith("_")) { replaced++; rows.push(`| ${f} | 교체(진단) | 검증에 쓰이지 않는 진단 파일(gen-docs 입력) — 조건 검사 대상 아님 | | | |`); continue; }
  const a = read(old), b = read(cur);
  const na = a?.items?.length ?? 0, nb = b?.items?.length ?? 0;
  const reasons: string[] = [];
  if (!b || !nb) reasons.push("건수 0");
  if (b && !/실시간 API 스냅샷|odcloud/.test(`${b.note ?? ""} ${b.via ?? ""}`) && f !== "_quality-file.json") reasons.push("live 스냅샷 아님");
  if (a?.items?.length && b?.items?.length && keySet(a.items) !== keySet(b.items)) reasons.push(`항목 키 달라짐(${keySet(a.items)} → ${keySet(b.items)})`);
  const drop = na ? (na - nb) / na : 0;
  const warn = drop >= 0.3 ? `건수 ${Math.round(drop * 100)}% 감소 — 원인 확인` : "";
  const decision = reasons.length ? "되돌림" : "교체";
  if (decision === "되돌림") { reverted++; if (apply) copyFileSync(old, cur); } else replaced++;
  rows.push(`| ${f} | ${decision} | ${(a?.fetchedAt ?? "—").slice(0, 10)} → ${(b?.fetchedAt ?? "—").slice(0, 10)} | ${na} → ${nb}${warn ? ` (${warn})` : ""} | ${latest(a?.items)} → ${latest(b?.items)} | ${reasons.join("; ") || (warn ? "조건 충족, 감소 원인은 본문에 기록" : "조건 충족")} |`);
}
console.log("| 파일 | 판정 | fetchedAt 전 → 후 | 건수 전 → 후 | 최신 날짜 전 → 후 | 이유 |");
console.log("|---|---|---|---|---|---|");
for (const r of rows) console.log(r);
console.log(`\n교체 ${replaced} · 유지(변화 없음) ${kept} · 되돌림 ${reverted} · 보호 ${protectedN}`);
