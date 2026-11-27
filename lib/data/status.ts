import "server-only";
import { access } from "node:fs/promises";
import path from "node:path";
import { adapters, type AdapterKey } from "./index";
import { DATASETS, hasEnv } from "./registry";
import type { DataMode, DatasetInfo } from "./types";

export interface DatasetStatus {
  info: DatasetInfo;
  mode: DataMode | "none";
  count: number | null;
  keyConfigured: boolean;
  note?: string;
  fetchedAt?: string;
}

const exists = (p: string) =>
  access(path.join(/* turbopackIgnore: true */ process.cwd(), p))
    .then(() => true)
    .catch(() => false);

/** 전체 데이터셋의 런타임 연결 상태 (/developers, /admin 품질 리포트) */
export async function datasetStatuses(): Promise<DatasetStatus[]> {
  return Promise.all(
    DATASETS.map(async (info): Promise<DatasetStatus> => {
      const keyConfigured = hasEnv(info);
      const a = adapters[info.key as AdapterKey];
      if (a) {
        try {
          const ds = await a.loadChecked(); // 저장본을 먼저 주는 데이터도 실시간 확인을 기다려(최대 8초) 상태를 정확히
          return { info, mode: ds.items.length ? ds.source.mode : "none", count: ds.items.length, keyConfigured, note: ds.source.note, fetchedAt: ds.source.fetchedAt };
        } catch (e) {
          return { info, mode: "none", count: null, keyConfigured, note: String(e) };
        }
      }
      if (info.tier === "X") {
        const live = info.key === "openMeteo" || keyConfigured;
        return { info, mode: live ? "live" : "none", count: null, keyConfigured, note: live ? undefined : "key not configured" };
      }
      if (await exists(`data/processed/${info.key}.json`)) return { info, mode: "file", count: null, keyConfigured };
      if (await exists(`data/fixtures/${info.key}.json`)) return { info, mode: "fixture", count: null, keyConfigured };
      return { info, mode: "none", count: null, keyConfigured };
    })
  );
}
