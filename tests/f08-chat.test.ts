import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.OLPARK_OFFLINE = "1";
process.env.OLPARK_NOW = "2026-12-01T10:00:00+09:00";

/** F-08 ~ F-12: 챗봇 수정의 회귀 테스트. LLM 은 부르지 않는다(가짜 응답으로 장치만 확인) */

describe("F-08 get_events 이름 검색 — 없는 공연은 '없다'고 확정한다", () => {
  it("없는 가수: 일정 전체를 찾고 0건임을 한 문장으로 말한다. 카드·최근 공연을 붙이지 않는다", async () => {
    const { getEvents } = await import("@/lib/tools/events");
    for (const lang of ["ko", "en", "ja", "zh"] as const) {
      const r = await getEvents.run({ query: "아이유, IU", lang } as never);
      const d = r.data as import("@/lib/tools/events").EventsData;
      expect(d.search?.matched).toBe(0);
      expect(d.search!.searchedTotal).toBeGreaterThan(10); // 일정 전체(등록된 마지막 공연일까지)
      expect(d.search!.range.to >= "2026-12-31").toBe(true);
      expect(d.events).toHaveLength(0);
      expect(d.recent).toHaveLength(0);
      expect(r.card).toBeUndefined();
      expect(r.summary).toMatch({ ko: /공연이 없어요/, en: /There is no .* show/, ja: /公演はありません/, zh: /没有.*演出/ }[lang]);
      expect(r.summary).toContain(String(d.search!.searchedTotal));
      expect(r.summary).not.toMatch(/일부만|partial|확인하지 못/);
    }
  });

  it("있는 공연: 한국어·영어 표기 어느 쪽으로도 찾는다. 날짜 없이 물어도 등록된 마지막 공연일까지 본다", async () => {
    const { getEvents } = await import("@/lib/tools/events");
    const r = await getEvents.run({ query: "RAIN", lang: "ko" } as never);
    const d = r.data as import("@/lib/tools/events").EventsData;
    expect(d.search!.matched).toBe(1);
    expect(d.events[0].title).toMatch(/RAIN/);
    expect(d.events[0].next?.date).toBe("2026-12-05");
    expect(r.card).toBe("events");
    const far = (await getEvents.run({ query: "에픽하이", lang: "ko" } as never)).data as import("@/lib/tools/events").EventsData;
    expect(far.search!.matched).toBe(1); // 2027-01 공연 — 기본 30일 범위였다면 못 찾는다
  });

  it("지난 공연뿐이면 '일정에는 없다' + 지난 기록으로 구분해 말한다", async () => {
    const { getEvents } = await import("@/lib/tools/events");
    const r = await getEvents.run({ query: "조용필", lang: "ko" } as never);
    const d = r.data as import("@/lib/tools/events").EventsData;
    expect(d.search!.matched).toBe(0);
    expect(d.search!.past.length).toBeGreaterThan(0);
    expect(r.summary).toMatch(/공연이 없어요\. 지난 공연 기록에는 있어요/);
  });

  it("짧은 영어 이름은 낱말 경계로만 맞는다(IU 가 premium 안에서 맞지 않는다)", async () => {
    const { matchesEvent, searchTerms } = await import("@/lib/tools/events");
    expect(matchesEvent({ title: "Premium Stadium Live" }, ["IU"])).toBe(false);
    expect(matchesEvent({ title: "2026 IU CONCERT [The Winning]" }, ["IU"])).toBe(true);
    expect(matchesEvent({ title: "아이유 콘서트" }, searchTerms("아이유, IU"))).toBe(true);
    expect(matchesEvent({ title: "가을 음악회", cast: "아이유, 성시경" }, ["아이유"])).toBe(true);
    expect(searchTerms("BTS, 방탄소년단 / 비")).toEqual(["BTS", "방탄소년단"]); // 한 글자는 버린다
  });

  it("기존 인자만 쓰면 전과 같은 요약·같은 공연 집합이다(query 는 선택 인자)", async () => {
    const { getEvents } = await import("@/lib/tools/events");
    const r = await getEvents.run({ date_from: "2026-12-05", date_to: "2026-12-06", lang: "ko" } as never);
    const d = r.data as import("@/lib/tools/events").EventsData;
    expect(d.search).toBeUndefined();
    expect(r.summary).toMatch(/^2026-12-05~2026-12-06에 공연이 5건 있어요\./);
  });
});

describe("F-08 도구 결과를 LLM 에 넘길 때 잘라 내지 않는다", () => {
  it("공연 목록: 간추린 보기에 기간 안 공연이 모두 들어가고 한도 안이다", async () => {
    const { getEvents } = await import("@/lib/tools/events");
    const { toolPayload, TOOL_RESULT_CHARS } = await import("@/lib/chat/payload");
    const r = await getEvents.run({ date_from: "2026-12-01", date_to: "2027-03-31", lang: "en" } as never);
    const n = (r.data as { events: unknown[] }).events.length;
    expect(n).toBeGreaterThan(20);
    const p = toolPayload({ summary: r.summary, sources: [], data: r.llm ?? r.data });
    expect(p.length).toBeLessThanOrEqual(TOOL_RESULT_CHARS);
    const j = JSON.parse(p) as { data: { total: number; events: { title: string }[] } };
    expect(j.data.total).toBe(n);
    expect(j.data.events).toHaveLength(n);
  });

  it("공연 수에 따라 항목 수준을 낮춘다: 공연을 빼지 않고, 적을 때는 시각표·러닝타임·가격까지 넘긴다", async () => {
    const { getEvents } = await import("@/lib/tools/events");
    const few = (await getEvents.run({ date_from: "2026-12-04", date_to: "2026-12-04", lang: "ko" } as never)).llm as { events: { title: string; schedule?: string; runtimeMin?: number; price?: string }[] };
    const lee = few.events.find((e) => /이승철/.test(e.title))!;
    expect(lee.schedule).toMatch(/금요일\(19:00\)/); // "몇 시에 시작해요? 끝나면 몇 시쯤?" 에 답할 수 있다
    expect(lee.runtimeMin).toBe(120);
    expect(lee.price).toBeTruthy();
    const month = (await getEvents.run({ date_from: "2026-12-01", date_to: "2026-12-31", lang: "ko" } as never)).llm as { total: number; detail?: string; events: { title: string; schedule?: string; price?: string }[] };
    expect(month.events).toHaveLength(month.total);
    expect(month.events.find((e) => /THE BOYZ/.test(e.title))!.schedule).toMatch(/\d{2}:\d{2}/); // 날짜별 시작 시각
    expect(month.events[0].price).toBeUndefined(); // 목록이 길면 가격은 뺀다 — 그 사실을 detail 로 알린다
    expect(month.detail).toMatch(/call get_events again/);
    const one = (await getEvents.run({ query: "THE BOYZ", lang: "en" } as never)).llm as { events: { schedule?: string; price?: string }[] };
    expect(one.events[0].schedule).toBeTruthy();
    expect(one.events[0].price).toBeTruthy();
  });

  it("긴 데이터는 늘 온전한 JSON 이고, 줄인 배열에는 빠진 개수와 전체 개수가 적힌다", async () => {
    const { toolPayload } = await import("@/lib/chat/payload");
    const big = { rows: Array.from({ length: 500 }, (_, i) => ({ id: i, name: `항목 ${i}`, imageUrl: "https://example.com/x.png", note: "가".repeat(300) })) };
    const p = toolPayload({ summary: "요약문은 그대로", sources: [{ mode: "file" }], data: big }, 3000);
    const j = JSON.parse(p) as { summary: string; data: { rows: ({ name?: string; _omitted?: number; _total?: number; imageUrl?: string })[] } };
    expect(j.summary).toBe("요약문은 그대로");
    expect(p.length).toBeLessThanOrEqual(3000);
    const tail = j.data.rows.at(-1)!;
    expect(tail._total).toBe(500);
    expect(tail._omitted).toBe(500 - (j.data.rows.length - 1));
    expect(j.data.rows[0].imageUrl).toBeUndefined(); // 답에 쓰이지 않는 필드는 뺀다
  });

  it("유실물: 물건 15개와 집계를 그 언어 표기로 넘긴다(공고 원문 전체를 넘기지 않는다)", async () => {
    const { searchLostItems } = await import("@/lib/tools/lost");
    const r = await searchLostItems.run({ query: "钱包", lang: "zh" } as never);
    const llm = r.llm as { totalItems: number; items: { item: string; itemLabel?: string; status: string; center?: string }[] };
    expect(llm.items.length).toBeLessThanOrEqual(15);
    expect(llm.totalItems).toBeGreaterThan(15);
    expect(llm.items[0].itemLabel).toMatch(/钱包|卡包/);
    expect(llm.items.map((x) => x.center).filter(Boolean).join()).not.toMatch(/[가-힣]/);
  });
});

describe("F-09 도구 확인 없는 일정 문장 방지", () => {
  it("looksFactual: 날짜·시각·단위 붙은 수는 사실, 인사·거절은 아님", async () => {
    const { looksFactual } = await import("@/lib/chat/payload");
    for (const s of ["12월 5일 KSPO DOME에서 해요", "It starts at 19:00.", "2026-12-05 공연", "Dec 5 at Olympic Hall", "現在 1,070台 駐車中", "12月5日 奥林匹克体操竞技场", "지금 1,070대가 주차 중이에요", "걸어서 9분"]) expect(looksFactual(s), s).toBe(true);
    for (const s of ["안녕하세요! 무엇을 도와드릴까요?", "죄송해요, 저는 올림픽공원 관련 질문에만 답할 수 있어요.", "Sorry, I can only help with Olympic Park topics.", "어떤 공연이 궁금하세요?"]) expect(looksFactual(s), s).toBe(false);
  });

  describe("연속 대화(주말 공연 → 없는 가수): LLM 이 도구 없이 일정을 말하면 내보내지 않는다", () => {
    const create = vi.fn();
    beforeEach(() => {
      create.mockReset();
      vi.resetModules();
      vi.doMock("@anthropic-ai/sdk", () => ({
        default: class {
          messages = { create };
          static APIError = class extends Error {};
        },
      }));
    });
    const usage = { input_tokens: 10, output_tokens: 10 };
    const history = [
      { role: "user" as const, content: "이번 주말 올림픽공원 공연 뭐 있어?" },
      { role: "assistant" as const, content: "이번 주말에는 이승철 40주년 콘서트(KSPO DOME) 등 5건이 있어요." },
      { role: "user" as const, content: "아이유 콘서트는 언제 해?" },
    ];

    it("도구를 부르지 않고 날짜를 지어내면 한 번 되묻고, 그래도 안 부르면 규칙 경로(도구 요약)로 답한다 — 지어낸 일정 0", async () => {
      const invented = "아이유 콘서트는 12월 24일 KSPO DOME에서 19:00에 열려요.";
      create.mockResolvedValue({ stop_reason: "end_turn", content: [{ type: "text", text: invented }], usage });
      const { llmReply } = await import("@/lib/chat/llm");
      const r = await llmReply(history, "ko");
      expect(create).toHaveBeenCalledTimes(2); // 첫 답 + 되묻기
      const second = create.mock.calls[1][0] as { messages: { role: string; content: unknown }[] };
      expect(JSON.stringify(second.messages.at(-1))).toContain("[check]");
      expect(r.text).not.toContain("12월 24일");
      expect(r.text).not.toContain("19:00에 열려요");
      expect(r.tools.length).toBeGreaterThan(0); // 규칙 경로가 도구를 불러 답했다
      expect(r.mode).toBe("rules");
    });

    it("되물었을 때 도구를 부르면 그 결과로 답한다: 이름 검색 0건 → '없어요', 카드 없음, 정정 문단 없음", async () => {
      create
        .mockResolvedValueOnce({ stop_reason: "end_turn", content: [{ type: "text", text: "아이유 콘서트는 12월 24일이에요." }], usage })
        .mockResolvedValueOnce({ stop_reason: "tool_use", content: [{ type: "tool_use", id: "t1", name: "get_events", input: { query: "아이유, IU", lang: "ko" } }], usage })
        .mockImplementationOnce(async (req: { messages: { role: string; content: { type: string; content?: string }[] | string }[] }) => {
          const last = req.messages.at(-1)!.content as { type: string; content?: string }[];
          const payload = JSON.parse(last[0].content!) as { summary: string; data: { search: { matched: number } } };
          expect(payload.data.search.matched).toBe(0);
          return { stop_reason: "end_turn", content: [{ type: "text", text: payload.summary }], usage };
        });
      const { llmReply } = await import("@/lib/chat/llm");
      const r = await llmReply(history, "ko");
      expect(create).toHaveBeenCalledTimes(3);
      expect(r.text).toMatch(/'아이유, IU' 공연이 없어요/);
      expect(r.text).not.toMatch(/12월 24일|앞서|정정|확인하지 않은/);
      expect(r.cards).toHaveLength(0);
      expect(r.tools).toEqual(["get_events"]);
      expect(r.mode).toBe("ai");
    });

    it("답이 질문 언어가 아니면 한 번 다시 쓰게 한다(한국어 질문에 영어 답)", async () => {
      create
        .mockResolvedValueOnce({ stop_reason: "tool_use", content: [{ type: "tool_use", id: "t1", name: "get_station_access", input: { venue: "kspodome", lang: "ko" } }], usage })
        .mockResolvedValueOnce({ stop_reason: "end_turn", content: [{ type: "text", text: "Yes. From the station elevator there is a step-free route to KSPO DOME, about 10 minutes." }], usage })
        .mockResolvedValueOnce({ stop_reason: "end_turn", content: [{ type: "text", text: "네, 올림픽공원역 엘리베이터에서 계단 없이 갈 수 있어요. 걸어서 약 10분이에요." }], usage });
      const { llmReply } = await import("@/lib/chat/llm");
      const r = await llmReply([{ role: "user", content: "올림픽공원역에서 KSPO DOME까지 계단 없이 갈 수 있어요?" }], "ko");
      expect(create).toHaveBeenCalledTimes(3);
      expect(JSON.stringify((create.mock.calls[2][0] as { messages: unknown[] }).messages.at(-1))).toContain("again in Korean only");
      expect(r.text).toMatch(/^네, 올림픽공원역/);
      const first = create.mock.calls[0][0] as { messages: { content: string }[] };
      expect(first.messages[0].content).toContain("reply_language=Korean"); // 첫 메시지(질문) 앞의 컨텍스트 줄 — messages 배열은 같은 참조라 뒤에 붙은 것까지 보인다
    });

    it("사실이 없는 답(인사·되묻기)은 도구 없이도 그대로 내보낸다", async () => {
      create.mockResolvedValue({ stop_reason: "end_turn", content: [{ type: "text", text: "어떤 공연이 궁금하세요?" }], usage });
      const { llmReply } = await import("@/lib/chat/llm");
      const r = await llmReply([{ role: "user", content: "공연 좀 알려줘" }], "ko");
      expect(create).toHaveBeenCalledTimes(1);
      expect(r.text).toBe("어떤 공연이 궁금하세요?");
    });
  });

  it("시스템 지침: 앞선 답을 묻지 않았는데 정정하지 않는다 · 저장본(file)은 예시가 아니다 · 답 언어로만 · 원인 추측 금지", async () => {
    const { SYSTEM } = await import("@/lib/chat/llm");
    expect(SYSTEM).toMatch(/do not comment on, retract, correct or apologize/);
    expect(SYSTEM).toMatch(/"file" = a saved copy of real data[^.]*NOT a sample/);
    expect(SYSTEM).toMatch(/Reply only in the user's language/);
    expect(SYSTEM).toMatch(/never guess causes/);
    expect(SYSTEM).not.toMatch(/아이유|BTS|IU\b/); // 특정 문항에 맞춘 문장이 없다
  });
});

describe("F-10 본문과 카드가 같은 목록·같은 순서", () => {
  it("get_events 는 기간 안 다음 회차가 빠른 순으로 준다(오래 하는 공연이 앞을 차지하지 않는다)", async () => {
    const { getEvents } = await import("@/lib/tools/events");
    const r = await getEvents.run({ date_from: "2026-12-05", date_to: "2026-12-06", lang: "en" } as never);
    const ev = (r.data as import("@/lib/tools/events").EventsData).events;
    const keys = ev.map((e) => `${e.next?.date} ${e.next?.time ?? "99:99"}`);
    expect(keys).toEqual([...keys].sort());
    expect(ev.some((e) => /RAIN/.test(e.title))).toBe(true);
    const llm = r.llm as { total: number; events: { title: string }[] };
    expect(llm.events.map((e) => e.title)).toEqual(ev.map((e) => e.title)); // LLM 이 보는 목록 = 카드 목록
    expect(llm.total).toBe(ev.length);
  });

  it("같은 공연을 두 번 세지 않는다: 제목 표기가 달라도 날짜가 같고 낱말이 겹치면 합친다", async () => {
    const { sameTitle } = await import("@/lib/tools/events");
    expect(sameTitle("비 (RAIN) 콘서트: THE SMOKE", "2026 비 (RAIN) CONCERT [THE SMOKE]")).toBe(true);
    expect(sameTitle("이승철 40주년 콘서트, THE VOICE: LEE SEUNG CHU [서울]", "[서울] 2026 이승철 40주년 콘서트 [THE VOICE: LEE SEUNG CHUL]")).toBe(true);
    expect(sameTitle("2026 DAY6 Special Concert ‘The Present’", "2026 XIA Musical Concert with Orchestra Vol.9")).toBe(false);
    expect(sameTitle("백 번째 리뷰", "최현우 30주년 기념 공연 - LEGACY")).toBe(false);
  });

  it("KOPIS 상세를 못 받은 공연은 저장본의 같은 공연으로 공연장·시작 시각을 채운다", async () => {
    const { fillFromSnapshot } = await import("@/lib/data/adapters/kopis");
    const listOnly = [{ id: "PF1", title: "비 (RAIN) 콘서트: THE SMOKE", startDate: "2026-12-05", endDate: "2026-12-06", lang: "ko" as const }];
    const snap = [{ id: "PF1", title: "옛 제목", startDate: "2026-12-05", endDate: "2026-12-06", venue: "olympichall", schedule: "토요일(18:00), 일요일(17:00)", price: "전석 154,000원", lang: "ko" as const }];
    const out = fillFromSnapshot(listOnly, snap);
    expect(out[0].venue).toBe("olympichall");
    expect(out[0].schedule).toMatch(/18:00/);
    expect(out[0].title).toBe("비 (RAIN) 콘서트: THE SMOKE"); // 제목·기간은 실시간 목록 값
    expect(fillFromSnapshot([{ id: "NEW", title: "새 공연", startDate: "2027-01-01", lang: "ko" as const }], snap)[0].venue).toBeUndefined(); // 저장본에 없으면 지어내지 않는다
  });
});

describe("F-12 HTML 엔티티·한국어 원문 표시", () => {
  it("decodeEntities: 이름·숫자·16진 엔티티, 두 번 인코딩, 모르는 이름은 그대로", async () => {
    const { decodeEntities, deepDecodeEntities } = await import("@/lib/data/text");
    expect(decodeEntities("고객센터&gt;유실물센터")).toBe("고객센터>유실물센터");
    expect(decodeEntities("&lt;신규사업 아이디어 공모&gt;")).toBe("<신규사업 아이디어 공모>");
    expect(decodeEntities("It&#x27;s &quot;live&quot; &amp; free&nbsp;now &#39;ok&#39; &middot;")).toBe(`It's "live" & free now 'ok' ·`);
    expect(decodeEntities("A &amp;gt; B")).toBe("A > B");
    expect(decodeEntities("R&D 센터 &unknown; 5 & 6")).toBe("R&D 센터 &unknown; 5 & 6");
    const o = { a: "x&gt;y", b: [{ c: "&lt;z&gt;", n: 1 }], keep: "plain" };
    expect(deepDecodeEntities(o)).toEqual({ a: "x>y", b: [{ c: "<z>", n: 1 }], keep: "plain" });
    const same = { a: "plain", b: [1, 2] };
    expect(deepDecodeEntities(same)).toBe(same); // 바뀐 것이 없으면 같은 참조
  });

  it("어댑터가 내보내는 데이터에 엔티티가 남지 않는다(FAQ·공연정보·대관정보·스포츠센터 이벤트·영문 공연정보)", async () => {
    const { adapters } = await import("@/lib/data");
    const ENT = /&(gt|lt|amp|quot|apos|nbsp|#\d{2,5}|#x[0-9a-fA-F]{2,4});/;
    for (const key of ["faq", "events", "eventsEn", "rentals", "sportsEvents", "notices", "lostItems"] as const) {
      const ds = await adapters[key].load();
      expect(ds.items.length, key).toBeGreaterThan(0);
      expect(ENT.test(JSON.stringify(ds.items)), key).toBe(false);
    }
    const faq = await adapters.faq.load();
    expect(JSON.stringify(faq.items)).toContain("고객센터>유실물센터");
  });

  it("FAQ: 한국어가 아닌 요청에는 '한국어 원문' 표시를 붙이고 본문은 원문 그대로 둔다", async () => {
    const { searchFaq } = await import("@/lib/tools/faq");
    const ko = await searchFaq.run({ query: "드론", lang: "ko" } as never);
    expect(ko.summary).toMatch(/^Q\. /);
    for (const [lang, mark] of [["en", "(Official FAQ — Korean original)"], ["ja", "(公式FAQ・韓国語原文)"], ["zh", "(官方常见问题·韩语原文)"]] as const) {
      const r = await searchFaq.run({ query: "drone", lang } as never);
      expect(r.summary.startsWith(`${mark}\nQ. `)).toBe(true);
      expect(r.summary.slice(mark.length + 1)).toBe(ko.summary); // 본문은 번역하지 않는다
    }
  });

  it("유실물 요약(en·ja·zh): 안내센터·경찰 사이트·상태는 그 언어 고정 표기, 품명·장소는 원문 + 표시", async () => {
    const { searchLostItems } = await import("@/lib/tools/lost");
    const { lostCenterLabel } = await import("@/lib/i18n/labels");
    expect(lostCenterLabel("평화의 광장 안내센터", "zh")).toBe("和平广场服务中心");
    expect(lostCenterLabel("만남의 광장 안내센터", "ja")).toBe("出会いの広場 案内センター");
    expect(lostCenterLabel("새 안내센터", "en")).toBe("새 안내센터"); // 표에 없으면 지어내지 않는다
    const zh = await searchLostItems.run({ query: "钱包", lang: "zh" } as never);
    expect(zh.summary).toContain("和平广场服务中心 02-2180-3564~5");
    expect(zh.summary).toContain("minwon24.police.go.kr");
    expect(zh.summary).toContain("경찰민원24"); // 사이트의 한국어 이름은 원문 그대로(옮겨 적지 않는다)
    expect(zh.summary).not.toMatch(/安内|民原/);
    // 요약 속 한글은 검색 키워드·품명 원문·장소 원문·사이트 이름뿐이다(안내센터 이름 같은 고정 문구에는 없다)
    expect(zh.summary).not.toMatch(/안내센터|보관 중|이관/);
    const en = await searchLostItems.run({ query: "wallet", lang: "en" } as never);
    expect(en.summary).toMatch(/Latest: \d{4}-\d{2}-\d{2} [A-Z][a-z ]+ \([가-힣 ]+\)/); // "Card wallet (카드지갑)"
    expect(en.summary).toMatch(/\(Korean original\)/);
  });
});
