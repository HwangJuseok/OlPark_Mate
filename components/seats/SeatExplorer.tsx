"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  VENUES,
  VIEW_CLASSES,
  hiddenSeats,
  nearestSeat,
  seatIndex,
  seatView,
  summarize,
  venueSeats,
  type Posture,
  type Layout,
  type Seat,
  type TierKey,
  type VenueId,
  type ViewResult,
} from "@/lib/seatview";
import { CLASS_COLOR, SeatScene, type SceneState } from "./SeatScene";

/**
 * 좌석 시야 체험 — 공연장 탭 · 3D(전체 보기: 시야 색 좌석 / 내 자리: 1인칭) · 예매한 자리 찾기 · 범례 · 시야 설명(소리로 듣기)
 * · 앞사람(앉아서/일어서서) · 무대 배치 점검(끝무대/돌출무대). 넓은 화면은 3D | 오른쪽 패널, 좁은 화면은 위아래.
 */
export function SeatExplorer({
  initialVenue = "kspodome",
  venues,
}: {
  initialVenue?: VenueId;
  venues: VenueId[];
}) {
  const t = useTranslations("seats");
  const [venueId, setVenueId] = useState<VenueId>(initialVenue);
  const [layout, setLayout] = useState<Layout>("end");
  const [posture, setPosture] = useState<Posture>("sit");
  const [selected, setSelected] = useState<number | null>(null);
  const [mode, setMode] = useState<"overview" | "seat">("overview");
  const [load, setLoad] = useState(false);
  const [scene, setScene] = useState<SceneState>("loading");
  const [hintClosed, setHintClosed] = useState(false);
  /** 내 자리 카드를 닫은 자리(다른 자리를 고르면 다시 보임) */
  const [cardClosedFor, setCardClosedFor] = useState<string | null>(null);
  const [big, setBig] = useState(false);
  const viewRef = useRef<HTMLDivElement>(null);
  /** 크게 보기 ↔ 보통: 지원 브라우저는 화면 전환 애니메이션(View Transitions)으로 패널이 미끄러지듯 자리를 옮긴다 */
  const toggleBig = (next: boolean) => {
    const apply = () => flushSync(() => setBig(next));
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { finished: Promise<void> };
    };
    const done = doc.startViewTransition
      ? doc.startViewTransition(apply).finished
      : (apply(), Promise.resolve());
    if (next)
      void done.then(() =>
        viewRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      );
  };
  useEffect(() => {
    if (!big) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && toggleBig(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const v = VENUES[venueId];
  const seats = venueSeats(venueId);
  const idx = useMemo(() => seatIndex(seats), [seats]);
  const byKey = useMemo(
    () => new Map(seats.map((s, i) => [s.key, i])),
    [seats],
  );
  const layouts = useMemo<Layout[]>(
    () => (v.stage ? ["end", "thrust"] : ["end"]),
    [v],
  );
  const results = useMemo(() => {
    const out = {} as Record<Layout, (ViewResult | null)[]>;
    for (const l of layouts) {
      const hid = hiddenSeats(v, seats, l);
      out[l] = seats.map((s, i) =>
        hid.has(i) ? null : seatView(v, s, l, posture),
      );
    }
    return out;
  }, [v, seats, posture, layouts]);
  const cur = results[layout];
  const classes = useMemo(() => cur.map((r) => r?.cls ?? null), [cur]);
  const summary = useMemo(
    () =>
      Object.fromEntries(
        layouts.map((l) => [l, summarize(results[l])]),
      ) as Record<Layout, ReturnType<typeof summarize>>,
    [results, layouts],
  );

  // 돌출무대로 바꿔 내 자리가 없어지면 가장 가까운 자리로
  const hidden = useMemo(
    () => new Set(cur.flatMap((r, i) => (r ? [] : [i]))),
    [cur],
  );
  const selIdx =
    selected !== null && hidden.has(selected)
      ? nearestSeat(seats, seats[selected].eye, hidden)
      : selected;
  const repSeats = useMemo(
    () =>
      v.reps.map((r) => ({ id: r.id, i: nearestSeat(seats, r.near, hidden) })),
    [v, seats, hidden],
  );

  const seatName = (s: Seat) =>
    t("seatName", {
      tier: t(`tier.${s.tier}`),
      section: s.section,
      row: s.row,
      num: s.num,
    });
  const goSeat = (i: number) => {
    setSelected(i);
    setMode("seat");
    setLoad(true);
  };
  const switchVenue = (id: VenueId) => {
    setVenueId(id);
    setSelected(null);
    setMode("overview");
    setLayout("end");
  };
  const sel = selIdx !== null ? seats[selIdx] : null;
  const res = selIdx !== null ? cur[selIdx] : null;

  return (
    <div className="@container">
      {venues.length > 1 && (
        <div
          role="tablist"
          aria-label={t("venueTabs")}
          className="mb-3 flex gap-1 rounded-xl bg-ink-50 p-1"
        >
          {venues.map((id) => (
            <button
              key={id}
              role="tab"
              type="button"
              aria-selected={id === venueId}
              onClick={() => switchVenue(id)}
              className={`flex-1 rounded-lg px-2 py-2 text-[14px] font-semibold whitespace-nowrap transition-colors sm:px-3 sm:text-[15px] ${id === venueId ? "bg-[var(--card)] text-ink-900 shadow-sm" : "text-ink-600 hover:text-ink-900"}`}
            >
              {t(`venue.${id}`)}
            </button>
          ))}
        </div>
      )}

      {/* 보통: 3D | 오른쪽 패널(찾기·범례·설명), 3D 아래 자세·배치.  크게 보기: 3D 가 가로 전체·더 높게, 나머지는 아래 3열로 */}
      <div
        className={`grid gap-3 [grid-template-areas:'view'_'finder'_'legend'_'report'_'ctrl'] ${
          big
            ? "@3xl:grid-cols-3 @3xl:[grid-template-areas:'view_view_view'_'finder_report_ctrl'_'legend_report_ctrl'] @3xl:grid-rows-[auto_auto_1fr]"
            : "@3xl:grid-cols-[minmax(0,1fr)_21rem] @3xl:grid-rows-[auto_auto_1fr_auto] @3xl:[grid-template-areas:'view_finder'_'view_legend'_'view_report'_'ctrl_report']"
        }`}
      >
        <div
          ref={viewRef}
          style={{ viewTransitionName: "seat-3d" }}
          className={`relative min-w-0 scroll-mt-20 overflow-hidden rounded-2xl bg-[#0b0e1a] text-white transition-[height] duration-500 ease-out [grid-area:view] ${
            big ? "h-[min(78vh,46rem)]" : "h-[24rem] @3xl:h-[33rem]"
          }`}
        >
          {load ? (
            <SeatScene
              venue={v}
              seats={seats}
              classes={classes}
              layout={layout}
              selected={selIdx}
              mode={mode}
              standing={posture === "stand"}
              onPick={goSeat}
              onState={setScene}
              label={t("viewLabel", { venue: t(`venue.${venueId}`) })}
            />
          ) : (
            <button
              type="button"
              onClick={() => setLoad(true)}
              className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white"
            >
              <span className="text-4xl" aria-hidden>
                🏟️
              </span>
              <span className="text-[17px] font-bold">
                {t("load", { venue: t(`venue.${venueId}`) })}
              </span>
              <span className="text-sm text-white/80">
                {t("size", { mb: v.sizeMB })}
              </span>
            </button>
          )}
          {load && scene !== "ready" && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center text-sm">
              {scene === "error" ? t("error") : t("loading")}
            </div>
          )}

          {/* 위 왼쪽 내 자리 카드 — ✕ 는 카드만 닫는다(시야 화면은 그대로, 다른 자리를 고르면 다시 보임) */}
          {load &&
            scene === "ready" &&
            mode === "seat" &&
            sel &&
            res &&
            cardClosedFor !== `${venueId}-${sel.key}` && (
              <div className="absolute top-16 left-3 flex max-w-[calc(100%-1.5rem)] sm:top-3 sm:max-w-[calc(100%-17rem)] items-start gap-2 rounded-xl bg-black/65 py-2.5 pr-2 pl-3.5 text-[13px] leading-snug backdrop-blur-sm">
                <div className="pointer-events-none min-w-0">
                  <p className="font-bold">
                    {t(`venue.${venueId}`)} · {seatName(sel)} ·{" "}
                    {posture === "stand" ? t("eyeStand") : t("eyeSit")}
                  </p>
                  <p className="mt-0.5 text-white/90">
                    {t("toCenter", { m: res.distance })}
                  </p>
                  <p className="mt-0.5 text-white/80">✋ {t("dragToLook")}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setCardClosedFor(`${venueId}-${sel.key}`)}
                  aria-label={t("cardClose")}
                  title={t("cardClose")}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/15 text-base font-bold hover:bg-white/30"
                >
                  ✕
                </button>
              </div>
            )}
          {/* 전체 보기 안내: 누르면 닫힘(다시 나오지 않음) */}
          {load && scene === "ready" && mode === "overview" && !hintClosed && (
            <button
              type="button"
              onClick={() => setHintClosed(true)}
              aria-label={t("hintClose")}
              className="absolute top-3 left-3 max-w-[calc(100%-10rem)] rounded-xl bg-black/65 px-3.5 py-2.5 text-left text-[13px] leading-snug backdrop-blur-sm hover:bg-black/75"
            >
              <span className="flex items-start gap-3">
                <span>
                  <span className="block font-bold">{t("overviewHint")}</span>
                  <span className="mt-0.5 block text-white/80">
                    ✋ {t("overviewDrag")}
                  </span>
                </span>
                <span aria-hidden className="text-white/70">
                  ✕
                </span>
              </span>
            </button>
          )}
          {/* 위 오른쪽: 크게 보기 · 전체 보기(내 자리에서 나가기 — 카메라가 날아서 돌아감) */}
          <div className="absolute top-3 right-3 flex gap-2">
            <button
              type="button"
              onClick={() => toggleBig(!big)}
              aria-pressed={big}
              className="flex h-10 items-center gap-1.5 rounded-full bg-black/65 px-3.5 text-[13px] font-semibold backdrop-blur-sm hover:bg-black/80"
            >
              <span aria-hidden className="text-base leading-none">
                {big ? "⤡" : "⤢"}
              </span>
              {big ? t("smaller") : t("bigger")}
            </button>
            {load && scene === "ready" && mode === "seat" && (
              <button
                type="button"
                onClick={() => setMode("overview")}
                aria-label={t("close")}
                className="flex h-10 items-center gap-1.5 rounded-full bg-black/65 px-3.5 text-[13px] font-semibold backdrop-blur-sm hover:bg-black/80"
              >
                <span aria-hidden>←</span> {t("overviewBtn")}
              </button>
            )}
          </div>

          {/* 아래: 대표 자리 바로 보기 */}
          <div className="absolute inset-x-3 bottom-3 rounded-xl bg-black/65 px-3 py-2 backdrop-blur-sm">
            <p className="mb-1.5 text-[12px] font-semibold text-white/85">
              {t("reps")}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {repSeats.map(({ id, i }) => {
                const on = mode === "seat" && selIdx === i;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => goSeat(i)}
                    aria-pressed={on}
                    className={`rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors ${on ? "bg-white text-ink-900" : "bg-white/15 text-white hover:bg-white/25"}`}
                  >
                    {t(`rep.${id}`)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div
          style={{ viewTransitionName: "seat-ctrl" }}
          className={`grid min-w-0 content-start gap-3 [grid-area:ctrl] ${big ? "" : "@lg:grid-cols-2"}`}
        >
          <PostureToggle posture={posture} setPosture={setPosture} />
          <LayoutCheck
            layouts={layouts}
            layout={layout}
            setLayout={setLayout}
            summary={summary}
          />
        </div>
        <div
          style={{ viewTransitionName: "seat-finder" }}
          className="min-w-0 [grid-area:finder]"
        >
          <SeatFinder
            key={venueId}
            tiers={v.tiers}
            idx={idx}
            onFind={(k) => byKey.get(k)}
            onGo={goSeat}
          />
        </div>
        <div
          style={{ viewTransitionName: "seat-legend" }}
          className="min-w-0 [grid-area:legend]"
        >
          <Legend counts={summary[layout].counts} />
        </div>
        <div
          style={{ viewTransitionName: "seat-report" }}
          className="flex min-w-0 flex-col [grid-area:report]"
        >
          <Report
            key={`${venueId}-${selIdx}-${posture}-${layout}`}
            seat={sel}
            res={res}
            venueId={venueId}
            seatName={sel ? seatName(sel) : ""}
            posture={posture}
          />
        </div>
      </div>
      <p className="muted mt-3 text-[12px] leading-relaxed">
        {t("note")} {v.stage ? t("stageAssumed") : t("stageReal")}
      </p>
    </div>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { v: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex gap-1 rounded-xl bg-ink-50 p-1"
    >
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={o.v === value}
          onClick={() => onChange(o.v)}
          className={`flex-1 rounded-lg px-2 py-1.5 text-[14px] font-semibold transition-colors ${o.v === value ? "bg-[var(--card)] text-ink-900 shadow-sm" : "text-ink-600 hover:text-ink-900"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function PostureToggle({
  posture,
  setPosture,
}: {
  posture: Posture;
  setPosture: (p: Posture) => void;
}) {
  const t = useTranslations("seats");
  return (
    <section className="rounded-2xl bg-ink-50 p-4" aria-labelledby="posture-h">
      <h3 id="posture-h" className="text-[15px] font-bold text-ink-900">
        {t("posture")}
      </h3>
      <p className="muted mt-0.5 mb-2.5 text-[13px]">{t("postureDesc")}</p>
      <Segmented
        value={posture}
        onChange={setPosture}
        label={t("posture")}
        options={[
          { v: "sit", label: t("postureSit") },
          { v: "stand", label: t("postureStand") },
        ]}
      />
    </section>
  );
}

function LayoutCheck({
  layouts,
  layout,
  setLayout,
  summary,
}: {
  layouts: Layout[];
  layout: Layout;
  setLayout: (l: Layout) => void;
  summary: Record<Layout, ReturnType<typeof summarize>>;
}) {
  const t = useTranslations("seats");
  return (
    <section className="rounded-2xl bg-ink-50 p-4" aria-labelledby="layout-h">
      <h3 id="layout-h" className="text-[15px] font-bold text-ink-900">
        {t("layoutTitle")}
      </h3>
      {layouts.length < 2 ? (
        <p className="muted mt-1 text-[13px] leading-relaxed">
          {t("layoutFixed", { p: summary.end.goodPct })}
        </p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {layouts.map((l) => {
            const s = summary[l];
            const on = l === layout;
            return (
              <li key={l}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setLayout(l)}
                  className={`w-full rounded-xl px-3 py-2 text-left transition-colors ${on ? "bg-[var(--card)] shadow-sm ring-2 ring-brand-500" : "hover:bg-[var(--card)]"}`}
                >
                  <span className="flex items-baseline justify-between gap-2 text-[14px]">
                    <span className="font-semibold text-ink-900">
                      {t(`layout.${l}`)}
                    </span>
                    <span className="text-ink-700">
                      {t("layoutGood", { p: s.goodPct })}
                    </span>
                  </span>
                  {/* 좌석 등급 분포 막대 */}
                  <span
                    className="mt-1.5 flex h-2 overflow-hidden rounded-full bg-ink-100"
                    aria-hidden
                  >
                    {VIEW_CLASSES.map((c) => (
                      <span
                        key={c}
                        style={{
                          width: `${(s.counts[c] / Math.max(1, s.total)) * 100}%`,
                          background: CLASS_COLOR[c],
                        }}
                      />
                    ))}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function SeatFinder({
  tiers,
  idx,
  onFind,
  onGo,
}: {
  tiers: TierKey[];
  idx: ReturnType<typeof seatIndex>;
  onFind: (key: string) => number | undefined;
  onGo: (i: number) => void;
}) {
  const t = useTranslations("seats");
  const [tier, setTier] = useState<TierKey>(tiers[0]);
  const ti = idx[tier]!;
  const [section, setSection] = useState(ti.sections[0]);
  const [row, setRow] = useState("1");
  const [num, setNum] = useState("1");
  const [err, setErr] = useState(false);
  const sec = ti.sections.includes(section) ? section : ti.sections[0];
  const rows = ti.rows[sec] ?? 1;
  const max = ti.max[`${sec}-${row}`];
  const field =
    "w-full rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 py-2 text-[15px] text-ink-900";
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const i = onFind(`${tier}-${sec}-${Number(row)}-${Number(num)}`);
    if (i === undefined) setErr(true);
    else {
      setErr(false);
      onGo(i);
    }
  };
  return (
    <form
      onSubmit={submit}
      className="rounded-2xl bg-ink-50 p-4"
      aria-labelledby="finder-h"
    >
      <h3 id="finder-h" className="mb-2.5 text-[15px] font-bold text-ink-900">
        {t("finder")}
      </h3>
      <Segmented
        value={tier}
        onChange={(x) => {
          setTier(x);
          setSection(idx[x]!.sections[0]);
          setRow("1");
          setNum("1");
          setErr(false);
        }}
        label={t("tierLabel")}
        options={tiers.map((x) => ({ v: x, label: t(`tier.${x}`) }))}
      />
      <div className="mt-2.5 grid grid-cols-3 gap-2">
        <label className="text-[12px] font-semibold text-ink-700">
          {t("section")}
          <select
            value={sec}
            onChange={(e) => setSection(e.target.value)}
            className={`${field} mt-1`}
          >
            {ti.sections.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[12px] font-semibold text-ink-700">
          {t("row")}
          <select
            value={row}
            onChange={(e) => setRow(e.target.value)}
            className={`${field} mt-1`}
          >
            {Array.from({ length: rows }, (_, i) => String(i + 1)).map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[12px] font-semibold text-ink-700">
          {t("num")}
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={max}
            value={num}
            onChange={(e) => setNum(e.target.value)}
            className={`${field} mt-1`}
          />
        </label>
      </div>
      {max ? (
        <p className="muted mt-1.5 text-[12px]">{t("numHint", { max })}</p>
      ) : null}
      {err && (
        <p
          role="alert"
          className="mt-1.5 text-[13px] font-semibold text-[var(--bad)]"
        >
          {t("notFound")}
        </p>
      )}
      <button className="btn-primary mt-3 w-full rounded-xl py-2.5 text-[15px] font-bold">
        {t("go")}
      </button>
    </form>
  );
}

function Legend({ counts }: { counts: Record<string, number> }) {
  const t = useTranslations("seats");
  return (
    <ul
      className="grid grid-cols-2 gap-x-3 gap-y-1.5 rounded-2xl bg-ink-50 px-4 py-3 text-[13px]"
      aria-label={t("legend")}
    >
      {VIEW_CLASSES.map((c) => (
        <li key={c} className="flex items-center gap-2">
          <span
            className="h-3 w-3 shrink-0 rounded-[4px]"
            style={{ background: CLASS_COLOR[c] }}
            aria-hidden
          />
          <span className="font-semibold text-ink-900">{t(`cls.${c}`)}</span>
          <span className="muted ml-auto tabular-nums">
            {t("count", { n: counts[c].toLocaleString() })}
          </span>
        </li>
      ))}
    </ul>
  );
}

const SPEECH_LANG: Record<string, string> = {
  ko: "ko-KR",
  en: "en-US",
  ja: "ja-JP",
  zh: "zh-CN",
};

function Report({
  seat,
  res,
  venueId,
  seatName,
  posture,
}: {
  seat: Seat | null;
  res: ViewResult | null;
  venueId: VenueId;
  seatName: string;
  posture: Posture;
}) {
  const t = useTranslations("seats");
  const locale = useLocale();
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => () => window.speechSynthesis?.cancel(), []); // 다른 자리로 바뀌면(key) 읽던 것 멈춤
  if (!seat || !res)
    return (
      <p className="muted flex-1 rounded-2xl bg-ink-50 p-4 text-[14px] leading-relaxed">
        {t("pickPrompt")}
      </p>
    );

  const lines: string[] = [];
  lines.push(
    res.sideDeg < 20
      ? t("desc.front")
      : res.sideDeg < 60
        ? t("desc.angled", { deg: res.sideDeg })
        : t("desc.side", { deg: res.sideDeg }),
  );
  lines.push(t("desc.dist", { m: res.distance }));
  if (res.downDeg >= 8) lines.push(t("desc.down", { deg: res.downDeg }));
  else if (res.downDeg <= -8) lines.push(t("desc.up"));
  if (res.side) lines.push(t("desc.sideStage"));
  if (res.front >= 0.25) lines.push(t("desc.frontMuch"));
  else if (res.front >= 0.05) lines.push(t("desc.frontSlight"));
  else lines.push(t("desc.clear"));
  if (res.distance >= 55) lines.push(t("desc.far"));
  if (posture === "stand" && res.front >= 0.05) lines.push(t("desc.standing"));
  const text = lines.join(" ");
  const tone =
    res.cls === "good"
      ? "pill-ok"
      : res.cls === "slight"
        ? "pill-warn"
        : "pill-bad";

  const speak = () => {
    const s = window.speechSynthesis;
    if (!s) return;
    if (speaking) {
      s.cancel();
      setSpeaking(false);
      return;
    }
    const u = new SpeechSynthesisUtterance(
      `${seatName}. ${t(`cls.${res.cls}`)}. ${text}`,
    );
    u.lang = SPEECH_LANG[locale] ?? "ko-KR";
    u.onend = () => setSpeaking(false);
    s.cancel();
    s.speak(u);
    setSpeaking(true);
  };
  const photoQuery = `${t(`photoVenue.${venueId}`)} ${t(`tier.${seat.tier}`)} ${seat.section}${t("sectionSuffix")} ${t("photoWord")}`;

  return (
    <section
      className="flex-1 rounded-2xl bg-ink-50 p-4"
      aria-live="polite"
      aria-labelledby="report-h"
    >
      <p className="muted text-[13px]">{t(`venue.${venueId}`)}</p>
      <h3 id="report-h" className="text-[18px] font-bold text-ink-900">
        {seatName}
      </h3>
      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        <span className={`pill ${tone}`}>
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ background: CLASS_COLOR[res.cls] }}
            aria-hidden
          />
          {t(`cls.${res.cls}`)} · {res.pct}%
        </span>
        <span className="pill bg-[var(--card)] text-ink-800">
          {t("toCenter", { m: res.distance })}
        </span>
      </div>
      <p className="mt-2.5 text-[14px] leading-relaxed text-ink-800">{text}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={speak}
          aria-pressed={speaking}
          className="rounded-lg bg-[var(--card)] px-3 py-2 text-[13px] font-semibold text-ink-900 shadow-sm hover:bg-ink-100"
        >
          🔊 {speaking ? t("stopListen") : t("listen")}
        </button>
        <a
          href={`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(photoQuery)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-lg bg-[var(--card)] px-3 py-2 text-[13px] font-semibold text-ink-900 shadow-sm hover:bg-ink-100"
        >
          📷 {t("photos")} ↗
        </a>
      </div>
    </section>
  );
}
