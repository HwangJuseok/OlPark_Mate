import { createAdapter } from "../adapter";
import type { CourseItem } from "../types";

/* 파일데이터(CSV) 기반: data/raw/ilsanCourses.csv → scripts/process-raw.ts → data/processed/ilsanCourses.json */
/** 강좌정보 (센터별 헤더가 서로 다름 → scripts/process-raw.ts 에서 각각 매핑) */
export const ilsanCourses = createAdapter<never, CourseItem>({ key: "ilsanCourses", ttl: 86400 });
