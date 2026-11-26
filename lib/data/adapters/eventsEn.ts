import { createAdapter } from "../adapter";
import type { EventItem } from "../types";

/* 파일데이터(CSV) 기반: data/raw/eventsEn.csv → scripts/process-raw.ts → data/processed/eventsEn.json */
/** 영문 공연정보 — 헤더: 일련번호,공연제목,조회수,상세주소,공연이미지,공연일자 (연간) */
export const eventsEn = createAdapter<never, EventItem>({ key: "eventsEn", ttl: 86400 });
