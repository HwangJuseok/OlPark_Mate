import { createAdapter } from "../adapter";
import type { FaqItem } from "../types";

/* 파일데이터(CSV) 기반: data/raw/faq.csv → scripts/process-raw.ts → data/processed/faq.json */
/** 자주 묻는 질문 — 헤더: 순번,일련번호,카테고리,제목,내용,등록일 */
export const faq = createAdapter<never, FaqItem>({ key: "faq", ttl: 86400 });
