import type { OpsForecast } from "@/lib/tools/ops";

type Lang = "ko" | "en" | "ja" | "zh";
const T = {
  overlap: { ko: "⚠ 공연 겹침", en: "⚠ Overlapping shows", ja: "⚠ 公演重複", zh: "⚠ 演出重叠" },
  seats: { ko: "좌석 합", en: "Seats combined", ja: "座席計", zh: "座位合计" },
  advice: {
    ko: (o: string, s: number) => `권고(가정): 임시주차장 ${o} 개방 · 안내 인력 +${s}명`,
    en: (o: string, s: number) => `Suggested (assumption): open overflow lot at ${o} · +${s} staff`,
    ja: (o: string, s: number) => `推奨(仮定): 臨時駐車場 ${o} 開放 · 案内 +${s}名`,
    zh: (o: string, s: number) => `建议(假设): ${o} 开放临时停车场 · 引导人员 +${s}`,
  },
  full: { ko: "고점유일 비율(공연 있는 날)", en: "High-occupancy day rate (show days)", ja: "高占有日の割合(公演日)", zh: "高占用日比例(演出日)" },
  fullDef: {
    ko: (t: number, p: number) => `공원 전체 재차가 하루 중 한 번이라도 ${t.toLocaleString()}대 이상인 날입니다(주차장이 꽉 찼다는 뜻은 아님). 모델 확률 ${p}%는 이 비율보다 낫지 않아 참고용입니다.`,
    en: (t: number, p: number) => `Days when park-wide occupancy reaches ${t.toLocaleString()} cars at any hour (not a full lot). The model's ${p}% is not better than this rate — reference only.`,
    ja: (t: number, p: number) => `全体の在車が一度でも${t.toLocaleString()}台以上の日(満車の意味ではない)。モデル${p}%は改善なし(参考)。`,
    zh: (t: number, p: number) => `全园在车曾达${t.toLocaleString()}辆以上的日子(不代表停满)。模型${p}%无改进(仅供参考)。`,
  },
  fullBasis: {
    ko: (b: number, n: number, m: string, d: number, hb: number, bb: number, sig: boolean) => `이 확률대 홀드아웃 실제 고점유율 ${b}(${n}일) · ${m}, 학습 ${d}일 · 홀드아웃 Brier ${hb} vs 평균 ${bb} — ${sig ? "유의한 개선" : "유의하지 않음"}`,
    en: (b: number, n: number, m: string, d: number, hb: number, bb: number, sig: boolean) => `Holdout high-occupancy rate in this band ${b} (${n} days) · ${m}, ${d} training days · holdout Brier ${hb} vs average ${bb} — ${sig ? "significant" : "not significant"}`,
    ja: (b: number, n: number, m: string, d: number, hb: number, bb: number, sig: boolean) => `この確率帯の実績高占有率 ${b}(${n}日) · ${m} · Brier ${hb} vs 平均 ${bb} — ${sig ? "有意" : "有意でない"}`,
    zh: (b: number, n: number, m: string, d: number, hb: number, bb: number, sig: boolean) => `该概率段实际高占用率 ${b}(${n}天) · ${m} · Brier ${hb} vs 平均 ${bb} — ${sig ? "显著" : "不显著"}`,
  },
  now: { ko: "실시간 보정(공연 중)", en: "Live nowcast (during the show)", ja: "実時間補正(公演中)", zh: "实时修正(演出中)" },
  nowTxt: {
    ko: (a: string, p: number, t: number, w: string, x: number, lo: number, hi: number) => `${a} 세 구역 ${p}대(평소 ${t}대) → 종료 후 3시간(${w}) 출차 약 ${x}대 · 80% 구간 ${lo}~${hi}`,
    en: (a: string, p: number, t: number, w: string, x: number, lo: number, hi: number) => `${a}: ${p} cars in 3 zones (usual ${t}) → ~${x} cars leave in the 3 h after the end (${w}) · 80% interval ${lo}–${hi}`,
    ja: (a: string, p: number, t: number, w: string, x: number, lo: number, hi: number) => `${a} 3区域 ${p}台(平常 ${t}) → 終了後3時間(${w}) 出庫 約${x}台 · 80%区間 ${lo}~${hi}`,
    zh: (a: string, p: number, t: number, w: string, x: number, lo: number, hi: number) => `${a} 三区 ${p}辆(平时 ${t}) → 结束后3小时(${w}) 驶出约${x}辆 · 80%区间 ${lo}~${hi}`,
  },
  pre: { ko: "공연 시작 +30분 전에는 사전 모델, 이후에는 실시간 보정을 씁니다.", en: "Before show start +30 min the pre-show model is used; after that, the live nowcast.", ja: "開演+30分前は事前モデル、以降は実時間補正。", zh: "开演+30分钟前用事前模型，之后用实时修正。" },
};

export function OpsAlerts({ f, lang }: { f: OpsForecast; lang: Lang }) {
  const o = f.overlap, p = f.fullProb, n = f.nowcast;
  return (
    <div className="my-2 space-y-2 text-sm">
      {o && (
        <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-2 text-ink-900">
          <p className="font-semibold">{T.overlap[lang]}</p>
          <ul className="text-xs">
            {o.shows.map((s) => (
              <li key={s.venue + s.start}>• {s.start} {s.venueName} — {s.title} ({s.seats.toLocaleString()})</li>
            ))}
          </ul>
          <p className="text-xs">{T.seats[lang]} {o.seatsSum.toLocaleString()} · {T.advice[lang](o.overflowOpenAt, o.extraStaff)}</p>
        </div>
      )}
      {p && (
        <div className="rounded-xl bg-ink-50 p-2">
          <p>
            <b>{T.full[lang]} {Math.round(p.baseRate * 100)}%</b>
          </p>
          <p className="muted text-[11px]">{T.fullDef[lang](p.threshold, Math.round(p.probability * 100))}</p>
          <p className="muted text-[11px]">{T.fullBasis[lang](p.calibration.observed ?? 0, p.calibration.n, p.basis.model, p.basis.trainDays, p.basis.holdoutBrier, p.basis.baseBrier, p.basis.significant)}</p>
        </div>
      )}
      {n && (
        <div className="rounded-xl bg-brand-50 p-2">
          <p className="font-semibold">{T.now[lang]}</p>
          <p className="text-xs">{T.nowTxt[lang](n.input.at, n.input.parkingSum, n.input.typical, n.window, n.total3h, n.pi80[0], n.pi80[1])}</p>
        </div>
      )}
      <p className="muted text-[11px]">{T.pre[lang]}</p>
    </div>
  );
}
