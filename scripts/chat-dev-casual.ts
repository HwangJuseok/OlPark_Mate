/**
 * 개발용 구어체 점검(평가 아님) — eval/chat/dev-casual/questions.jsonl 30문항(구어체·오타·속어, 4개 언어)을
 * 배포와 같은 라우팅(lib/chat/routing.ts → 규칙 또는 LLM)으로 한 번씩 돌려, 부른 도구·경로·답 앞부분을 그대로 적는다.
 * 정답 판정은 하지 않는다(기대 도구를 불렀는지만 표시). holdout 평가와 별개이며 README 결과 표에 넣지 않는다.
 * 조건: 저장본만(OLPARK_OFFLINE=1), '지금' 2026-11-29 15:00 KST. 맥락(위치·내 공연)은 넣지 않는다.
 * 사용: npx tsx --conditions=react-server --env-file=.env scripts/chat-dev-casual.ts --label=before
 *   → eval/chat/dev-casual/results-<label>.json, docs/chat-dev-casual.md 의 해당 절을 다시 쓴다
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";

process.env.OLPARK_OFFLINE = "1";
process.env.OLPARK_NOW = "2026-11-29T15:00:00+09:00";

const label = process.argv.find((a) => a.startsWith("--label="))?.split("=")[1] ?? "run";
type Q = { id: string; lang: "ko" | "en" | "ja" | "zh"; q: string; expect: string[] };
const QS = readFileSync("eval/chat/dev-casual/questions.jsonl", "utf8").trim().split(/\r?\n/).map((l) => JSON.parse(l) as Q);

async function main() {
  const { routeFor } = await import("../lib/chat/routing");
  const { ruleBasedReply } = await import("../lib/chat/fallback");
  const { llmReply } = await import("../lib/chat/llm");
  type Row = { id: string; lang: string; q: string; path: string; mode: string; tools: string[]; toolOk: boolean; answer: string };
  const rows: Row[] = [];
  for (const q of QS) {
    const path = routeFor(q.q, true);
    let r;
    try {
      r = path === "llm" && process.env.ANTHROPIC_API_KEY ? await llmReply([{ role: "user", content: q.q }], q.lang) : await ruleBasedReply(q.q, q.lang);
    } catch (e) {
      r = { text: `(오류) ${String(e).slice(0, 80)}`, tools: [] as string[], mode: "error" };
    }
    const toolOk = q.expect.some((t) => r.tools.includes(t));
    rows.push({ id: q.id, lang: q.lang, q: q.q, path, mode: r.mode, tools: r.tools, toolOk, answer: r.text.replace(/\s+/g, " ").slice(0, 160) });
    console.log(q.id, path, toolOk ? "tool✓" : "tool✗", r.tools.join(","));
  }
  writeFileSync(`eval/chat/dev-casual/results-${label}.json`, JSON.stringify({ label, at: new Date().toISOString(), rows }, null, 1) + "\n");
  // 문서: 전·후 결과 파일이 있으면 둘 다 표로
  const load = (l: string) => (existsSync(`eval/chat/dev-casual/results-${l}.json`) ? (JSON.parse(readFileSync(`eval/chat/dev-casual/results-${l}.json`, "utf8")) as { at: string; rows: typeof rows }) : null);
  const sec = (title: string, d: ReturnType<typeof load>) =>
    d
      ? [
          `## ${title} (${d.at})`,
          "",
          `기대 도구를 부른 문항: ${d.rows.filter((r) => r.toolOk).length}/${d.rows.length}`,
          "",
          "| 문항 | 질문 | 경로 | 부른 도구 | 기대 도구 | 답(앞 160자) |",
          "|---|---|---|---|---|---|",
          ...d.rows.map((r) => `| ${r.id} | ${r.q} | ${r.path} | ${r.tools.join(", ") || "—"} | ${r.toolOk ? "✓" : "✗"} | ${r.answer.replace(/\|/g, "/")} |`),
          "",
        ]
      : [];
  const md = [
    "# AI 도우미 구어체 점검 세트 — 개발용 점검, 평가 아님",
    "",
    "구어체·오타·속어 질문 30개(한 10 · 영 8 · 일 6 · 중 6, [eval/chat/dev-casual/questions.jsonl](../eval/chat/dev-casual/questions.jsonl))를 배포와 같은 라우팅으로 한 번씩 돌린 기록이다. **개발용 점검이며 평가가 아니다** — 문항은 개발 쪽에서 썼고, 정답 판정 없이 기대 도구를 불렀는지만 표시한다. holdout 평가와 별개이며 README 결과 표의 평가 수치에 넣지 않는다.",
    "",
    "- 조건: 저장본만, '지금' 2026-11-29(일) 15:00 KST, 맥락(위치·내 공연) 없음. 스크립트 `scripts/chat-dev-casual.ts`.",
    "",
    ...sec("개선 전", load("before")),
    ...sec("개선 후", load("after")),
  ];
  writeFileSync("docs/chat-dev-casual.md", md.join("\n"));
  console.log("→ docs/chat-dev-casual.md");
}
main();
