import { createAdapter } from "../adapter";
import type { LawnArea } from "../types";

/* 파일데이터(CSV) 기반: data/raw/lawn.csv → scripts/process-raw.ts → data/processed/lawn.json */
/** 잔디시설정보 — 헤더: 순서,장소,개방시간,개방내용,링크 */
export const lawn = createAdapter<never, LawnArea>({ key: "lawn", ttl: 86400 });
