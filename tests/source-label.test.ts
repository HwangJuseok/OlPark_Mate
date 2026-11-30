import { describe, expect, it } from "vitest";
import { sourceLabel, sourceLine } from "@/lib/data/sourceLabel";

process.env.OLPARK_OFFLINE = "1";
process.env.OLPARK_NOW = "2026-11-29T15:00:00+09:00";

const inout = { key: "inout2025", provider: "한국체육산업개발(주)", dataset: "올림픽공원 입출차정보(전체구역)", mode: "file" }; // F-13: 이름 = 포털 등록 제목, 건수는 detail

describe("출처 줄 다국어", () => {
  it("영어: 번역 이름 뒤에 한국어 원래 이름을 괄호로, 건수는 뒤에, 상태 그대로", () => {
    expect(sourceLine([inout], "en")).toBe(
      "Source: Korea Sports Promotion Co. (KSPO&CO), Olympic Park parking entry/exit records 2025 (올림픽공원 입출차정보(전체구역)), raw 2,411,225 / training 2,259,594 [file]",
    );
    expect(sourceLine([inout], "ko")).toBe("출처: 한국체육산업개발(주), 올림픽공원 입출차정보(전체구역), 2025, 수집 원본 2,411,225건 / 학습 2,259,594건 [file]");
  });
  it("일본어·중국어 머리말, 번역 이름이 없으면 한국어 이름만", () => {
    expect(sourceLine([inout], "ja")).toMatch(/^出典: 韓国体育産業開発\(KSPO&CO\), .*\(올림픽공원 입출차정보\(전체구역\)\), 収集原本/);
    expect(sourceLine([inout], "zh")).toMatch(/^来源: /);
    const noTr = { key: "roses", provider: "한국체육산업개발(주)", dataset: "올림픽공원 수목정보" };
    expect(sourceLabel(noTr, "ja").dataset).toBe("올림픽공원 수목정보");
    // 공식 제목은 자르지 않는다 — 숫자 괄호 규칙 없음, 건수는 괄호 밖
    expect(sourceLabel({ key: "inout", provider: "한국체육산업개발(주)", dataset: "올림픽공원 입출차 정보" }, "en").dataset).toBe(
      "Olympic Park parking entry/exit records (Jul 2024) (올림픽공원 입출차 정보), 215,528 records",
    );
  });
  it("레지스트리 밖 출처(역→공연장 경로)도 번역 + 원문", () => {
    const v = sourceLabel({ key: "venueAccess", provider: "SK오픈API TMAP · 서울특별시", dataset: "역→공연장 도보 경로" }, "en");
    expect(v.provider).toBe("SK Open API TMAP · Seoul Metropolitan Government");
    expect(v.dataset).toMatch(/\(역→공연장 도보 경로\)$/);
  });
  it("MCP 응답: en/ja/zh 에 한국어 '출처:'가 남지 않고 원문 이름이 괄호로 남는다", async () => {
    const { createMcpServer } = await import("@/lib/mcp/server");
    const { Client } = await import("@modelcontextprotocol/sdk/client/index.js");
    const { InMemoryTransport } = await import("@modelcontextprotocol/sdk/inMemory.js");
    const server = createMcpServer();
    const [a, b] = InMemoryTransport.createLinkedPair();
    await server.connect(a);
    const c = new Client({ name: "t", version: "1" });
    await c.connect(b);
    for (const lang of ["en", "ja", "zh"] as const) {
      const r = await c.callTool({ name: "get_ops_forecast", arguments: { date: "2026-11-29", lang } });
      const text = (r.content as { text: string }[])[0].text;
      expect(text).not.toMatch(/출처:/);
      expect(text).toMatch({ en: /\nSource: /, ja: /\n出典: /, zh: /\n来源: / }[lang]);
      expect(text).toMatch(/\(올림픽공원 입출차정보\(전체구역\)\)/);
    }
    const ko = await c.callTool({ name: "get_ops_forecast", arguments: { date: "2026-11-29", lang: "ko" } });
    // 첫 출처는 공동 제공 데이터(한국문화정보원 외_공연정보(통합), D-083)일 수 있다 — 한국어 출처 줄과 한국체육산업개발 표기만 확인
    expect((ko.content as { text: string }[])[0].text).toMatch(/\n출처: .*한국체육산업개발\(주\), /);
    await c.close();
  });
});
