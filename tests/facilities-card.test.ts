import { readFileSync } from "node:fs";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it } from "vitest";
import { MoreCards } from "@/components/chat/MoreCards";

/** 시설 카드(2026-12-01): 기준점이 있으면 문장과 같은 가까운 3곳 + '전체 보기'(기존 목록), 없으면 예전 목록 그대로 */
const items = Array.from({ length: 15 }, (_, i) => ({ id: String(i + 1), type: "화장실", place: `장소${i + 1}`, detail: `상세${i + 1}`, map: `https://www.openstreetmap.org/?mlat=37.5&mlon=127.1#${i}` }));
const nearest = items.slice(4, 7).map((f, i) => ({ ...f, walk: { meters: [15, 379, 402][i], minutes: [1, 5, 5][i] } }));
const render = (lang: "ko" | "en", data: unknown) =>
  renderToStaticMarkup(
    createElement(
      NextIntlClientProvider,
      { locale: lang, timeZone: "Asia/Seoul", messages: JSON.parse(readFileSync(`messages/${lang}.json`, "utf8")) } as unknown as ComponentProps<typeof NextIntlClientProvider>,
      createElement(MoreCards, { card: { tool: "find_facilities", card: "facilities", data } }),
    ),
  );

describe("시설 카드", () => {
  it("기준점 있음: 가까운 3곳(거리·도보 시간) + 전체 보기(15곳)", () => {
    const html = render("ko", { items, nearest });
    const ol = html.slice(html.indexOf("<ol"), html.indexOf("</ol>"));
    expect(ol.match(/<li/g)?.length).toBe(3);
    expect(ol).toContain("15 m · 도보 1분");
    expect(ol).toContain("402 m · 도보 5분");
    expect(ol).toContain("장소5");
    expect(ol).not.toContain("장소1<");
    expect(html).toContain("<details");
    expect(html).toContain("전체 보기(15곳)");
    const all = html.slice(html.indexOf("<details"));
    expect(all.match(/<li/g)?.length).toBe(15);
    expect(render("en", { items, nearest })).toContain("Show all (15)");
  });

  it("기준점 없음: 예전처럼 목록 8곳, 전체 보기 없음", () => {
    const html = render("ko", { items });
    expect(html).not.toContain("<details");
    expect(html).not.toContain("<ol");
    expect(html.match(/<li/g)?.length).toBe(8);
  });
});
