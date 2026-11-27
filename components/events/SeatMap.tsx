"use client";

import { useTranslations } from "next-intl";
import {
  ARENA,
  RING_RADII,
  SECTIONS,
  STAGE,
  type Row,
  type Section,
} from "@/lib/data/venueSeats";

/**
 * KSPO DOME 좌석 배치도(위에서 본 그림). 무대는 위쪽.
 * 구역을 누르면 선택되고, 1·2층은 앞·중간·뒤 열을 고른다. 플로어는 블록 자체가 위치.
 */
const PX = 3; // 1m = 3px
const C = 200; // 그림 중심(px)
const sx = (x: number) => C + (x - ARENA.cx) * PX;
const sy = (z: number) => C + (z - ARENA.cz) * PX;

/** 방위각(0=아래, +90=오른쪽)·반경으로 그림 좌표 */
function pt(r: number, aDeg: number) {
  const a = (aDeg * Math.PI) / 180;
  return [C + r * PX * Math.sin(a), C + r * PX * Math.cos(a)];
}
function sectorPath(r0: number, r1: number, a0: number, a1: number) {
  const [x0, y0] = pt(r1, a0);
  const [x1, y1] = pt(r1, a1);
  const [x2, y2] = pt(r0, a1);
  const [x3, y3] = pt(r0, a0);
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  // 방위각이 커지는 방향 = 화면에서 반시계(아래→오른쪽) → sweep 0
  return `M${x0},${y0} A${r1 * PX},${r1 * PX} 0 ${large} 0 ${x1},${y1} L${x2},${y2} A${r0 * PX},${r0 * PX} 0 ${large} 1 ${x3},${y3} Z`;
}

export function SeatMap({
  section,
  row,
  onPick,
}: {
  section: Section;
  row: Row;
  onPick: (s: Section, r: Row) => void;
}) {
  const t = useTranslations("event");
  const fill = (s: Section) =>
    s.id === section.id
      ? "var(--color-brand-solid)"
      : s.tier === "floor"
        ? "var(--ink-100)"
        : s.tier === "lower"
          ? "#8fdfae"
          : "#c6efd5";
  return (
    <div>
      <svg
        viewBox="0 0 400 400"
        className="mx-auto block w-full max-w-[22rem]"
        role="group"
        aria-label={t("seatMapLabel")}
      >
        {/* 2층·1층 구역 */}
        {SECTIONS.filter((s) => s.tier !== "floor").map((s) => {
          const rr = RING_RADII[s.tier as "lower" | "upper"];
          const [lx, ly] = pt((rr.r0 + rr.r1) / 2, (s.a0! + s.a1!) / 2);
          return (
            <g key={s.id}>
              <path
                d={sectorPath(rr.r0, rr.r1, s.a0!, s.a1!)}
                fill={fill(s)}
                stroke="var(--card)"
                strokeWidth={1.5}
                role="button"
                tabIndex={0}
                aria-label={s.label}
                aria-pressed={s.id === section.id}
                className="cursor-pointer outline-none hover:opacity-80 focus-visible:opacity-70"
                onClick={() => onPick(s, row)}
                onKeyDown={(e) =>
                  (e.key === "Enter" || e.key === " ") &&
                  (e.preventDefault(), onPick(s, row))
                }
              />
              <text
                x={lx}
                y={ly + 4}
                textAnchor="middle"
                className="pointer-events-none text-[11px] font-bold"
                fill={s.id === section.id ? "#fff" : "#191f28"}
              >
                {s.id.split("-")[1]}
              </text>
            </g>
          );
        })}
        {/* 바닥 */}
        <circle
          cx={C}
          cy={C}
          r={ARENA.floorR * PX}
          fill="var(--ink-50)"
          stroke="var(--line)"
        />
        {/* 플로어 블록 */}
        {SECTIONS.filter((s) => s.tier === "floor").map((s) => (
          <g key={s.id}>
            <rect
              x={sx(s.rect!.x0) + 1}
              y={sy(s.rect!.z0) + 1}
              width={(s.rect!.x1 - s.rect!.x0) * PX - 2}
              height={(s.rect!.z1 - s.rect!.z0) * PX - 2}
              rx={4}
              fill={fill(s)}
              role="button"
              tabIndex={0}
              aria-label={s.label}
              aria-pressed={s.id === section.id}
              className="cursor-pointer outline-none hover:opacity-80 focus-visible:opacity-70"
              onClick={() => onPick(s, row)}
              onKeyDown={(e) =>
                (e.key === "Enter" || e.key === " ") &&
                (e.preventDefault(), onPick(s, row))
              }
            />
            <text
              x={sx((s.rect!.x0 + s.rect!.x1) / 2)}
              y={sy((s.rect!.z0 + s.rect!.z1) / 2) + 4}
              textAnchor="middle"
              className="pointer-events-none text-[10px] font-bold"
              fill={s.id === section.id ? "#fff" : "#191f28"}
            >
              {s.id.split("-")[1]}
            </text>
          </g>
        ))}
        {/* 무대 */}
        <rect
          x={sx(STAGE.x0)}
          y={sy(STAGE.zBack)}
          width={(STAGE.x1 - STAGE.x0) * PX}
          height={(STAGE.zFront - STAGE.zBack) * PX}
          rx={4}
          fill="#d92d20"
        />
        <text
          x={C}
          y={sy((STAGE.zBack + STAGE.zFront) / 2) + 5}
          textAnchor="middle"
          className="text-[13px] font-bold"
          fill="#fff"
        >
          {t("stage")}
        </text>
      </svg>
      {section.tier !== "floor" && (
        <div
          className="mt-2 flex items-center justify-center gap-1.5"
          role="group"
          aria-label={t("rowPick")}
        >
          <span className="muted mr-1 text-xs">{t("rowPick")}</span>
          {(["front", "mid", "back"] as Row[]).map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={row === r}
              onClick={() => onPick(section, r)}
              className={`rounded-full px-3 py-1 text-sm font-semibold ${row === r ? "btn-primary" : "bg-ink-50 text-ink-800 hover:bg-ink-100"}`}
            >
              {t(`row.${r}`)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
