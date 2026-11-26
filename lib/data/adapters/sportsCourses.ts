import { createAdapter } from "../adapter";
import type { CourseItem } from "../types";

/* 파일데이터(CSV) 기반: data/raw/sportsCourses.csv → scripts/process-raw.ts → data/processed/sportsCourses.json */
/** 강좌정보 (센터별 헤더가 서로 다름 → scripts/process-raw.ts 에서 각각 매핑) */
export const sportsCourses = createAdapter<never, CourseItem>({ key: "sportsCourses", ttl: 86400 });
