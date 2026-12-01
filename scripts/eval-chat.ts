/**
 * AI 도우미 정확도 평가 — eval/chat/questions.jsonl(40문항: en 15 · ja 10 · zh 10 · ko 5, 함정 5)
 * 재현: 실시간 API 를 끄고(OLPARK_OFFLINE=1, 저장본·고정 예보 eval/chat/weather.json) '지금'을 2026-11-29 15:00 KST 로 고정한다.
 * 세 경로: LLM(Claude tool use, lib/chat/llm.ts) · 규칙 기반(lib/chat/fallback.ts) · 실제 배포 라우팅(/api/chat 과 같은 lib/chat/routing.ts 로 고르고,
 *   규칙이 확신하지 못하면(uncertain) LLM 으로 넘김 — 키·예산이 있는 배포 상태). LLM 비용 상한 --budget(기본 $0.50)을 넘으면 LLM 호출을 멈춘다.
 * 자동 판정:
 *  - 정답: 문항의 must 정규식이 답에 모두 나오면 맞음. 함정 문항은 '없다/모른다' 표현이 나오면 맞음
 *  - 기대 도구 호출: 기대 도구 중 하나라도 불렀으면 맞음(기대 도구가 없는 문항은 도구를 안 불러도 맞음)
 *  - 출처: 답에 출처(sources)가 1개 이상
 *  - 지어낸 수치 의심: 답의 숫자(2자리 이상·시각·소수) 중 질문·도구 결과·오늘 날짜 어디에도 없는 것(12시간제 변환은 인정) → 사람 검토 대상
 *  - 언어 일치: 답의 글자 구성으로 언어를 판정해 질문 언어와 비교
 *  - 자동 판정이 애매한 문항(정답 실패인데 기대 도구를 불렀고 출처가 있음)은 '검토 필요'로 따로 적는다
 * 출력: eval/chat/results-<path>.json, docs/chat-eval.md
 * 사용: npx tsx --conditions=react-server --env-file=.env scripts/eval-chat.ts [--budget=0.5] [--only=rules|llm|deployed]
 *   새 평가 세트(오염 없는 검증, 계획 docs/analysis-plan/chat-holdout.md): --set=holdout → eval/chat/holdout/questions.jsonl 을
 *   실제 배포 라우팅으로 한 번만 돌린다(결과 파일이 이미 있으면 멈춘다) → eval/chat/holdout/results-deployed.json, docs/chat-eval-holdout.md
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { normalizeForJudge } from "./_judge";

process.env.OLPARK_OFFLINE = "1";
process.env.OLPARK_NOW = "2026-11-29T15:00:00+09:00";
const arg = (n: string) =>
  process.argv.find((a) => a.startsWith(`--${n}=`))?.split("=")[1];
const BUDGET = Number(arg("budget") ?? 0.5);
const ONLY = arg("only");
const SET = arg("set") === "holdout" ? "holdout" : arg("set") === "holdout2" ? "holdout2" : arg("set") === "holdout3" ? "holdout3" : "dev";
// holdout-2·holdout-3: 문항(questions.jsonl)과 정답 기준(criteria.json)을 따로 두고, 판정 전에 시각·숫자 표기를 표준형으로 덧붙인다
const CRIT_SET = SET === "holdout2" || SET === "holdout3";
const QFILE = SET === "dev" ? "eval/chat/questions.jsonl" : `eval/chat/${SET}/questions.jsonl`;
// --suffix=<꼬리>: 결과·문서 파일 이름 뒤에 붙인다(예: -rerun-2026-11-30). 데이터 갱신 뒤 재실행 기록을 원래 결과 파일과 따로 남길 때 쓴다(D-078). 라우팅·문항·판정은 그대로
const SUFFIX = arg("suffix") ?? "";
const RES = (p: string) => (SET === "dev" ? `eval/chat/results-${p}${SUFFIX}.json` : `eval/chat/${SET}/results-${p}${SUFFIX}.json`);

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
// holdout-2: 문항 줄은 받은 그대로(questions.jsonl), 정답 기준은 저장본에서 뽑아 criteria.json 에 따로 둔다
type Crit = Partial<Q> & { excluded?: "b"; reclassified?: "a" };
const CRIT: Record<string, Crit> = CRIT_SET ? JSON.parse(readFileSync(`eval/chat/${SET}/criteria.json`, "utf8")).items : {};
const QS_ALL = readFileSync(QFILE, "utf8")
  .trim()
  .split(/\r?\n/)
  .map((l) => JSON.parse(l) as Q)
  .map((q) => (CRIT_SET ? ({ ...q, ...CRIT[q.id], trap: !!CRIT[q.id]?.trap } as Q) : q));
// 새 세트: 실행 전 검토에서 제외한 문항(eval/chat/holdout/excluded.json, 이유는 계획 문서)
const EXCLUDED: string[] =
  SET === "holdout" && existsSync("eval/chat/holdout/excluded.json")
    ? JSON.parse(readFileSync("eval/chat/holdout/excluded.json", "utf8")).excluded
    : CRIT_SET
      ? Object.entries(CRIT).filter(([, c]) => c.excluded).map(([id]) => id)
      : [];
const QS = QS_ALL.filter((q) => !EXCLUDED.includes(q.id));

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
  const { routeFor } = await import("../lib/chat/routing");
  const { todayKST } = await import("../lib/time");
  const paths = (SET !== "dev" ? ["deployed"] : ONLY ? [ONLY] : ["rules", "llm", "deployed"]) as ("rules" | "llm" | "deployed")[];
  if (SET !== "dev" && existsSync(RES("deployed")) && !process.argv.includes("--force")) throw new Error("새 평가 세트는 한 번만 돌린다(계획): 결과 파일이 이미 있다");
  const report: Record<string, unknown> = {};
  for (const p of paths) {
    let spent = 0;
    const rows = [];
    for (const q of QS) {
      if (p !== "rules" && spent >= BUDGET) {
        rows.push({ id: q.id, skipped: "budget" });
        continue;
      }
      let r;
      let route: "rules" | "llm" | "rules→llm" = p === "llm" ? "llm" : "rules";
      try {
        if (p === "llm") r = await llmReply([{ role: "user", content: q.q }], q.lang);
        else if (p === "rules") r = await ruleBasedReply(q.q, q.lang);
        else {
          // 실제 배포 라우팅(app/api/chat/route.ts 와 같은 판단, 첫 질문·키와 예산 있음)
          if (routeFor(q.q, true, true) === "llm") {
            route = "llm";
            r = await llmReply([{ role: "user", content: q.q }], q.lang);
          } else {
            r = await ruleBasedReply(q.q, q.lang);
            if (r.uncertain) {
              route = "rules→llm";
              r = await llmReply([{ role: "user", content: q.q }], q.lang);
            }
          }
        }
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
        : q.must.every((m) => new RegExp(m, "i").test(CRIT_SET ? normalizeForJudge(text) : text));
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
        route,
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
      RES(p),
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
        readFileSync(RES(p), "utf8"),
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
    const routes = (d.rows as { route?: string }[]).map((r) => r.route).filter(Boolean) as string[];
    const routeLine = name.startsWith("실제 배포")
      ? `- 경로: 규칙으로 답함 ${routes.filter((x) => x === "rules").length}문항 · 처음부터 LLM ${routes.filter((x) => x === "llm").length}문항 · 규칙이 확신하지 못해 LLM으로 넘김 ${routes.filter((x) => x === "rules→llm").length}문항(${(d.rows as { id: string; route?: string }[]).filter((r) => r.route === "rules→llm").map((r) => r.id).join(", ") || "-"}) · 규칙으로 답한 문항: ${(d.rows as { id: string; route?: string }[]).filter((r) => r.route === "rules").map((r) => r.id).join(", ") || "-"}`
      : "";
    const errors = d.rows.filter((r) => r.error).length;
    return [
      `### ${name}`,
      "",
      `- 답한 문항 ${rs.length}/${d.rows.length}${skipped ? ` (예산 상한으로 건너뜀 ${skipped})` : ""}${errors ? ` (오류 ${errors})` : ""} · 비용 $${d.spentUsd}`,
      ...(routeLine ? [routeLine] : []),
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
    "# AI 도우미 정확도 평가 — 개발용 세트(규칙 수정에 사용)",
    "",
    "> 이 40문항은 규칙 경로를 고칠 때 썼으므로 성적이 문항에 맞춰졌다. 대표 수치는 오염 없는 새 세트 [chat-eval-holdout.md](chat-eval-holdout.md)를 본다.",
    "",
    `\`scripts/eval-chat.ts\` 출력(${new Date().toISOString()}). 문항: [eval/chat/questions.jsonl](../eval/chat/questions.jsonl) — 40문항(영어 15·일본어 10·중국어 10·한국어 5, 함정 5). 외국인 공연 관람객이 물을 만한 질문(공연·주차·귀가·역에서 가는 길·유실물·날씨·산책)이다.`,
    "",
    "- **재현 조건**: 실시간 API 끔(저장본만), '지금' = 2026-11-29 15:00 KST, 예보는 `eval/chat/weather.json`으로 고정. 정답 기준은 이 저장본에서 확인한 사실이다(문항의 `truth`).",
    "- **판정**: 정답은 문항별 정규식, 함정은 '없다/모른다' 표현으로 자동 판정한다(첫 실행 뒤 판정기만 두 번 고쳤다: 일본어 부정 'ません' 추가, 도구 요약문을 수치 확인 대상에 포함 — 챗봇은 고치지 않았다). 첫 평가 뒤 도구가 바뀌었다. \`plan_trip_home\` 설명에 '계단 없는 길'을 넣었고, 출차 대기를 출구 도착 기준으로 바꿨고, 운영 예보·출처 줄 표기를 고쳤다. 그래서 **문항과 판정기는 그대로 두고 2026-11-29에 다시 돌린 결과다**(이 실행은 규칙 경로 수정 뒤 네 번째 실행이다). 자동 판정이 애매하거나 확인 안 된 수치가 나온 답은 아래 표에 모았다. **사람이 아직 판정하지 않았다.**",
    "- **세 경로**: **실제 배포 라우팅**이 대표 수치다. `/api/chat`과 같은 `lib/chat/routing.ts`로 경로를 고르고, 규칙이 확신하지 못하면 LLM으로 넘기는 것까지 같다. 키와 예산이 있는 배포 상태를 가정한다. 그 밖에 LLM 경로(`llmReply`, Claude Haiku 5.5)와 규칙 경로(`ruleBasedReply`, 키·예산이 없을 때 쓰는 경로)를 각각 끝까지 돌렸다.",
    "- **규칙 경로 수정(2026-11-29)**: 첫 실행에서 규칙 경로는 함정 문항에 지어낸 답을 냈다. 그래서 고쳤다.",
    "  - 날짜·고유명사·'정확히'·주차장별 빈자리·특정 시점 유실물·비교·접근성 질문은 규칙으로 먼저 답하지 않는다.",
    "  - 규칙이 확신하지 못하면(질문의 이름·날짜·시점이 데이터에 없음) '데이터에 없음 + 공식 안내 링크'로 답하고 LLM으로 넘긴다.",
    "  - 문항과 판정기는 바꾸지 않았다.",
    "",
    ...sec("실제 배포 라우팅 (대표 수치)", load("deployed")),
    ...sec("LLM 경로 (Claude tool use)", load("llm")),
    ...sec("규칙 기반 폴백 경로 (LLM 없이)", load("rules")),
  ];
  if (SET === "holdout3") {
    const hd = [
      "# AI 도우미 새 평가 세트 holdout-3 결과",
      "",
      `\`scripts/eval-chat.ts --set=holdout3\` 출력(${new Date().toISOString()}). 문항: [eval/chat/holdout3/questions.jsonl](../eval/chat/holdout3/questions.jsonl) — ${QS_ALL.length}문항(영 16 · 일 15 · 중 15 · 한 14, 함정 ${QS_ALL.filter((q) => q.trap).length}). 정답 기준은 저장본에서만 뽑았다([criteria.json](../eval/chat/holdout3/criteria.json)). 계획: [analysis-plan/chat-holdout3.md](analysis-plan/chat-holdout3.md).`,
      "",
      "- **문항 작성자 주의**: holdout-2 와 달리 문항은 **이 저장소의 코드를 본 Claude Code 가 작성**했다(외부 작성 아님). 챗봇 수정에 쓴 적은 없지만, 작성자가 도구·라우팅을 알고 있었다는 점에서 holdout-2 보다 오염 위험이 크다.",
      "- 조건: 저장본만, '지금' = 2026-11-29(일) 15:00 KST, 고정 예보. 판정기는 holdout-2 와 같다(`normalizeForJudge`, 함정은 '없다/모른다' 탐지). **실제 배포 라우팅으로 한 번만** 돌렸고, 결과를 본 뒤 문항·기준·판정기·챗봇을 고치지 않는다.",
      "",
      ...sec("실제 배포 라우팅 (holdout-3)", load("deployed")),
    ];
    writeFileSync(`docs/chat-eval-holdout3${SUFFIX}.md`, hd.join("\n") + "\n");
    console.log(`→ docs/chat-eval-holdout3${SUFFIX}.md`);
    return;
  }
  if (SET === "holdout2") {
    const hd = [
      "# AI 도우미 새 평가 세트 holdout-2 결과",
      "",
      `\`scripts/eval-chat.ts --set=holdout2\` 출력(${new Date().toISOString()}). 문항: [eval/chat/holdout2/questions.jsonl](../eval/chat/holdout2/questions.jsonl) — 외부(이 저장소 규칙 코드를 본 적 없는 대화)에서 작성한 ${QS_ALL.length}문항을 그대로 썼다. 정답 기준은 저장본에서만 뽑았다([criteria.json](../eval/chat/holdout2/criteria.json)). 실행 전 처리: (a) 함정 재분류 ${Object.values(CRIT).filter((c) => c.reclassified).length}문항, (b) 제외 ${EXCLUDED.length}문항(${EXCLUDED.join(", ")}) → ${QS.length}문항. 계획: [analysis-plan/chat-holdout2.md](analysis-plan/chat-holdout2.md).`,
      "",
      "- 조건: 저장본만, '지금' = 2026-11-29(일) 15:00 KST, 고정 예보. 판정기는 12시간제·24시간제 시각, 천 단위 구분, 언어별 날짜 표기를 처음부터 허용한다(`normalizeForJudge`).",
      "- 챗봇은 holdout-1 결과를 본 뒤 기능 결함을 고친 상태다([chat-eval.md](chat-eval.md) 마지막 절). holdout-2는 그 수정에 쓰지 않았다. **실제 배포 라우팅으로 한 번만** 돌렸고, 결과를 본 뒤 아무것도 고치지 않는다.",
      "",
      ...sec("실제 배포 라우팅 (holdout-2, 대표 수치)", load("deployed")),
    ];
    writeFileSync(`docs/chat-eval-holdout2${SUFFIX}.md`, hd.join("\n") + "\n");
    console.log(`→ docs/chat-eval-holdout2${SUFFIX}.md`);
    return;
  }
  if (SET === "holdout") {
    const hd = [
      "# AI 도우미 새 평가 세트(오염 없는 검증) 결과",
      "",
      `\`scripts/eval-chat.ts --set=holdout\` 출력(${new Date().toISOString()}). 문항: [eval/chat/holdout/questions.jsonl](../eval/chat/holdout/questions.jsonl) — 규칙 코드·개발용 40문항·이전 결과를 보지 않은 별도 에이전트가 만든 ${QS_ALL.length}문항 중, 실행 전 검토(저장본에 정답 근거가 있는가)에서 ${EXCLUDED.length}문항(${EXCLUDED.join(", ")})을 빼고 ${QS.length}문항. 계획(문항·판정 기준·주 지표)은 [analysis-plan/chat-holdout.md](analysis-plan/chat-holdout.md)에 sha256과 함께 먼저 커밋했다.`,
      "",
      "- 재현 조건은 개발용 세트와 같다: 저장본만, '지금' = 2026-11-29 15:00 KST, 고정 예보. 판정기(정답 정규식·함정 '없다/모른다' 탐지)도 같다.",
      "- **실제 배포 라우팅으로 한 번만** 돌렸다. 이 결과를 본 뒤 규칙·도구를 고치지 않는다.",
      "",
      ...sec("실제 배포 라우팅 (새 세트, 대표 수치)", load("deployed")),
    ];
    writeFileSync(`docs/chat-eval-holdout${SUFFIX}.md`, hd.join("\n") + "\n");
    console.log(`→ docs/chat-eval-holdout${SUFFIX}.md`);
    return;
  }
  writeFileSync(`docs/chat-eval${SUFFIX}.md`, md.join("\n") + "\n");
  console.log(`→ docs/chat-eval${SUFFIX}.md`);
}

if (process.argv.includes("--report-only")) writeReport();
else void main().then(() => process.exit(0));
