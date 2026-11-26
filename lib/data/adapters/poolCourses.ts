import { createAdapter } from "../adapter";
import type { CourseItem } from "../types";

/* 파일데이터(CSV) 기반: data/raw/poolCourses.csv → scripts/process-raw.ts → data/processed/poolCourses.json */
/** 강좌정보 4종 (센터별 헤더가 서로 다름 → process-raw.ts 에서 각각 매핑) */
export const poolCourses = createAdapter<never, CourseItem>({ key: "poolCourses", ttl: 86400 });
