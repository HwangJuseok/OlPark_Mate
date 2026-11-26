/** 데이터 획득 경로: live(실시간 API) / file(공공데이터 파일 가공본) / fixture(샘플) */
export type DataMode = "live" | "file" | "fixture";

export interface SourceMeta {
  key: string;
  dataset: string; // 데이터셋 공식 명칭
  provider: string; // 제공기관
  url: string; // data.go.kr 등 출처 URL
  fetchedAt: string; // ISO
  mode: DataMode;
  note?: string;
}

export interface Dataset<T> {
  items: T[];
  source: SourceMeta;
}

export type Tier = "S" | "A" | "B" | "X";

export interface DatasetInfo {
  key: string;
  tier: Tier;
  nameKo: string;
  nameEn: string;
  provider: string;
  /** data.go.kr(또는 제공처) 상세페이지 */
  url: string;
  /** 실제 호출 엔드포인트(확인된 것만) */
  endpoint?: string;
  kind: "api" | "file" | "link";
  /** live 호출에 필요한 환경변수 (없으면 공개 API) */
  envKey?: string | string[];
  /** 정규화 데이터를 어디에 쓰는지 */
  usage: string;
  /** 데이터셋 최종 수정일(상세페이지 기준) */
  modified?: string;
  /** 갱신 주기(상세페이지 기준) */
  cycle?: string;
}

/* ───── 정규화 레코드 타입 ───── */

export interface EventItem {
  id: string;
  title: string;
  venue?: string;
  /** venue 를 제목 키워드로 추정했는지 */
  venueInferred?: boolean;
  startDate: string; // YYYY-MM-DD
  endDate?: string;
  time?: string;
  url?: string;
  imageUrl?: string;
  lang: "ko" | "en";
  hits?: number;
}

export interface RentalItem {
  id: string;
  title: string;
  venue?: string;
  startDate: string;
  endDate?: string;
}

export interface ParkingLive {
  total: number;
  scope: string;
}

export type CongestionLevel = "smooth" | "busy" | "full";
export interface CongestionRecord {
  id: string;
  lotId: string;
  zone: string;
  level: CongestionLevel;
  levelKo: string;
  date: string;
  hour: number | null;
  rawTime: string;
}

export interface OperationsMonth {
  year: number;
  month: number;
  site: string;
  visitors?: number;
  cars?: number;
}

export interface LostItem {
  id: string;
  item: string;
  qty?: string;
  place?: string;
  foundDate: string;
  park: string;
  status?: string;
}

export interface LinkedHour {
  date: string;
  hour: number;
  carsIn?: number;
  carsOut?: number;
  eventTitle?: string;
  venue?: string;
  tempC?: number;
  rainMm?: number;
  humidity?: number;
}

export interface FaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
  date?: string;
}

export interface BoardPost {
  id: string;
  title: string;
  date?: string;
  summary?: string;
  url?: string;
  imageUrl?: string;
  category?: string;
}

export interface NatureItem {
  id: string;
  name: string;
  kind: "tree" | "rose" | "eco" | "photo";
  description?: string;
  imageUrl?: string;
  season?: string;
  place?: string;
}

export interface LawnArea {
  id: string;
  place: string;
  openInfo: string;
  openFrom?: string; // MM-DD
  openTo?: string; // MM-DD
  closed?: boolean;
  url?: string;
}

export interface CourseItem {
  id: string;
  center: string;
  sport: string;
  name: string;
  time?: string;
  days?: string;
  target?: string;
  capacity?: number;
  fee?: number;
  start?: string;
  end?: string;
  ongoing: boolean;
}

export interface CenterEvent {
  id: string;
  center: string;
  title: string;
  start?: string;
  end?: string;
  url?: string;
  imageUrl?: string;
  date?: string;
}

export interface TennisDay {
  date: string;
  court: string;
  reserved: number;
  total: number;
}

export interface BookItem {
  id: string;
  title: string;
  author?: string;
  publisher?: string;
  category?: string;
  url?: string;
  imageUrl?: string;
}

export interface MemberStat {
  center: string;
  sport: string;
  year: number;
  month: number;
  members?: number;
}
