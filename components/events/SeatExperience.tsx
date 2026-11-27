"use client";

import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";
import { SECTIONS, type Row, type Section } from "@/lib/data/venueSeats";
import { SeatMap } from "./SeatMap";
import { SeatViewer, type SeatReport } from "./SeatViewer";

/** 좌석 배치도에서 자리를 고르면 → 3D 1인칭 시야 + "이 자리에서는 이렇게 보여요" 설명 */
export function SeatExperience({
  src,
  sizeMB,
}: {
  src: string;
  sizeMB: number;
}) {
  const t = useTranslations("event");
  const [section, setSection] = useState<Section>(
    SECTIONS.find((s) => s.id === "lower-5")!,
  );
  const [row, setRow] = useState<Row>("mid");
  const [load, setLoad] = useState(false);
  const [report, setReport] = useState<SeatReport | null>(null);
  const pick = useCallback((s: Section, r: Row) => {
    setSection(s);
    setRow(r);
    setLoad(true); // 자리를 고르면 3D 를 불러온다(사용자 행동으로만 내려받음)
  }, []);
  const onReport = useCallback((r: SeatReport | null) => setReport(r), []);
  const seatName =
    section.tier === "floor"
      ? section.label
      : `${section.label} ${t(`row.${row}`)}`;

  return (
    <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
      <div>
        <p className="mb-2 text-sm font-semibold text-ink-900">
          {t("seatMapTitle")}
        </p>
        <SeatMap section={section} row={row} onPick={pick} />
        <p className="muted mt-2 text-[11px] leading-relaxed">
          {t("seatMapNote")}
        </p>
      </div>
      <div className="min-w-0">
        {load ? (
          <SeatViewer
            src={src}
            section={section}
            row={row}
            onReport={onReport}
          />
        ) : (
          <button
            type="button"
            onClick={() => setLoad(true)}
            className="flex h-[22rem] w-full flex-col items-center justify-center gap-2 rounded-xl bg-[#0b0e1a] text-white sm:h-[26rem]"
          >
            <span className="text-3xl" aria-hidden>
              🎤
            </span>
            <span className="font-semibold">
              {t("seeFromSeat", { seat: seatName })}
            </span>
            <span className="text-xs text-white/80">
              {t("size", { mb: sizeMB })}
            </span>
          </button>
        )}
        <SeatReportCard
          seat={seatName}
          report={report}
          loading={load && !report}
        />
      </div>
    </div>
  );
}

function SeatReportCard({
  seat,
  report: r,
  loading,
}: {
  seat: string;
  report: SeatReport | null;
  loading: boolean;
}) {
  const t = useTranslations("event");
  if (loading) return <p className="muted mt-3 text-sm">{t("calcView")}</p>;
  if (!r) return null;
  const verdict = !r.screenFacing
    ? "sideStage"
    : r.visiblePct < 60
      ? "blocked"
      : r.distance < 25
        ? "close"
        : r.distance < 45
          ? "good"
          : r.distance < 65
            ? "far"
            : "veryFar";
  const tone =
    verdict === "blocked" || verdict === "veryFar" || verdict === "sideStage"
      ? "pill-warn"
      : "pill-ok";
  const angle =
    r.sideDeg < 25
      ? t("angle.front")
      : r.sideDeg < 60
        ? t("angle.angled", { deg: r.sideDeg })
        : t("angle.side", { deg: r.sideDeg });
  return (
    <div className="mt-3 rounded-2xl bg-ink-50 p-4">
      <p className="muted text-xs">{seat}</p>
      <div className="mt-0.5 flex flex-wrap items-center gap-2">
        <span className="text-[20px] font-bold text-ink-900">
          {t(`verdict.${verdict}`)}
        </span>
        <span className={`pill ${tone}`}>
          {t("reportVisible", { p: r.visiblePct })}
        </span>
        <span className="pill bg-[var(--card)] text-ink-800">
          {t("seatDistance", { m: r.distance })}
        </span>
      </div>
      <ul className="mt-2 space-y-1 text-[13px] leading-relaxed text-ink-800">
        <li>• {angle}</li>
        <li>
          •{" "}
          {r.downDeg > 3
            ? t("reportDown", { deg: r.downDeg })
            : t("reportLevel")}
        </li>
        <li>• {t("reportPerson", { p: r.personPct })}</li>
        {r.screenFacing && r.visiblePct < 90 && <li>• {t("reportBlocked")}</li>}
        <li>• {t(`tip.${verdict}`)}</li>
      </ul>
      <p className="muted mt-2 text-[11px]">{t("stageNote")}</p>
    </div>
  );
}
