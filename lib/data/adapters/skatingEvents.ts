import { createAdapter } from "../adapter";
import type { CenterEvent } from "../types";

/* 파일데이터(CSV) 기반: data/raw/skatingEvents.csv → scripts/process-raw.ts → data/processed/skatingEvents.json */
/** 스케이트장 이벤트 — 헤더: 순번,스케이트장이벤트일련번호,제목,이벤트시작일자,이벤트종료일자,마감구분,파일경로,등록일자 */
export const skatingEvents = createAdapter<never, CenterEvent>({ key: "skatingEvents", ttl: 86400 });
