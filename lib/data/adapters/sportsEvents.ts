import { createAdapter } from "../adapter";
import type { CenterEvent } from "../types";

/* 파일데이터(CSV) 기반: data/raw/sportsEvents.csv → scripts/process-raw.ts → data/processed/sportsEvents.json */
/** 스포츠센터 이벤트 — 헤더: 일련번호,이벤트 일련번호,스포츠센터,제목,홈페이지링크,시작일,종료일,첨부링크,등록일 */
export const sportsEvents = createAdapter<never, CenterEvent>({ key: "sportsEvents", ttl: 86400 });
