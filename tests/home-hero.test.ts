import { readFileSync } from "node:fs";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";
import { pickUpcoming, type UpcomingShow } from "@/lib/home/upcoming";
import { ParkingView } from "@/components/cards/Cards";
import type { ParkingData } from "@/lib/tools/parking";

/**
 * 홈 초록 영역 '다가오는 공연' 카드·행과 주차 현황 카드 접기(2026-12-01 디자인 정돈).
 * 실제 브라우저 동작(카드·행 → 공연 선택 흐름, '자세히' 열고 닫기)은 scripts/check-home-ask.ts 가 확인한다.
 */
const LANGS = ["ko", "en", "ja", "zh"] as const;
const msgs = Object.fromEntries(LANGS.map((l) => [l, JSON.parse(readFileSync(`messages/${l}.json`, "utf8"))]));
const BIG = new Set(["kspodome", "arena", "olympichall", "lawn88"]); // 좌석 2,000석 이상(VENUE_SEATS) — 운영 예보·겹침 경고와 같은 기준
const isBig = (v?: string) => BIG.has(v ?? "");
const show = (id: string, venue: string, startDate: string, endDate?: string, schedule?: string): UpcomingShow => ({ id, title: `공연 ${id}`, venue, venueName: venue, startDate, endDate, schedule });

describe("다가오는 공연 고르기(pickUpcoming)", () => {
  const today = "2026-12-01";

  it("있음: 오늘 이후 가장 가까운 공연, 대형 공연장을 먼저 고른다", () => {
    const shows = [show("small", "muselive", "2026-12-02"), show("big", "kspodome", "2026-12-04", "2026-12-06"), show("big2", "arena", "2026-12-10")];
    const r = pickUpcoming(shows, today, isBig)!;
    expect(r.show.id).toBe("big");
    expect(r.date).toBe("2026-12-04");
    expect(r.days).toBe(3);
  });

  it("대형 공연장 공연이 없으면 전체에서 가장 가까운 공연", () => {
    const r = pickUpcoming([show("b", "woori", "2026-12-09"), show("a", "muselive", "2026-12-03")], today, isBig)!;
    expect(r.show.id).toBe("a");
    expect(r.days).toBe(2);
  });

  it("오늘: 오늘 시작하는 공연은 D-0('오늘')", () => {
    const r = pickUpcoming([show("t", "kspodome", today)], today, isBig)!;
    expect(r.date).toBe(today);
    expect(r.days).toBe(0);
  });

  it("이미 시작해 기간 중인 장기 공연은 뺀다", () => {
    const r = pickUpcoming([show("long", "kspodome", "2026-11-28", "2027-01-03"), show("next", "woori", "2026-12-05")], today, isBig)!;
    expect(r.show.id).toBe("next");
  });

  it("공연 일정(요일·회차)에 맞는 첫 공연일을 쓴다 — 시트와 같은 계산", () => {
    // 2026-12-04 는 금요일. '토요일 ~ 일요일' 공연은 12-05 가 첫 공연일
    const r = pickUpcoming([show("w", "kspodome", "2026-12-04", "2026-12-06", "토요일 ~ 일요일(16:00)")], today, isBig)!;
    expect(r.date).toBe("2026-12-05");
    expect(r.days).toBe(4);
  });

  it("없음: 고를 공연이 없으면 null(카드를 숨긴다)", () => {
    expect(pickUpcoming([], today, isBig)).toBeNull();
    expect(pickUpcoming([show("long", "kspodome", "2026-11-01", "2027-01-03")], today, isBig)).toBeNull();
  });
});

describe("홈 초록 영역 카드·행(GoToShow)", () => {
  const hero = readFileSync("components/home/GoToShow.tsx", "utf8");
  const page = readFileSync("app/page.tsx", "utf8");

  it("홈이 이미 받은 공연 목록으로 고른다(새 API 호출 없음), 대형 공연장 기준은 좌석 2,000석 이상", () => {
    expect(page).toMatch(/next=\{pickUpcoming\(shows, today, \(v\) => \(VENUE_SEATS\[v \?\? ""\] \?\? 0\) >= 2000\)\}/);
    expect(page).toMatch(/const shows = \[\.\.\.ev\.events, \.\.\.nextUp\.events\]/);
  });

  it("왼쪽 제목·설명은 늘 기본 문구, 내 공연 저장 상태는 같은 자리에 '내 공연' + '여정 보기'(#myshow)", () => {
    expect(hero).toMatch(/\{t\("title"\)\}/);
    expect(hero).not.toMatch(/mine \? mine\.title : t\("title"\)/);
    expect(hero).toMatch(/feat\.saved \? tm\("title"\) : t\("next"\)/);
    expect(hero).toMatch(/feat\.saved \? t\("journey"\) : t\("prepare"\)/);
    expect((hero.match(/href="#myshow"/g) ?? []).length).toBe(2); // 넓은 화면 카드 · 좁은 화면 행
    // 좁은 화면 저장 상태 행: 작은 글자 줄 앞에 '내 공연 · '(넓은 화면 카드는 라벨 줄이 따로 있어 그대로)
    const savedRow = hero.slice(hero.indexOf('<a href="#myshow" aria-label={aria} className={`tap flex min-h-14'));
    expect(savedRow.slice(0, 400)).toMatch(/when=\{`\$\{label\} · \$\{when\}`\}/);
    const upcomingRow = hero.slice(hero.indexOf("<button type=\"button\" onClick={act} aria-label={aria} aria-haspopup=\"dialog\" className={`tap flex min-h-14"));
    expect(upcomingRow.slice(0, 400)).toMatch(/when=\{when\}/);
    for (const l of LANGS) expect((msgs[l].myshow as Record<string, string>).title.length).toBeGreaterThan(1);
  });

  it("링크 동작: '이 공연 준비하기'(카드 링크·행 전체)는 공연 선택 시트와 같은 흐름(choose)을 그 공연으로 연다", () => {
    expect(hero).toMatch(/const prepare = \(s: PickableShow\) => \{\s*if \(showDates\(s, today\)\.length > 1\) dlg\.current\?\.showModal\(\);\s*choose\(s\);/);
    expect(hero).toMatch(/if \(next && !mine\) prepare\(next\.show\)/);
    expect((hero.match(/onClick=\{act\}/g) ?? []).length).toBe(2);
    // 아래 링크: 좁은 화면 '다른 공연 고르기', 넓은 화면 '보러 갈 공연 고르기' — 둘 다 같은 시트
    expect(hero).toMatch(/t\("other"\)[\s\S]{0,120}t\("pick"\)/);
  });

  it("접근 가능한 이름: 라벨, 공연 이름, D-day, 날짜·공연장, 행동을 이어 붙인다", () => {
    expect(hero).toMatch(/const aria = feat \? \[label, feat\.title, badge, when, action\]\.join\(", "\) : ""/);
    expect((hero.match(/aria-label=\{aria\}/g) ?? []).length).toBe(4);
  });

  it("공연 없음: 카드를 숨기고 입력창을 넓힌다(약 760px)", () => {
    expect(hero).toMatch(/<AskAi wide=\{!feat\} \/>/);
    expect(readFileSync("components/home/AskAi.tsx", "utf8")).toMatch(/wide \? "max-w-\[760px\]"/);
    expect(hero).toMatch(/\{feat && \(\s*<div className=\{`hidden p-5 lg:block/);
  });

  it("D-day 배지: 오늘이면 '오늘', 아니면 D-n, 지난 공연은 '지난 공연'", () => {
    expect(hero).toMatch(/feat\.days < 0 \? tm\("past"\) : feat\.days === 0 \? t\("today"\) : t\("dday", \{ n: feat\.days \}\)/);
  });

  it("4개 언어 문구: 다가오는 공연 · 이 공연 준비하기 · 다른 공연 고르기 · 오늘 · D-n", () => {
    for (const l of LANGS) {
      const c = msgs[l].journey.cta as Record<string, string>;
      for (const k of ["next", "prepare", "other", "today", "dday"]) expect(c[k]?.length, `${l}.${k}`).toBeGreaterThan(1);
      expect(c.dday).toBe("D-{n}");
      if (l !== "ko") expect([c.next, c.prepare, c.other, c.today].join(" ")).not.toMatch(/[가-힣]/);
    }
    expect(msgs.ko.journey.cta.next).toBe("다가오는 공연");
    expect(msgs.ko.journey.cta.prepare).toBe("이 공연 준비하기");
    expect(msgs.ko.journey.cta.other).toBe("다른 공연 고르기");
  });
});

/* 주차 현황 카드: 홈(fold)에서는 핵심만 보이고 근거는 '자세히' 안 */
const judgement = {
  level: "smooth",
  held: false,
  basis: "live",
  occupancyPct: 21,
  capacityEst: 3073,
  thresholds: { busyPct: 42, fullPct: 55 },
  vsUsual: "lower",
  comparable: true,
  liveFloor: { median: 1090, date: "2026-11-30", window: "01-05" },
  usual: { dayType: "weekday", hour: 15, median: 1329, p90: 1578, p25: 1000, p75: 1400, days: 200 },
  eventDayPeak: { median: 1838, max: 3602, days: 95 },
  pctOfEventDayPeak: 35,
  correctedTotal: 642,
  longTermEst: 870,
} as const;
const base = {
  liveTotal: 1512,
  liveScope: "동2·남2·북2",
  judgement,
  occupancyPct: 21,
  level: "smooth",
  capacityEst: 3073,
  thresholds: { busyPct: 42, fullPct: 55 },
  state: "ok",
  zones: [{ zone: "P4", typicalLevel: "busy", lastLevel: "busy", lastDate: "2025-12-01" }],
  fullShareNow: 0,
  hour: 15,
  dayType: "weekday",
  recordRange: { from: "2025-01-01", to: "2025-12-31", days: 365 },
} as unknown as ParkingData;
const held = { ...base, held: true, level: undefined, occupancyPct: undefined, judgement: { ...judgement, level: null, held: true, comparable: false, vsUsual: null, pctOfEventDayPeak: null, correctedTotal: undefined } } as unknown as ParkingData;
const render = (lang: (typeof LANGS)[number], data: ParkingData, fold: boolean) =>
  renderToStaticMarkup(
    createElement(
      NextIntlClientProvider,
      { locale: lang, timeZone: "Asia/Seoul", messages: msgs[lang] } as unknown as ComponentProps<typeof NextIntlClientProvider>,
      createElement(ParkingView, { data, fold }),
    ),
  );
/** '자세히' 버튼 뒤의 숨은 영역(hidden) — 접힌 상태에서 보이지 않는 부분 */
const hiddenPart = (html: string) => html.slice(html.indexOf('aria-expanded="false"'));
const visiblePart = (html: string) => html.slice(0, html.indexOf('aria-expanded="false"'));

describe("홈 주차 현황 카드 접기", () => {
  it("접힘(기본): 큰 숫자 · 구역 합계 · 단계 배지 + 한 줄 판단 + '추정' · 단계 막대는 보이고, 근거는 '자세히'(aria-expanded=false, hidden) 안", () => {
    for (const l of LANGS) {
      const html = render(l, base, true);
      const vis = visiblePart(html);
      const m = msgs[l].common;
      expect(vis, l).toContain("1,512");
      expect(vis, l).toContain('role="meter"');
      expect(vis, l).toContain(m.parkingMsg.smooth);
      expect(vis, l).toContain(m.estimate); // 추정 표시는 접혀도 보인다
      expect(html, l).toMatch(/aria-expanded="false" aria-controls="[^"]+"/);
      const hid = hiddenPart(html);
      expect(hid, l).toMatch(/<div id="[^"]+" hidden="">/);
      expect(hid, l).toContain("3,073"); // 수용량 대비 비율·장기 주차 추정분 계산
      expect(hid, l).toContain("1,329"); // 평소(2025 같은 요일·시간) 비교
      expect(hid, l).toContain(m.zonesTitle); // 구역별 기록
      expect(vis, l).not.toContain("1,329");
    }
  });

  it("펼침(채팅 카드 등 fold 없음): 전처럼 모두 펼쳐 보이고 '자세히' 버튼이 없다", () => {
    const html = render("ko", base, false);
    expect(html).not.toContain("aria-expanded");
    expect(html).toContain("1,329");
    expect(html).toContain("3,073");
  });

  it("판단 보류: '판단 보류' 배지와 한 줄 이유는 접지 않고, 긴 이유만 '자세히' 안", () => {
    for (const l of LANGS) {
      const html = render(l, held, true);
      const m = msgs[l].common;
      const vis = visiblePart(html);
      expect(vis, l).toContain(m.levelHeld);
      expect(vis, l).toContain(m.parkingHeld);
      expect(vis, l).not.toContain('role="meter"');
      expect(hiddenPart(html), l).toContain(m.parkingHeldWhy);
    }
  });
});
