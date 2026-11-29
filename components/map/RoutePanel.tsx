"use client";

import dynamic from "next/dynamic";
import { useLocale } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { stationAccess, venueAccess } from "@/lib/data/venueAccess";
import { VENUE_MAP } from "@/lib/data/venues";
import { mw, stationName } from "@/lib/map/stationNames";
import { useStepFree } from "@/lib/map/useStepFree";
import type { Lang } from "@/lib/tools/types";
import type { MapMarker } from "./LeafletMap";

const LeafletMap = dynamic(() => import("./LeafletMap"), { ssr: false, loading: () => <div className="h-64 w-full animate-pulse rounded-xl bg-ink-50 sm:h-80" aria-hidden /> });

type OsmFeature = { properties: { fromType: "exit" | "elevator" | "lift"; fromLabel: string; distanceM: number; timeMin: number; via: string[]; best: boolean }; geometry: { coordinates: [number, number][] } };
type Tmap = { source: "tmap"; distanceM: number; timeMin: number; geometry: [number, number][]; steps: string[] } | { source: "osm"; reason: string };

/**
 * 역 → 공연장 경로 지도 패널(C-2). 주 경로는 TMAP 실시간(서버 함수, 저장 안 함), 못 받으면 OSM 계산 경로를 "OSM 기준"으로.
 * 거리·시간·단계 안내는 그린 선과 같은 출처에서 온다. 챗봇·MCP 도구는 이 패널의 경로를 쓰지 않는다.
 */
export function RoutePanel({ venue, title }: { venue?: string; title?: string }) {
  const lang = useLocale() as Lang;
  const [stepFree, setStepFree] = useStepFree();
  const kind = stepFree ? "stepFree" : "normal";
  const acc = venueAccess(venue);
  const v = venue ? VENUE_MAP[venue] : undefined;
  const stations = useMemo(() => (acc ? acc.routes.map((r) => r.station).slice(0, 2) : []), [acc]);
  const [station, setStation] = useState<string | null>(null);
  const st = station && stations.includes(station) ? station : stations[0];
  // 결과는 요청 키와 함께 둔다 — 키가 다르면 '불러오는 중'(effect 안에서 setState 를 바로 부르지 않기 위해)
  const key = `${venue}|${st}|${kind}`;
  const [res, setRes] = useState<{ key: string; osm: OsmFeature | null; tmap: Tmap } | null>(null);
  const [mapErr, setMapErr] = useState(false);

  useEffect(() => {
    if (!venue || !st || !acc) return;
    let dead = false;
    (async () => {
      let best: OsmFeature | null = null;
      let t: Tmap = { source: "osm", reason: "error" };
      try {
        const r = await fetch(`/api/route-map/osm?${new URLSearchParams({ venue, station: st, kind })}`).then((x) => x.json());
        const fs = (r.features ?? []) as OsmFeature[];
        best = fs.find((f) => f.properties.best) ?? fs[0] ?? null;
        const from = best ? { lon: best.geometry.coordinates[0][0], lat: best.geometry.coordinates[0][1] } : null;
        if (from) t = (await fetch("/api/route-map", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ from, to: { lat: acc.lat, lon: acc.lon }, stepFree }) }).then((x) => x.json())) as Tmap;
        else t = { source: "osm", reason: "no-start" };
      } catch {
        /* 아래에서 OSM 폴백으로 */
      }
      if (!dead) setRes({ key, osm: best, tmap: t });
    })();
    return () => {
      dead = true;
    };
  }, [venue, st, kind, stepFree, acc, key]);

  if (!acc || !v || !st) return null;
  const vName = lang === "ko" ? v.nameKo : v.nameEn;
  const cur = res && res.key === key ? res : null;
  const osm = cur?.osm ?? null;
  const tmap = cur?.tmap ?? null;
  const useTmap = tmap?.source === "tmap";
  const line = useTmap ? tmap.geometry : (osm?.geometry.coordinates ?? []);
  const distanceM = useTmap ? tmap.distanceM : osm?.properties.distanceM;
  const timeMin = useTmap ? tmap.timeMin : osm?.properties.timeMin;
  const fromType = osm?.properties.fromType ?? (stepFree ? "elevator" : "exit");
  const fromLabel = osm
    ? fromType === "exit"
      ? mw("exit", lang, { n: osm.properties.fromLabel.replace(/\D/g, "") || "?" })
      : mw(fromType, lang)
    : "";
  const a = stationAccess(st);
  const markers: MapMarker[] = [
    ...(line.length ? [{ lat: line[0][1], lon: line[0][0], kind: "start" as const, label: `${stationName(st, lang)} ${fromLabel}` }] : []),
    { lat: acc.lat, lon: acc.lon, kind: "venue" as const, label: vName },
    ...(a?.elevators ?? []).map((e) => ({ ...e, kind: "elevator" as const, label: `${stationName(st, lang)} ${mw("elevator", lang)}` })),
    ...(a?.lifts ?? []).map((e) => ({ ...e, kind: "lift" as const, label: `${stationName(st, lang)} ${mw("lift", lang)}` })),
  ];
  const attribution = useTmap ? `${mw("osmAttr", lang)} · ${mw("srcTmap", lang)}` : mw("osmAttr", lang);
  const srcLabel = useTmap ? mw("srcTmap", lang) : mw("srcOsm", lang);
  const loading = !cur;
  const stepsText: string[] = useTmap && lang === "ko" && tmap.steps.length ? tmap.steps : [`${stationName(st, lang)} ${fromLabel}`, ...(osm?.properties.via ?? []), `${vName} ${mw("entrance", lang)}`];
  const distText = distanceM != null && timeMin != null ? `${distanceM.toLocaleString()} m · ${mw("minutes", lang, { n: timeMin })}` : "";
  const btn = (on: boolean) => `rounded-full px-3 py-1.5 text-sm font-semibold ${on ? "bg-brand-600 text-white" : "border border-[var(--line)] bg-[var(--card)] text-ink-800"}`;

  return (
    <section aria-label={title ?? `${stationName(st, lang)} → ${vName}`} className="@container space-y-2">
      {title && <p className="text-sm font-semibold text-ink-900">{title}</p>}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={mw("legend", lang)}>
        <button type="button" aria-pressed={!stepFree} onClick={() => setStepFree(false)} className={btn(!stepFree)}>
          {mw("normal", lang)}
        </button>
        <button type="button" aria-pressed={stepFree} onClick={() => setStepFree(true)} className={btn(stepFree)}>
          {mw("stepFree", lang)}
        </button>
        {stations.length > 1 && (
          <span className="ml-auto flex gap-1">
            {stations.map((s) => (
              <button key={s} type="button" aria-pressed={s === st} onClick={() => setStation(s)} className={`chip text-xs ${s === st ? "font-bold" : ""}`}>
                {stationName(s, lang)}
              </button>
            ))}
          </span>
        )}
      </div>
      {/* 넓은 컨테이너(≥48rem)에서만 지도 옆에 단계 안내, 좁으면 아래 */}
      <div className="grid gap-3 @3xl:grid-cols-[minmax(0,1fr)_260px]">
        <div>
          {loading ? (
            <div className="flex h-64 items-center justify-center rounded-xl bg-ink-50 text-sm text-ink-600 sm:h-80" role="status">
              {mw("loading", lang)}
            </div>
          ) : line.length && !mapErr ? (
            <LeafletMap line={line} kind={kind} markers={markers} attribution={attribution} ariaLabel={`${stationName(st, lang)} → ${vName} (${srcLabel})`} onError={() => setMapErr(true)} />
          ) : (
            <p className="rounded-xl bg-ink-50 p-3 text-sm text-ink-700">{mw("mapFailed", lang)}</p>
          )}
          <dl className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-700" aria-label={mw("legend", lang)}>
            <div className="flex items-center gap-1">
              <span aria-hidden className="inline-block h-0 w-7 border-t-4 border-brand-600" />
              <dt className="sr-only">{mw("normal", lang)}</dt>
              <dd>{mw("normal", lang)}</dd>
            </div>
            <div className="flex items-center gap-1">
              <span aria-hidden className="inline-block h-0 w-7 border-t-4 border-dotted border-brand-600" />
              <dd>{mw("stepFree", lang)}</dd>
            </div>
            <div className="flex items-center gap-1">
              <span aria-hidden className="olpark-pin olpark-pin-elevator">EV</span>
              <dd>{mw("elevator", lang)}</dd>
            </div>
            <div className="flex items-center gap-1">
              <span aria-hidden className="olpark-pin olpark-pin-lift">LIFT</span>
              <dd>{mw("lift", lang)}</dd>
            </div>
          </dl>
        </div>
        <div className="text-sm">
          <p className="font-semibold text-ink-900">
            {mw("steps", lang)} {distText && <span className="font-normal text-ink-700">· {distText}</span>}
          </p>
          <p className="text-[11px] text-ink-600">
            {srcLabel}
            {!useTmap && tmap && ` — ${mw("osmNote", lang)}`}
          </p>
          <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-ink-800">
            {stepsText.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
          <p className="muted mt-2 text-[11px]">{mw("rememberNote", lang)}</p>
        </div>
      </div>
    </section>
  );
}
