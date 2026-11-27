"use client";

import { useTranslations } from "next-intl";
import { createElement, useEffect, useRef, useState } from "react";
import { orbitFor, type VenueViews } from "@/lib/data/venueViews";

/**
 * 공연장 3D — 좌석별 시야 미리보기. <model-viewer> 웹 컴포넌트(three.js 기반).
 * 모델: 한국체육산업개발 '올림픽공원 공연장 실감형 콘텐츠'(설계용 COLLADA)를 경량화한 GLB.
 * 좌석 버튼을 누르면 카메라가 그 좌석 위치로 가서 무대(가정 위치)를 바라본다(lib/data/venueViews.ts).
 * 모바일 데이터 사용을 고려해 사용자가 버튼을 눌렀을 때만 내려받는다.
 */
const OVERVIEW = { orbit: "35deg 58deg 62%", target: "auto", fov: "28deg" };

export function VenueModel({
  src,
  sizeMB,
  title,
  views,
}: {
  src: string;
  sizeMB: number;
  title: string;
  views?: VenueViews;
}) {
  const t = useTranslations("event");
  const [ready, setReady] = useState(false);
  const [load, setLoad] = useState(false);
  const [active, setActive] = useState<string>("overview");
  const mvRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!load) return;
    import("@google/model-viewer")
      .then(() => setReady(true))
      .catch(() => setReady(false));
  }, [load]);

  const stageAttr = views
    ? `${views.stage[0]}m ${views.stage[1]}m ${views.stage[2]}m`
    : "";

  function go(id: string) {
    setActive(id);
    const mv = mvRef.current;
    if (!mv) return;
    if (id === "overview" || !views) {
      mv.setAttribute("camera-target", OVERVIEW.target);
      mv.setAttribute("camera-orbit", OVERVIEW.orbit);
      mv.setAttribute("field-of-view", OVERVIEW.fov);
      mv.setAttribute("auto-rotate", "");
      return;
    }
    const v = views.views.find((x) => x.id === id);
    if (!v) return;
    mv.removeAttribute("auto-rotate");
    mv.setAttribute("camera-target", stageAttr);
    mv.setAttribute("camera-orbit", orbitFor(views.stage, v.eye).orbit);
    mv.setAttribute("field-of-view", "50deg"); // 사람 눈에 가까운 화각
  }

  if (!load) {
    return (
      <button
        type="button"
        onClick={() => setLoad(true)}
        className="flex h-56 w-full flex-col items-center justify-center gap-2 rounded-xl border border-brand-100 bg-brand-50 text-brand-700"
      >
        <span className="text-3xl" aria-hidden>
          ⛶
        </span>
        <span className="font-semibold">{t("load3d")}</span>
        <span className="text-xs text-ink-700">
          {t("size", { mb: sizeMB })}
        </span>
      </button>
    );
  }
  if (!ready)
    return (
      <div className="grid h-72 place-items-center rounded-xl bg-ink-50 text-sm">
        {t("loading3d")}
      </div>
    );

  const activeView = views?.views.find((v) => v.id === active);
  return (
    <div>
      {views && (
        <div
          className="mb-3 flex flex-wrap gap-1.5"
          role="group"
          aria-label={t("seatPick")}
        >
          {["overview", ...views.views.map((v) => v.id)].map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={active === id}
              onClick={() => go(id)}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold ${active === id ? "btn-primary" : "bg-ink-50 text-ink-800 hover:bg-ink-100"}`}
            >
              {t(`seat.${id}`)}
            </button>
          ))}
        </div>
      )}
      <div className="relative">
        {createElement(
          "model-viewer",
          {
            ref: mvRef,
            src,
            alt: title,
            "camera-controls": "",
            "auto-rotate": "",
            "touch-action": "pan-y",
            "shadow-intensity": "0.6",
            exposure: "1.1",
            "camera-orbit": OVERVIEW.orbit,
            "field-of-view": OVERVIEW.fov,
            "min-camera-orbit": "auto 0deg 1m",
            "max-camera-orbit": "auto 180deg 400m",
            "interpolation-decay": "120",
            style: {
              width: "100%",
              height: "26rem",
              background: "#edfaf2",
              borderRadius: "0.75rem",
            },
          },
          views
            ? createElement(
                "div",
                {
                  slot: "hotspot-stage",
                  "data-position": stageAttr,
                  "data-normal": "0m 1m 0m",
                  className:
                    "pointer-events-none rounded-full bg-[#d92d20] px-2.5 py-1 text-xs font-bold whitespace-nowrap text-white shadow",
                },
                `🎤 ${t("stage")}`,
              )
            : null,
        )}
        {activeView && views && (
          <p className="absolute bottom-3 left-3 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-white">
            {t("seatDistance", {
              m: orbitFor(views.stage, activeView.eye).distance,
            })}
          </p>
        )}
      </div>
      {views && <p className="muted mt-2 text-xs">{t("stageNote")}</p>}
    </div>
  );
}
