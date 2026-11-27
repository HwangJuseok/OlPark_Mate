import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { datasetInfo } from "@/lib/data/registry";
import type { SourceMeta } from "@/lib/data/types";
import type { ExitModel } from "./types";

let cache: ExitModel | null = null;

export async function loadExitModel(): Promise<ExitModel | null> {
  if (cache) return cache;
  try {
    cache = JSON.parse(await readFile(path.join(/* turbopackIgnore: true */ process.cwd(), "data/processed/exit-model.json"), "utf8")) as ExitModel;
    return cache;
  } catch {
    return null;
  }
}

/** 모델 출처: 실데이터면 file, 합성이면 fixture 로 표시 */
export function modelSources(m: ExitModel): SourceMeta[] {
  const mode = m.basis === "real" ? "file" : "fixture";
  const note = m.basis === "real" ? undefined : "시연용 합성 데이터 기반 모델 (실데이터 승인 후 재생성)";
  // 실제 학습에 쓴 입출차 데이터: 2025 전체(inout2025) 또는 2024-07(inout)
  const inoutKey = m.inputs.source.includes("inout2025") ? "inout2025" : "inout";
  return [inoutKey, "linked", "eventsEn"].map((k) => {
    const i = datasetInfo(k);
    return { key: i.key, dataset: i.nameKo, provider: i.provider, url: i.url, fetchedAt: m.generatedAt, mode: k === "eventsEn" ? "file" : mode, note: k === "eventsEn" ? undefined : note };
  });
}
