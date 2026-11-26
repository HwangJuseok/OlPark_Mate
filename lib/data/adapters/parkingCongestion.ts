import { createAdapter } from "../adapter";
import type { CongestionRecord } from "../types";

/* 파일데이터(CSV) 기반: data/raw/parkingCongestion.csv → scripts/process-raw.ts → data/processed/parkingCongestion.json */
/** 주차장 혼잡도 — 헤더: 일련번호,주차장아이디,주차구역,혼잡도,등록일,등록시간 (월간) */
export const parkingCongestion = createAdapter<never, CongestionRecord>({ key: "parkingCongestion", ttl: 86400 });
