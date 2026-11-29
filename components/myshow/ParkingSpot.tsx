"use client";

import { useTranslations } from "next-intl";
import { useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/Icon";
import { PARKING_KEY, PARKING_ZONES, readParking, writeParking, type ParkingSpot as Spot } from "@/lib/myshow";

const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  window.addEventListener("olpark-parking", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener("olpark-parking", cb);
  };
};
const snapshot = () => {
  try {
    return localStorage.getItem(PARKING_KEY);
  } catch {
    return null;
  }
};

/** "내 주차 위치 저장"(D-4) — 주차 구역(동2·남2·북2·그 밖)과 메모. 이 브라우저에만 저장하고 서버로 보내지 않는다. */
export function ParkingSpotButton() {
  const t = useTranslations("journey.parking");
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  const saved: Spot | null = raw ? readParking() : null;
  const dlg = useRef<HTMLDialogElement>(null);
  const [zone, setZone] = useState<string>(saved?.zone ?? PARKING_ZONES[0]);
  const [memo, setMemo] = useState(saved?.memo ?? "");
  const open = () => {
    setZone(saved?.zone ?? PARKING_ZONES[0]);
    setMemo(saved?.memo ?? "");
    dlg.current?.showModal();
  };
  return (
    <>
      <button type="button" onClick={open} aria-haspopup="dialog" className="chip text-xs">
        <Icon name="parking" className="h-4 w-4 text-brand-600" /> {saved ? t("saved", { zone: t(`zones.${saved.zone}`) }) : t("save")}
      </button>
      <dialog ref={dlg} className="sheet" aria-labelledby="parking-title">
        <form
          method="dialog"
          className="p-5"
          onSubmit={(e) => {
            e.preventDefault();
            writeParking({ zone, memo: memo.trim(), savedAt: new Date().toISOString() });
            dlg.current?.close();
          }}
        >
          <h3 id="parking-title" className="text-lg font-bold text-ink-900">
            {t("title")}
          </h3>
          <p className="muted mt-1 text-xs">{t("note")}</p>
          <fieldset className="mt-3">
            <legend className="text-sm font-semibold text-ink-900">{t("zone")}</legend>
            <div className="mt-1 grid grid-cols-2 gap-2">
              {PARKING_ZONES.map((z) => (
                <label key={z} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm ${zone === z ? "border-brand-600 bg-brand-50 font-semibold" : "border-[var(--line)]"}`}>
                  <input type="radio" name="zone" value={z} checked={zone === z} onChange={() => setZone(z)} className="accent-[var(--brand-600)]" />
                  {t(`zones.${z}`)}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="mt-3 block text-sm font-semibold text-ink-900">
            {t("memo")}
            <input value={memo} onChange={(e) => setMemo(e.target.value)} maxLength={60} className="mt-1 w-full rounded-xl border border-[var(--line)] px-3 py-2 text-base font-normal" />
          </label>
          <div className="mt-4 flex items-center justify-between gap-2">
            {saved ? (
              <button
                type="button"
                onClick={() => {
                  writeParking(null);
                  dlg.current?.close();
                }}
                className="text-sm font-semibold text-bad underline-offset-2 hover:underline"
              >
                {t("remove")}
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button type="button" onClick={() => dlg.current?.close()} className="chip">
                {t("cancel")}
              </button>
              <button type="submit" className="btn-primary rounded-xl px-4 py-2 text-sm">
                {t("saveBtn")}
              </button>
            </div>
          </div>
        </form>
      </dialog>
    </>
  );
}

export function useParkingSpot(): Spot | null {
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  return raw ? readParking() : null;
}
