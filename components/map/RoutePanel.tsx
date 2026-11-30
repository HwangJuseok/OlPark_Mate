"use client";

import dynamic from "next/dynamic";
import { useLocale } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { stationAccess, stationPoint, venueAccess } from "@/lib/data/venueAccess";
import { VENUE_MAP } from "@/lib/data/venues";
import { routeView, tmapStart, type OsmFeature, type TmapResult } from "@/lib/map/routeView";
import { lineLabel, mw, stationName } from "@/lib/map/stationNames";
import { useStepFree } from "@/lib/map/useStepFree";
import type { Lang } from "@/lib/tools/types";
import type { MapMarker } from "./LeafletMap";

const LeafletMap = dynamic(() => import("./LeafletMap"), { ssr: false, loading: () => <div className="skeleton h-64 w-full sm:h-80" aria-hidden /> });

/**
 * 역 → 공연장 경로 지도 패널(C-2). 주 경로는 TMAP 실시간(서버 함수, 저장 안 함), 못 받으면 OSM 계산 경로를 "OSM 기준"으로,
 * 그것도 없는 역은 저장본 거리·시간만(경로 선 없음, D-075). 선택 규칙은 lib/map/routeView.ts. 챗봇·MCP 도구는 이 패널의 경로를 쓰지 않는다.
 * "지도를 불러오지 못했어요"는 지도 라이브러리·타일이 실패할 때(onError)만 뜬다.
 */
export function RoutePanel({ venue, title }: { venue?: string; title?: string }) {
  const lang = useLocale() as Lang;
  const [stepFree, setStepFree] = useStepFree();
  const kind = stepFree ? "stepFree" : "normal";
  const acc = venueAccess(venue);
  const v = venue ? VENUE_MAP[venue] : undefined;
  // 저장본에 있는 역 모두(걷는 시간 순). 새 역 데이터가 아직 없는 배포에서는 있는 역만 나온다(F-14)
  const stations = useMemo(() => (acc ? acc.routes.map((r) => r.station) : []), [acc]);
  const [station, setStation] = useState<string | null>(null);
  const st = station && stations.includes(station) ? station : stations[0];
  // 결과는 요청 키와 함께 둔다 — 키가 다르면 '불러오는 중'(effect 안에서 setState 를 바로 부르지 않기 위해)
  const key = `${venue}|${st}|${kind}`;
  const [res, setRes] = useState<{ key: string; osm: OsmFeature | null; tmap: TmapResult } | null>(null);
  const [mapErr, setMapErr] = useState(false);

  useEffect(() => {
    if (!venue || !st || !acc) return;
    let dead = false;
    (async () => {
      let best: OsmFeature | null = null;
      let t: TmapResult = { source: "osm", reason: "error" };
      try {
        const r = await fetch(`/api/route-map/osm?${new URLSearchParams({ venue, station: st, kind })}`).then((x) => x.json());
        const fs = (r.features ?? []) as OsmFeature[];
        best = fs.find((f) => f.properties.best) ?? fs[0] ?? null;
      } catch {
        /* OSM 파일이 없어도 TMAP 은 시도한다 */
      }
      try {
        const saved = acc.routes.find((x) => x.station === st);
        const from = tmapStart(best, stepFree, stationPoint(st), stationAccess(st), saved);
        if (from) t = (await fetch("/api/route-map", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ from, to: { lat: acc.lat, lon: acc.lon }, stepFree }) }).then((x) => x.json())) as TmapResult;
        else t = { source: "osm", reason: "no-start" };
      } catch {
        /* 아래에서 OSM·저장본으로 */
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
  const saved = acc.routes.find((x) => x.station === st);
  const view = routeView(cur?.tmap ?? null, osm, saved, stepFree);
  const line = view.line;
  const fromType = view.fromType;
  const fromLabel = osm
    ? fromType === "exit"
      ? mw("exit", lang, { n: osm.properties.fromLabel.replace(/\D/g, "") || "?" })
      : mw(fromType, lang)
    : fromType === "exit"
      ? ""
      : mw(fromType, lang);
  const a = stationAccess(st);
  const stPt = stationPoint(st);
  const start = line.length ? { lat: line[0][1], lon: line[0][0] } : stepFree ? (saved?.stepFree?.from ?? a?.elevators[0] ?? stPt) : stPt;
  const markers: MapMarker[] = [
    ...(start ? [{ lat: start.lat, lon: start.lon, kind: "start" as const, label: `${stationName(st, lang)} ${fromLabel}`.trim() }] : []),
    { lat: acc.lat, lon: acc.lon, kind: "venue" as const, label: vName },
    ...(a?.elevators ?? []).map((e) => ({ ...e, kind: "elevator" as const, label: `${stationName(st, lang)} ${mw("elevator", lang)}` })),
    ...(a?.lifts ?? []).map((e) => ({ ...e, kind: "lift" as const, label: `${stationName(st, lang)} ${mw("lift", lang)}` })),
  ];
  const useTmap = view.source === "tmap";
  const attribution = useTmap ? `${mw("osmAttr", lang)} · ${mw("srcTmap", lang)}` : mw("osmAttr", lang);
  const srcLabel = view.source === "tmap" ? mw("srcTmap", lang) : view.source === "osm" ? mw("srcOsm", lang) : view.source === "saved" ? mw("srcSaved", lang) : "";
  const note = cur && view.source === "osm" ? mw("osmNote", lang) : cur && view.source === "saved" ? mw("savedNote", lang) : cur && view.source === "none" ? mw("noRoute", lang) : "";
  const loading = !cur;
  const stepsText: string[] = useTmap && lang === "ko" && view.steps.length ? view.steps : [`${stationName(st, lang)} ${fromLabel}`.trim(), ...view.via, `${vName} ${mw("entrance", lang)}`];
  const distText = view.distanceM != null && view.timeMin != null ? `${view.distanceM.toLocaleString()} m · ${mw("minutes", lang, { n: view.timeMin })}` : "";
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
      </div>
      {/* 출발 역: 걷는 시간 순 칩 — 노선 색 점 + 호선 + 걷는 시간, 가장 가까운 역에 표시. 좁은 화면에서는 줄바꿈 */}
      {stations.length > 1 && (
        <div role="group" aria-label={mw("stationPick", lang)}>
          <p className="muted mb-1 text-2xs">{mw("stationPick", lang)}</p>
          <div className="flex flex-wrap gap-1.5">
            {stations.map((s, i) => {
              const r = acc.routes.find((x) => x.station === s)!;
              const min = stepFree ? (r.stepFree?.timeMin ?? r.timeMin) : r.timeMin;
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={s === st}
                  onClick={() => setStation(s)}
                  className={`tap flex min-h-11 flex-col items-start justify-center rounded-[var(--radius-control)] border px-3 py-1 text-left ${s === st ? "chip-on border-[var(--brand-400)]" : "border-[var(--line)] bg-[var(--card)] text-ink-800"}`}
                >
                  <span className="flex items-center gap-1.5 text-sm font-semibold leading-tight">
                    <span aria-hidden className="flex gap-0.5">
                      {r.lines.split("·").map((l) => (
                        <span key={l} className="inline-block h-2.5 w-2.5 rounded-full outline outline-1 outline-[var(--line)]" style={{ background: `var(--subway-${l})` }} />
                      ))}
                    </span>
                    {stationName(s, lang)}
                    {i === 0 && <span className="pill pill-ok !px-1.5 !py-0 text-2xs">{mw("nearest", lang)}</span>}
                  </span>
                  <span className={`text-2xs leading-tight ${s === st ? "" : "muted"}`}>
                    {lineLabel(r.lines, lang)} · {mw("minutes", lang, { n: min })}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      {/* 넓은 컨테이너(≥48rem)에서만 지도 옆에 단계 안내, 좁으면 아래 */}
      <div className="grid gap-3 @3xl:grid-cols-[minmax(0,1fr)_260px]">
        <div>
          {loading ? (
            <div className="skeleton flex h-64 items-center justify-center text-sm text-ink-600 sm:h-80" role="status">
              {mw("loading", lang)}
            </div>
          ) : !mapErr ? (
            <LeafletMap line={line} kind={kind} markers={markers} attribution={attribution} ariaLabel={`${stationName(st, lang)} → ${vName}${srcLabel ? ` (${srcLabel})` : ""}`} onError={() => setMapErr(true)} />
          ) : (
            <p className="rounded-xl bg-ink-50 p-3 text-sm text-ink-700">{mw("mapFailed", lang)}</p>
          )}
          <dl className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-ink-700" aria-label={mw("legend", lang)}>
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
          <p className="text-2xs text-ink-600">
            {srcLabel}
            {note && (srcLabel ? ` — ${note}` : note)}
          </p>
          <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-ink-800">
            {stepsText.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
          <p className="muted mt-2 text-2xs">{mw("rememberNote", lang)}</p>
        </div>
      </div>
    </section>
  );
}
