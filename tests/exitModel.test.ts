import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { ExitModel } from "@/lib/model/types";

/** 커밋된 출차 모델(data/processed/exit-model.json)이 README·화면에 적은 내용과 맞는지 */
const model = JSON.parse(readFileSync("data/processed/exit-model.json", "utf8")) as ExitModel;

describe("출차 모델", () => {
  it("실데이터로 학습했다", () => {
    expect(model.basis).toBe("real");
    expect(model.inputs.records).toBeGreaterThan(2_000_000);
  });
  it("규모 3 × 요일유형 2 × 날씨 2 = 12개 곡선, 각 0~120분(13칸) 대기", () => {
    expect(Object.keys(model.curves)).toHaveLength(12);
    for (const c of Object.values(model.curves)) {
      expect(c.wait.p50).toHaveLength(13);
      expect(c.exits.p50).toHaveLength(12);
      c.wait.p90.forEach((v, i) => expect(v).toBeGreaterThanOrEqual(c.wait.p50[i])); // 혼잡 시 ≥ 보통
    }
  });
  it("홀드아웃에서 기준 모델(평균 곡선)보다 오차가 작다 — README '출차 모델 정확도'", () => {
    const v = model.validation;
    expect(v.events).toBeGreaterThan(10);
    expect(v.maeExitsPer10min).toBeLessThan(v.baselineMae);
    expect(v.method).toBe("kopisScale");
    const mean = v.comparison?.find((c) => c.method === "mean")?.mae;
    expect(mean).toBe(v.baselineMae);
  });
});

describe("출차 모델 검증 확장(docs/model-validation.md)", () => {
  const v = JSON.parse(readFileSync("data/processed/exit-validation.json", "utf8"));
  it("기준 a(평균 곡선)·채택 MAE 가 모델 파일의 값과 같다", () => {
    expect(v.methods.mean.mae).toBe(model.validation.baselineMae);
    expect(v.methods.chosen.mae).toBe(model.validation.maeExitsPer10min);
  });
  it("부트스트랩 4,000회·시드 고정, 기준 모델 3개에 Holm 보정", () => {
    expect(v.bootstrap.resamples).toBe(4000);
    expect(v.tests.mae.map((t: { base: string }) => t.base)).toEqual(["mean", "prev", "seat"]);
    for (const t of v.tests.mae) expect(t.pHolm).toBeGreaterThanOrEqual(t.p);
  });
});
