/** data/processed/exit-model.json 스키마 (scripts/build-exit-model.ts 가 생성) */
export type Scale = "small" | "medium" | "large";
export type Weather = "clear" | "rain";
export type DayKind = "weekday" | "weekend";

export interface ExitCurve {
  /** 학습에 쓰인 행사 수 */
  n: number;
  /** 어떤 키에서 가져왔는지 (표본 부족 시 상위 그룹으로 폴백) */
  from: string;
  /** 종료 후 10분 단위 초과 출차 대수 (k=0..11 → 0~120분) */
  exits: { p50: number[]; p90: number[] };
  /** 종료 후 t=0,10,...,120분에 출차를 시작할 때 예상 대기(분) */
  wait: { p50: number[]; p90: number[] };
  /** 종료 후 120분까지 행사 관련 출차 총량 */
  total: { p50: number; p90: number };
}

export interface PostEvent {
  date: string;
  title: string;
  venue?: string;
  scale: Scale;
  dayType: DayKind;
  weather: Weather;
  estEnd: string; // HH:MM (출차 급증 시점에서 역추정)
  endMethod: "surge" | "kopis" | "linked-window" | "assumed";
  actual: number[];
  predicted: number[];
  mae: number;
  actualClearMin: number;
  predictedClearMin: number;
}

export interface ExitModel {
  basis: "real" | "synthetic";
  generatedAt: string;
  inputs: {
    records: number;
    excludedMissingExit: number;
    /** 원본이 잘려 기록이 일부만 있는 날(제외) */
    incompleteDaysExcluded?: number;
    days: number;
    eventDays: number;
    eventsUsed: number;
    source: string;
  };
  assumptions: Record<string, string | number>;
  capacityPerMin: number;
  binMinutes: 10;
  curves: Record<string, ExitCurve>;
  /** 행사일 시간대별 주차 점유(대) p50 — 만차 예상시각 계산용, 24시간 x 6 bin */
  occupancy: Record<string, number[]>;
  occupancyCapacityEst: number;
  validation: {
    holdout: string;
    events: number;
    maeExitsPer10min: number;
    baselineMae: number;
    maeClearMin: number;
    /** 고른 예측 방법(kopisScale | seatScaled) — 학습 기간 안 검증으로 고름 */
    method?: string;
    /** 홀드아웃에서 방법별 10분당 출차 MAE (mean=기준 모델, old=KOPIS 이전) */
    comparison?: { method: string; mae: number }[];
    /** 방법 고르기에 쓴 학습 기간 안 검증 MAE */
    innerValidation?: Record<string, number>;
  };
  postEvents: PostEvent[];
}
