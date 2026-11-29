import type { OpsForecast } from "@/lib/tools/ops";

type Lang = "ko" | "en" | "ja" | "zh";
const DOC = "https://github.com/HwangJuseok/OlPark_Mate/blob/main/docs";
const T = {
  overlap: { ko: "⚠ 공연 겹침", en: "⚠ Overlapping shows", ja: "⚠ 公演重複", zh: "⚠ 演出重叠" },
  seats: { ko: "좌석 합", en: "Seats combined", ja: "座席計", zh: "座位合计" },
  advice: {
    ko: (o: string, s: number) => `[운영자 겹침 규칙] 임시주차장 ${o} 개방 권고 · 안내 인력 +${s}명`,
    en: (o: string, s: number) => `[Operator overlap rule] open the overflow lot at ${o} · +${s} staff`,
    ja: (o: string, s: number) => `[運営者の重複規則] 臨時駐車場 ${o} 開放推奨 · 案内 +${s}名`,
    zh: (o: string, s: number) => `[运营者重叠规则] 建议 ${o} 开放临时停车场 · 引导人员 +${s}`,
  },
  rule: {
    ko: (l: number, s: number, c: boolean) => `규칙: 첫 공연 시작 ${l}분 전 개방 · 겹친 공연장 1곳 늘 때마다 +${s}명. ${c ? "운영자가 정한 값" : "운영자가 정하는 값(기본값 예시) — 데이터에서 나온 값이 아닙니다"}. 위 칸에서 바꿀 수 있어요.`,
    en: (l: number, s: number, c: boolean) => `Rule: open ${l} min before the first start · +${s} staff per additional overlapping venue. ${c ? "Set by the operator" : "Operator-set value (example default) — not derived from data"}. Change it above.`,
    ja: (l: number, s: number, c: boolean) => `規則: 最初の開演${l}分前に開放 · 重なる会場1か所ごとに+${s}名。${c ? "運営者の設定値" : "運営者が決める値(既定例)・データ由来ではありません"}。上で変更できます。`,
    zh: (l: number, s: number, c: boolean) => `规则: 首场开演前${l}分钟开放 · 每多一个重叠场馆+${s}人。${c ? "运营者设定值" : "由运营者设定(默认示例)，并非来自数据"}。可在上方修改。`,
  },
  full: { ko: "고점유일 비율(공연 있는 날)", en: "High-occupancy day rate (show days)", ja: "高占有日の割合(公演日)", zh: "高占用日比例(演出日)" },
  fullDef: {
    ko: (t: number) => `2025 학습 기간에 공원 전체 재차가 하루 중 한 번이라도 ${t.toLocaleString()}대 이상이었던 날의 비율입니다(주차장이 꽉 찼다는 뜻은 아님).`,
    en: (t: number) => `Share of 2025 training-period days when park-wide occupancy reached ${t.toLocaleString()} cars at any hour (not a full lot).`,
    ja: (t: number) => `2025年学習期間に全体の在車が一度でも${t.toLocaleString()}台以上だった日の割合(満車の意味ではない)。`,
    zh: (t: number) => `2025年训练期内全园在车曾达${t.toLocaleString()}辆以上的日子比例(不代表停满)。`,
  },
  more: { ko: "검증", en: "Validation", ja: "検証", zh: "验证" },
  now: { ko: "실시간 보정(공연 중)", en: "Live nowcast (during the show)", ja: "実時間補正(公演中)", zh: "实时修正(演出中)" },
  nowTxt: {
    ko: (a: string, p: number, t: number, w: string, x: number, lo: number, hi: number) => `${a} 세 구역 ${p}대(평소 ${t}대) → 종료 후 3시간(${w}) 출차 약 ${x}대 · 80% 구간 ${lo}~${hi}`,
    en: (a: string, p: number, t: number, w: string, x: number, lo: number, hi: number) => `${a}: ${p} cars in 3 zones (usual ${t}) → ~${x} cars leave in the 3 h after the end (${w}) · 80% interval ${lo}–${hi}`,
    ja: (a: string, p: number, t: number, w: string, x: number, lo: number, hi: number) => `${a} 3区域 ${p}台(平常 ${t}) → 終了後3時間(${w}) 出庫 約${x}台 · 80%区間 ${lo}~${hi}`,
    zh: (a: string, p: number, t: number, w: string, x: number, lo: number, hi: number) => `${a} 三区 ${p}辆(平时 ${t}) → 结束后3小时(${w}) 驶出约${x}辆 · 80%区间 ${lo}~${hi}`,
  },
  nowNote: {
    ko: "사전 등록 분석에서는 평균 곡선보다 오차가 작았지만, 연속 공연 묶음 단위 재분석에서는 확정되지 않았습니다.",
    en: "In the pre-registered analysis its error was lower than the average curve, but a more conservative re-analysis by consecutive-show runs did not confirm it.",
    ja: "事前登録の分析では平均曲線より誤差が小さかったが、連続公演単位の再分析では確定していません。",
    zh: "预先登记的分析中误差低于平均曲线，但按连续演出分组的保守再分析未能确认。",
  },
  pre: { ko: "공연 시작 +30분 전에는 사전 모델, 이후에는 실시간 보정을 씁니다.", en: "Before show start +30 min the pre-show model is used; after that, the live nowcast.", ja: "開演+30分前は事前モデル、以降は実時間補正。", zh: "开演+30分钟前用事前模型，之后用实时修正。" },
};

export function OpsAlerts({ f, lang }: { f: OpsForecast; lang: Lang }) {
  const o = f.overlap, p = f.fullProb, n = f.nowcast;
  return (
    <div className="my-2 space-y-2 text-sm">
      {o && (
        <div role="alert" className="rounded-xl border border-[var(--warn)] bg-[var(--warn-bg)] p-2 text-[var(--fg)]">
          <p className="font-semibold">{T.overlap[lang]}</p>
          <ul className="text-xs">
            {o.shows.map((s) => (
              <li key={s.venue + s.start}>• {s.start} {s.venueName} — {s.title} ({s.seats.toLocaleString()})</li>
            ))}
          </ul>
          <p className="text-xs">{T.seats[lang]} {o.seatsSum.toLocaleString()} · {T.advice[lang](o.overflowOpenAt, o.extraStaff)}</p>
          <p className="muted text-2xs">{T.rule[lang](o.rule.overflowLeadMin, o.rule.extraStaffPerVenue, o.rule.custom)}</p>
        </div>
      )}
      {p && (
        <div className="rounded-xl bg-ink-50 p-2">
          <p>
            <b>{T.full[lang]} {Math.round(p.baseRate * 100)}%</b>
          </p>
          <p className="muted text-2xs">
            {T.fullDef[lang](p.threshold)}{" "}
            <a className="underline" href={`${DOC}/ops-validation.md`} target="_blank" rel="noreferrer">{T.more[lang]}</a>
          </p>
        </div>
      )}
      {n && (
        <div className="rounded-xl bg-brand-50 p-2">
          <p className="font-semibold">{T.now[lang]}</p>
          <p className="text-xs">{T.nowTxt[lang](n.input.at, n.input.parkingSum, n.input.typical, n.window, n.total3h, n.pi80[0], n.pi80[1])}</p>
          <p className="muted text-2xs">
            {T.nowNote[lang]}{" "}
            <a className="underline" href={`${DOC}/review-checks.md`} target="_blank" rel="noreferrer">{T.more[lang]}</a>
          </p>
        </div>
      )}
      <p className="muted text-2xs">{T.pre[lang]}</p>
    </div>
  );
}
