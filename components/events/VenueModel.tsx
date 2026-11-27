"use client";

import { useTranslations } from "next-intl";
import { createElement, useEffect, useState } from "react";

/**
 * 공연장 3D 미리보기 — <model-viewer> 웹 컴포넌트 (three.js 기반).
 * 모델: 한국체육산업개발 '올림픽공원 공연장 실감형 콘텐츠'(Sketchfab 설계용 COLLADA 475MB)를
 * scripts/convert-3d.py + gltf-transform 으로 35만 면·KHR_mesh_quantization GLB(약 7.9MB)로 경량화.
 * 모바일 데이터 사용을 고려해 사용자가 버튼을 눌렀을 때만 내려받는다.
 */
export function VenueModel({ src, sizeMB, title }: { src: string; sizeMB: number; title: string }) {
  const t = useTranslations("event");
  const [ready, setReady] = useState(false);
  const [load, setLoad] = useState(false);

  useEffect(() => {
    if (!load) return;
    import("@google/model-viewer").then(() => setReady(true)).catch(() => setReady(false));
  }, [load]);

  if (!load) {
    return (
      <button type="button" onClick={() => setLoad(true)} className="flex h-56 w-full flex-col items-center justify-center gap-2 rounded-xl bg-brand-50 text-brand-700 border border-brand-100">
        <span className="text-3xl" aria-hidden>
          ⛶
        </span>
        <span className="font-semibold">{t("load3d")}</span>
        <span className="text-xs text-ink-700">{t("size", { mb: sizeMB })}</span>
      </button>
    );
  }
  if (!ready) return <div className="grid h-72 place-items-center rounded-xl bg-ink-50 text-sm">{t("loading3d")}</div>;
  return createElement("model-viewer", {
    src,
    alt: title,
    "camera-controls": "",
    "auto-rotate": "",
    "touch-action": "pan-y",
    "shadow-intensity": "0.6",
    exposure: "1.1",
    "camera-orbit": "35deg 58deg 62%",
    "field-of-view": "28deg",
    style: { width: "100%", height: "20rem", background: "#edfaf2", borderRadius: "0.75rem" },
  });
}
