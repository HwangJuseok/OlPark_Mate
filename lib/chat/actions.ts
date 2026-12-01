import type { ToolResult } from "@/lib/tools/types";
import { kakaoRoute, venueAccess } from "@/lib/data/venueAccess";

/**
 * 답 아래 행동 버튼(2026-12-01) — 도구 결과의 실제 값(좌표·전화번호·경로 출발점)으로만 만든다. 값이 없으면 버튼도 없다.
 *  - map: 시설·공영주차장 좌표의 지도 링크(OpenStreetMap)
 *  - stepFree: 역 엘리베이터·리프트 좌표 → 공연장 좌표 카카오맵 길찾기(역 접근 도구에 계단 없는 길이 있을 때만)
 *  - call: 도구 데이터·요약에 적힌 전화번호
 */
export interface ChatAction {
  kind: "map" | "stepFree" | "call";
  name: string;
  href: string;
}

const osm = (lat: number, lon: number) => `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=18/${lat}/${lon}`;
const TEL = /0\d{1,2}-\d{3,4}-\d{4}/g;

export function replyActions(results: { tool: string; r: ToolResult }[]): ChatAction[] {
  const out: ChatAction[] = [];
  const seen = new Set<string>();
  const add = (a: ChatAction) => {
    if (!seen.has(a.href)) {
      seen.add(a.href);
      out.push(a);
    }
  };
  for (const { tool, r } of results) {
    const d = (r.data ?? {}) as Record<string, unknown>;
    if (tool === "find_facilities") {
      type F = { place: string; detail?: string; lat?: number; lon?: number };
      const list = ((d.nearest as F[] | undefined)?.length ? (d.nearest as F[]) : []).slice(0, 3);
      for (const f of list) if (f.lat && f.lon) add({ kind: "map", name: `${f.place}${f.detail ? ` ${f.detail}` : ""}`, href: osm(f.lat, f.lon) });
    }
    if (tool === "get_station_access") {
      type Rt = { stationName?: string; station: string; timeMin: number; stepFree?: { timeMin: number; from?: { lat: number; lon: number } } };
      const v = typeof d.venue === "string" ? venueAccess(d.venue) : undefined;
      const best = ((d.routes as Rt[] | undefined) ?? []).filter((x) => x.stepFree?.from).sort((a, b) => a.stepFree!.timeMin - b.stepFree!.timeMin)[0];
      if (v && best?.stepFree?.from)
        add({ kind: "stepFree", name: `${best.stationName ?? best.station} → ${String(d.poiName ?? "")}`.trim(), href: kakaoRoute({ name: `${best.station}역 엘리베이터`, ...best.stepFree.from }, { name: String(d.poiName ?? d.venue), lat: v.lat, lon: v.lon }) });
    }
    if (tool === "get_parking_status" && d.parkBusy) {
      type Lot = { name: string; lat?: number; lon?: number; tel?: string; free?: number };
      const lots = ((d.publicLots as Lot[] | undefined) ?? []).filter((l) => l.free === undefined || l.free > 0).slice(0, 2);
      for (const l of lots) {
        if (l.lat && l.lon) add({ kind: "map", name: l.name, href: osm(l.lat, l.lon) });
        if (l.tel) add({ kind: "call", name: `${l.name} ${l.tel}`, href: `tel:${l.tel}` });
      }
    }
    if (tool === "search_lost_items" || tool === "search_faq") {
      for (const tel of [...new Set(r.summary.match(TEL) ?? [])].slice(0, 2)) add({ kind: "call", name: tel, href: `tel:${tel}` });
    }
  }
  return out.slice(0, 4);
}
