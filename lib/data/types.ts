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
  /** 일본어·중국어 이름(있을 때만). 없으면 출처 줄은 한국어 이름만 쓴다 */
  nameJa?: string;
  nameZh?: string;
  /** (옛 필드) nameKo 가 등록 제목이 아니던 때의 공식 제목. 지금은 nameKo 가 곧 등록 제목이라 쓰지 않는다 — 있으면 출처 줄의 원래 이름으로 우선한다 */
  officialKo?: string;
  /** 출처 줄에서 이름 뒤에 붙일 부가 정보(건수 등), 언어별. 이름(등록 제목)에는 넣지 않는다 */
  detail?: { ko?: string; en: string; ja: string; zh: string };
  /** /developers 표에서 이름 아래 작은 글씨로 보일 설명(범위·쓰임). ja·zh 는 en 을 쓴다 */
  desc?: { ko: string; en: string };
  /** /developers 표의 건수 칸에 숫자 대신 보일 말 — 실시간 호출이 연결 확인용 1행뿐인 데이터(입출차 2025)의 "1"이 건수로 읽히지 않게 */
  countNote?: { ko: string; en: string; ja: string; zh: string };
  provider: string;
  /** data.go.kr(또는 제공처) 상세페이지 */
  url: string;
  /** 실제 호출 엔드포인트(확인된 것만) */
  endpoint?: string;
  /** 인증 방식: kcisa(KCISA_KEY_<KEY>→KCISA_API_KEY) / dataGoKr(DATA_GO_KR_KEY) / parking(KSPONCO_PARKING_API_KEY) */
  auth?: "kcisa" | "dataGoKr" | "parking";
  /** data.go.kr 파일데이터 자동변환 API(odcloud) 데이터 ID */
  odcloud?: string;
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
  /** 공연정보 API temporalCoverage(시작 시각), extent(러닝타임) */
  startTime?: string;
  runtimeMin?: number;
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
  /** KOPIS 공연 상세 (2026-11-27 실제 응답 확인) */
  schedule?: string; // dtguidance "금요일(19:00), 토요일(18:00), 일요일(17:00)"
  price?: string; // pcseguidance
  cast?: string; // prfcast
  age?: string; // prfage
  genre?: string; // genrenm
  booking?: { name: string; url: string }[]; // relates.relate[]
}

export interface RentalItem {
  id: string;
  title: string;
  venue?: string;
  /** 대관정보 API 응답에는 날짜가 없음(실제 호출 확인) → 제목의 연도만 */
  year?: number;
  startDate?: string;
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
  /** 습득물 공고 본문(텍스트, 개인정보 마스킹) */
  detail?: string;
  qty?: string;
  place?: string;
  foundDate: string;
  park: string;
  status?: string;
}

/** 연계 데이터 시간 단위 행 (scripts/process-linked.ts) */
export interface LinkedRow {
  localId?: number;
  /** 검증에서 비정상(±1 순차 변화 구간 등)으로 판정 → 차트·보정에서 제외 */
  suspect?: boolean;
  ts: string; // YYYY-MM-DDTHH:00 (KST)
  date: string;
  hour: number;
  parked: number | null; // 주차대수(시간대별 주차 중 차량 수로 판단)
  visitors: number | null; // 방문객 — 주차대수×3/×5 추정치, 사용하지 않음
  tempC: number | null;
  windRaw: number | null; // '풍향' 라벨, 값 범위 0~8.4 로 풍속(m/s)과 유사 → 해석 보류
  rainMm: number | null;
  humidity: number | null;
  holiday: string | null;
  events: string[];
  audience: number | null;
}
/** @deprecated LinkedRow 사용 */
export type LinkedHour = LinkedRow;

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

export interface BookItem {
  id: string;
  title: string;
  author?: string;
  publisher?: string;
  category?: string;
  url?: string;
  imageUrl?: string;
}

/** 생태공원 갤러리 비정형데이터(사진) 메타 */
export interface EcoPhoto {
  id: string;
  file: string; // /gallery/<id>.webp
  originalName: string; // 복원된 한글 파일명
  date?: string; // 파일명 날짜(YYYY-MM-DD) — 등록일로 보임
  dateRaw: string;
  dateValid: boolean;
  title: string; // 파일명의 장소·설명 부분
  spot: string; // 정규화된 공원 명소
  season: "spring" | "summer" | "autumn" | "winter" | null;
  seasonFrom: "keyword" | "month" | null;
  width: number;
  height: number;
  bytes: number;
}

/** 올림픽공원 편의시설 (data.go.kr 15089799, 국민체육진흥공단) */
export interface Facility {
  id: string;
  type: string; // 구분: 화장실·음수대·쓰레기통·자판기·간이편의점·식음료판매점·흡연구역
  place: string; // 위치
  detail?: string; // 상세위치
  lat?: number;
  lon?: number;
  note?: string; // 비고
}

/** 공원 근처 공영주차장 — 서울시 공영주차장 안내(GetParkInfo) + 실시간 주차 대수(GetParkingInfo) */
export interface PublicParkingLot {
  id: string; // PKLT_CD
  name: string;
  addr: string;
  total: number; // TPKCT
  parked?: number; // NOW_PRK_VHCL_CNT (실시간 연계 주차장만)
  free?: number;
  updatedAt?: string; // NOW_PRK_VHCL_UPDT_TM
  /** 좌표가 있는 주차장만. 없으면 공원과 맞닿은 동(방이·오륜·둔촌·성내)이라 고른 것 */
  distanceKm?: number;
  lat?: number;
  lon?: number;
  paid: boolean;
  feeWon?: number; // PRK_CRG (기본 요금)
  feeMin?: number; // PRK_HM (기본 시간, 분)
  dayMaxWon?: number; // DLY_MAX_CRG
  weekday?: string;
  weekend?: string;
  tel?: string;
  /** 장애인 전용 주차구역 보유(구청 주차장정보 파일 '장애인전용주차구역보유여부'). 서울시 API 에는 없어 모르면 undefined */
  disabled?: boolean;
}

/** 공원 근처 체육시설 — 국민체육진흥공단 전국체육시설 정보(송파구, 정상운영) */
export interface NearbyFacility {
  id: string; // faci_cd
  name: string; // faci_nm
  type: string; // ftype_nm (테니스장·체력단련장·수영장…)
  kind: string; // faci_gb_nm: 공공 / 신고 / 등록
  inout?: string; // inout_gbn_nm: 실내/실외
  addr?: string; // faci_road_addr || faci_addr
  tel?: string; // faci_tel_no
  homepage?: string; // faci_homepage
  lat: number;
  lon: number;
  distanceKm: number; // 올림픽공원 가운데(편의시설 161곳 좌표 평균)에서 직선거리
  inPark: boolean; // 올림픽공원 안(nation_yn=Y 이거나 공원 범위 안)
}

/** 공연장 실감형 콘텐츠 파일 목록 (data.go.kr 15127487, odcloud 자동변환) */
export interface VenueContentFile {
  order: number; // 순번
  indoor: boolean; // 구분: 실내/실외
  venue: string; // 장소: KSPO DOME, SK핸드볼경기장, 우리금융아트홀, 88잔디마당, 수변무대
  file: string; // 파일명: kspodome_skp.zip
  format: string; // 확장자: SKP·DAE·GLB·E57
  url: string; // 홈페이지주소(한국체육산업개발 공연장 안내)
}

/** 스포츠센터 종목정보 (data.go.kr 15144839) */
export interface SportsItem {
  code: string;
  name: string;
  start?: string;
  end?: string;
  ongoing: boolean;
  date?: string;
}
