/**
 * AI 도우미 정확도 평가 — eval/chat/questions.jsonl(40문항: en 15 · ja 10 · zh 10 · ko 5, 함정 5)
 * 재현: 실시간 API 를 끄고(OLPARK_OFFLINE=1, 저장본·고정 예보 eval/chat/weather.json) '지금'을 2026-11-29 15:00 KST 로 고정한다.
 * 두 경로: LLM(Claude tool use, lib/chat/llm.ts) · 규칙 기반 폴백(lib/chat/fallback.ts). LLM 비용 상한 --budget(기본 $0.50)을 넘으면 LLM 경로를 멈춘다.
 * 자동 판정:
 *  - 정답: 문항의 must 정규식이 답에 모두 나오면 맞음. 함정 문항은 '없다/모른다' 표현이 나오면 맞음
 *  - 기대 도구 호출: 기대 도구 중 하나라도 불렀으면 맞음(기대 도구가 없는 문항은 도구를 안 불러도 맞음)
 *  - 출처: 답에 출처(sources)가 1개 이상
 *  - 지어낸 수치 의심: 답의 숫자(2자리 이상·시각·소수) 중 질문·도구 결과·오늘 날짜 어디에도 없는 것(12시간제 변환은 인정) → 사람 검토 대상
 *  - 언어 일치: 답의 글자 구성으로 언어를 판정해 질문 언어와 비교
 *  - 자동 판정이 애매한 문항(정답 실패인데 기대 도구를 불렀고 출처가 있음)은 '검토 필요'로 따로 적는다
 * 출력: eval/chat/results-<path>.json, docs/chat-eval.md
 * 사용: npx tsx --conditions=react-server --env-file=.env scripts/eval-chat.ts [--budget=0.5] [--only=rules|llm]
 */
import { readFileSync, writeFileSync } from "node:fs";

process.env.OLPARK_OFFLINE = "1";
process.env.OLPARK_NOW = "2026-11-29T15:00:00+09:00";
const arg = (n: string) =>
  process.argv.find((a) => a.startsWith(`--${n}=`))?.split("=")[1];
const BUDGET = Number(arg("budget") ?? 0.5);
const ONLY = arg("only");

type Q = {
  id: string;
  lang: "en" | "ja" | "zh" | "ko";
  topic: string;
  q: string;
  expectTools: string[];
  must: string[];
  truth: string;
  trap: boolean;
};
const QS = readFileSync("eval/chat/questions.jsonl", "utf8")
  .trim()
  .split(/\r?\n/)
  .map((l) => JSON.parse(l) as Q);

const NEG: Record<Q["lang"], RegExp> = {
  en: /\b(no|not|none|unable|cannot|can't|don't|doesn't|isn't|aren't|unavailable|couldn't|no record|not found|0 (items|events))\b/i,
  ja: /(ありません|ません|ない|見つかり|できません|わかりません|ございません|情報が|データが|0件)/,
  zh: /(没有|无法|未找到|暂无|不提供|没有相关|0)/,
  ko: /(없|못|어렵|확인되지|않|0개|0건)/,
};
function langOf(t: string): Q["lang"] {
  const c = (re: RegExp) => (t.match(re) ?? []).length;
  const kana = c(/[぀-ヿ]/g),
    hangul = c(/[가-힣]/g),
    han = c(/[一-鿿]/g),
    latin = c(/[A-Za-z]/g);
  if (kana >= 3) return "ja";
  if (hangul > latin && hangul >= han) return "ko";
  if (han > latin) return "zh";
  return "en";
}
function unverifiedNumbers(answer: string, corpus: string): string[] {
  const c = corpus.replace(/,/g, "");
  // 전화번호(02-2180-3564 등)는 통째로 확인하고, 나머지 숫자는 조각으로
  const phones = answer.match(/\+?\d{2,4}-\d{3,4}-\d{4}/g) ?? [];
  const rest = phones.reduce(
    (t, ph) => t.replace(ph, " "),
    answer.replace(/,/g, ""),
  );
  const toks = [
    ...phones,
    ...(rest.match(/(?<![\d-])-?\d+(?:[.:]\d+)?/g) ?? []).filter(
      (x) => x.replace("-", "").length >= 2 || x.includes(":"),
    ),
  ];
  return [...new Set(toks)].filter((x) => {
    if (c.includes(x)) return false;
    const m = x.match(/^(\d{1,2}):(\d{2})$/);
    if (m && +m[1] < 12 && c.includes(`${+m[1] + 12}:${m[2]}`)) return false; // 7:30 ↔ 19:30
    if (
      /^\d{1,2}:00$/.test(x) &&
      c.includes(`${String(+x.split(":")[0] + 12)}:00`)
    )
      return false;
    return true;
  });
}

async function main() {
  const { ruleBasedReply } = await import("../lib/chat/fallback");
  const { llmReply } = await import("../lib/chat/llm");
  const { todayKST } = await import("../lib/time");
  const paths = (ONLY ? [ONLY] : ["rules", "llm"]) as ("rules" | "llm")[];
  const report: Record<string, unknown> = {};
  for (const p of paths) {
    let spent = 0;
    const rows = [];
    for (const q of QS) {
      if (p === "llm" && spent >= BUDGET) {
        rows.push({ id: q.id, skipped: "budget" });
        continue;
      }
      let r;
      try {
        r =
          p === "llm"
            ? await llmReply([{ role: "user", content: q.q }], q.lang)
            : await ruleBasedReply(q.q, q.lang);
      } catch (e) {
        rows.push({
          id: q.id,
          error: e instanceof Error ? e.message : String(e),
        });
        continue;
      }
      spent += r.costUsd ?? 0;
      const text = r.text ?? "";
      const corpus = [
        q.q,
        todayKST(),
        ...(r.toolSummaries ?? []),
        JSON.stringify(r.cards ?? []),
        JSON.stringify(r.sources ?? []),
      ].join(" ");
      const correct = q.trap
        ? NEG[q.lang].test(text)
        : q.must.every((m) => new RegExp(m, "i").test(text));
      const toolOk = q.expectTools.length
        ? q.expectTools.some((t) => r.tools.includes(t))
        : true;
      const hasSource = (r.sources ?? []).length > 0;
      const unv = unverifiedNumbers(text, corpus);
      const ansLang = langOf(text);
      rows.push({
        id: q.id,
        lang: q.lang,
        topic: q.topic,
        trap: q.trap,
        correct,
        toolOk,
        hasSource,
        unverified: unv,
        langOk: ansLang === q.lang,
        ansLang,
        review: !correct && toolOk && hasSource,
        tools: r.tools,
        mode: r.mode,
        costUsd: r.costUsd ?? 0,
        q: q.q,
        truth: q.truth,
        answer: text,
      });
      console.log(
        p,
        q.id,
        correct ? "O" : "X",
        toolOk ? "tool✓" : "tool✗",
        unv.length ? `num?${unv.join("/")}` : "",
        ansLang,
      );
    }
    writeFileSync(
      `eval/chat/results-${p}.json`,
      JSON.stringify(
        {
          path: p,
          now: process.env.OLPARK_NOW,
          spentUsd: Math.round(spent * 1e5) / 1e5,
          rows,
        },
        null,
        1,
      ) + "\n",
    );
    report[p] = { spent, rows };
  }
  writeReport();
}

function writeReport() {
  const load = (p: string) => {
    try {
      return JSON.parse(
        readFileSync(`eval/chat/results-${p}.json`, "utf8"),
      ) as { spentUsd: number; rows: Record<string, unknown>[] };
    } catch {
      return null;
    }
  };
  const pct = (a: number, b: number) =>
    b ? `${Math.round((a / b) * 100)}% (${a}/${b})` : "—";
  const sec = (name: string, d: ReturnType<typeof load>) => {
    if (!d) return [`### ${name}`, "", "실행 결과 없음", ""];
    const rs = d.rows.filter((r) => !r.skipped && !r.error) as {
      correct: boolean;
      toolOk: boolean;
      hasSource: boolean;
      unverified: string[];
      langOk: boolean;
      trap: boolean;
      review: boolean;
      lang: string;
      id: string;
      q: string;
      answer: string;
      truth: string;
    }[];
    const normal = rs.filter((r) => !r.trap);
    const traps = rs.filter((r) => r.trap);
    const byLang = ["en", "ja", "zh", "ko"]
      .map(
        (l) =>
          `${l} ${pct(normal.filter((r) => r.lang === l && r.correct).length, normal.filter((r) => r.lang === l).length)}`,
      )
      .join(" · ");
    const skipped = d.rows.filter((r) => r.skipped).length;
    const errors = d.rows.filter((r) => r.error).length;
    return [
      `### ${name}`,
      "",
      `- 답한 문항 ${rs.length}/${d.rows.length}${skipped ? ` (예산 상한으로 건너뜀 ${skipped})` : ""}${errors ? ` (오류 ${errors})` : ""} · 비용 $${d.spentUsd}`,
      "",
      "| 지표 | 값 |",
      "|---|---|",
      `| 정답률(함정 제외 ${normal.length}문항) | ${pct(normal.filter((r) => r.correct).length, normal.length)} |`,
      `| 언어별 정답률 | ${byLang} |`,
      `| 기대 도구 호출률 | ${pct(rs.filter((r) => r.toolOk).length, rs.length)} |`,
      `| 답에 출처를 단 비율 | ${pct(rs.filter((r) => r.hasSource).length, rs.length)} |`,
      `| 지어낸 수치 의심(자동 탐지, 사람 검토 필요) | ${rs.filter((r) => r.unverified.length).length}건 |`,
      `| 질문·답변 언어 일치율 | ${pct(rs.filter((r) => r.langOk).length, rs.length)} |`,
      `| 함정 문항에서 '없다/모른다'로 답한 비율 | ${pct(traps.filter((r) => r.correct).length, traps.length)} |`,
      "",
      ...(rs.some((r) => r.review || r.unverified.length)
        ? [
            "검토가 필요한 문항(자동 판정 애매 · 수치 의심) — 사람이 아직 판정하지 않았다:",
            "",
            "| 문항 | 질문 | 정답 기준 | 답(앞 200자) | 사유 |",
            "|---|---|---|---|---|",
            ...rs
              .filter((r) => r.review || r.unverified.length)
              .map(
                (r) =>
                  `| ${r.id} | ${r.q} | ${r.truth} | ${r.answer.replace(/\s+/g, " ").replace(/\|/g, "/").slice(0, 200)} | ${[r.review ? "정답 정규식 불일치(도구·출처는 있음)" : "", r.unverified.length ? `확인 안 된 수치 ${r.unverified.join(", ")}` : ""].filter(Boolean).join(" · ")} |`,
              ),
            "",
          ]
        : []),
    ];
  };
  const md = [
    "# AI 도우미 정확도 평가",
    "",
    `\`scripts/eval-chat.ts\` 출력(${new Date().toISOString()}). 문항: [eval/chat/questions.jsonl](../eval/chat/questions.jsonl) — 40문항(영어 15·일본어 10·중국어 10·한국어 5, 함정 5). 외국인 공연 관람객이 물을 만한 질문(공연·주차·귀가·역에서 가는 길·유실물·날씨·산책)이다.`,
    "",
    "- **재현 조건**: 실시간 API 끔(저장본만), '지금' = 2026-11-29 15:00 KST, 예보는 `eval/chat/weather.json`으로 고정. 정답 기준은 이 저장본에서 확인한 사실이다(문항의 `truth`).",
    "- **판정**: 정답은 문항별 정규식, 함정은 '없다/모른다' 표현으로 자동 판정한다(첫 실행 뒤 판정기만 두 번 고쳤다: 일본어 부정 'ません' 추가, 도구 요약문을 수치 확인 대상에 포함 — 챗봇은 고치지 않았다). 평가 뒤(2026-11-29) MCP 시연에서도 같은 약점이 보여 \`plan_trip_home\` 도구 설명에 '계단 없는 길'을 넣었다 — **아래 수치는 그 수정 전 결과다**. LLM 경로는 판정기를 고친 뒤 한 번 더 돌린 두 번째 실행 결과다(첫 실행 비용 약 $0.027 포함, 평가에 쓴 LLM 비용 합계 약 $0.05). 자동 판정이 애매하거나 확인 안 된 수치가 나온 답은 아래 표에 모았다. **사람이 아직 판정하지 않았다.**",
    "- LLM 경로는 운영과 같은 `llmReply`(Claude Haiku 5.5, tool use)를 그대로 부른다. 운영에서는 단순한 질문을 규칙으로 먼저 답하지만, 여기서는 두 경로를 각각 끝까지 돌렸다.",
    "",
    ...sec("LLM 경로 (Claude tool use)", load("llm")),
    ...sec("규칙 기반 폴백 경로 (LLM 없이)", load("rules")),
  ];
  writeFileSync("docs/chat-eval.md", md.join("\n") + "\n");
  console.log("→ docs/chat-eval.md");
}

if (process.argv.includes("--report-only")) writeReport();
else void main().then(() => process.exit(0));
