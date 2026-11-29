"use client";

import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";

export type MapMarker = { lat: number; lon: number; kind: "start" | "venue" | "elevator" | "lift"; label: string };

/**
 * Leaflet 지도(지도 패널 전용, 늦게 불러옴). OSM 표준 타일 + 경로 선 + 출발·도착·엘리베이터·리프트 표시.
 *  - 일반 길: 실선 / 계단 없는 길: 굵은 점선 (색만으로 구분하지 않는다 — 범례·♿ 표시는 RoutePanel 이 붙인다)
 *  - 타일 출처는 지도 위 attribution 으로 항상 보인다(OSM 타일 사용 정책).
 */
export default function LeafletMap({
  line,
  kind,
  markers,
  attribution,
  ariaLabel,
  onError,
}: {
  line: [number, number][]; // [lon, lat]
  kind: "normal" | "stepFree";
  markers: MapMarker[];
  attribution: string;
  ariaLabel: string;
  onError?: (e: unknown) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const sig = `${kind}|${line.length}|${line[0]?.join(",")}|${line.at(-1)?.join(",")}|${markers.map((m) => `${m.kind}${m.lat.toFixed(5)}`).join(";")}`;
  useEffect(() => {
    let map: import("leaflet").Map | undefined;
    let cancelled = false;
    (async () => {
      try {
        const L = (await import("leaflet")).default;
        if (cancelled || !ref.current) return;
        map = L.map(ref.current, { scrollWheelZoom: false, attributionControl: true, zoomControl: true });
        map.attributionControl.setPrefix(false);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution }).addTo(map);
        const latlngs = line.map(([lon, lat]) => [lat, lon] as [number, number]);
        // 흰 테두리(배경과 대비) + 본 선. 경로 선이 없는 역(저장본 거리만, D-075)은 표식만 그린다
        let main: import("leaflet").Polyline | null = null;
        if (latlngs.length >= 2) {
          L.polyline(latlngs, { color: "#ffffff", weight: kind === "stepFree" ? 11 : 9, opacity: 0.9, lineCap: "round", lineJoin: "round" }).addTo(map);
          main = L.polyline(latlngs, {
            color: "#0c8541",
            weight: kind === "stepFree" ? 7 : 5,
            dashArray: kind === "stepFree" ? "2 14" : undefined,
            lineCap: "round",
            lineJoin: "round",
          }).addTo(map);
        }
        const icon = (m: MapMarker) =>
          L.divIcon({
            className: "",
            html: `<span class="olpark-pin olpark-pin-${m.kind}" aria-hidden="true">${m.kind === "start" ? "●" : m.kind === "venue" ? "★" : m.kind === "elevator" ? "EV" : "LIFT"}</span>`,
            iconSize: m.kind === "elevator" || m.kind === "lift" ? [30, 18] : [22, 22],
            iconAnchor: m.kind === "elevator" || m.kind === "lift" ? [15, 9] : [11, 11],
          });
        for (const m of markers) L.marker([m.lat, m.lon], { icon: icon(m), title: m.label, alt: m.label, keyboard: false }).addTo(map).bindTooltip(m.label, { direction: "top", offset: [0, -10] });
        const bounds = main ? main.getBounds() : L.latLngBounds(markers.filter((m) => m.kind === "start" || m.kind === "venue").map((m) => [m.lat, m.lon] as [number, number]));
        if (bounds.isValid()) map.fitBounds(bounds, { padding: [28, 28], maxZoom: 17 });
      } catch (e) {
        onError?.(e);
      }
    })();
    return () => {
      cancelled = true;
      map?.remove();
    };
    // sig 가 선·표식의 변화를 모두 담는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, attribution]);
  return <div ref={ref} className="olpark-map h-64 w-full overflow-hidden rounded-xl border border-[var(--line)] sm:h-80" role="region" aria-label={ariaLabel} />;
}
