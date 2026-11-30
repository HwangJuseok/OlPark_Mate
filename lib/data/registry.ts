import { dataGoKrKey, kcisaKey, parkingKey } from "./keys";
import type { DatasetInfo } from "./types";

/**
 * 활용 데이터 카탈로그.
 * - url/endpoint/modified/cycle 은 모두 data.go.kr·문화데이터광장·한국체육산업개발 상세페이지에서 확인한 값 (docs/datasets/*.md)
 * - nameKo = 공공데이터포털(서울시 데이터는 서울 열린데이터광장) **등록 제목 그대로**(기관명 접두어만 뺀다). 건수·범위 같은 설명은 이름에 넣지 않고
 *   detail(출처 줄 뒤에 붙는 건수)·desc(/developers 이름 아래 작은 글씨)에 둔다. 2026-12-01 에 46종을 포털의 기계 판독용 상세(…/openapi.do?format=md)와
 *   하나씩 대조했다 — 표는 docs/dataset-titles.md (F-13, D-082)
 * - endpoint 의 api.kcisa.kr 주소는 data.go.kr LINK → 문화데이터광장 상세페이지 샘플코드에서 확인
 */
export const KSPO = "한국체육산업개발(주)";
const DG = (id: string, t: "openapi" | "fileData" = "openapi") => `https://www.data.go.kr/data/${id}/${t}.do`;
const KCISA = "https://api.kcisa.kr/openapi";

export const DATASETS: DatasetInfo[] = [
  // ───── S급 ─────
  { key: "linked", tier: "S", nameKo: "올림픽공원 차량입출차, 공연, 날씨정보 등 연계 데이터", nameEn: "Parking × events × weather linked data", nameJa: "オリンピック公園 車両入出庫・公演・天気 連携データ", nameZh: "奥林匹克公园 车辆出入·演出·天气关联数据", desc: { ko: "2025년 1 ~ 12월, 7,803건", en: "Jan–Dec 2025, 7,803 rows" }, provider: KSPO, url: DG("15164822"), endpoint: `${KCISA}/API_CPM_009/request`, kind: "link", auth: "kcisa", usage: "출차·수요 예측 모델 학습", modified: "2026-09-21", cycle: "실시간" },
  { key: "inout", tier: "S", nameKo: "올림픽공원 입출차 정보", nameEn: "Olympic Park parking entry/exit records (Jul 2024)", nameJa: "オリンピック公園 入出庫記録(2024年7月)", nameZh: "奥林匹克公园 车辆出入记录(2024年7月)", detail: { ko: "2024-07, 215,528건", en: "215,528 records", ja: "215,528件", zh: "215,528条" }, provider: KSPO, url: DG("15138735", "fileData"), kind: "file", auth: "dataGoKr", odcloud: "15138735", usage: "공연 후 출차 패턴·출차 모델 학습(오프라인 집계)", modified: "2024-07-31" },
  { key: "inout2025", tier: "S", nameKo: "올림픽공원 입출차정보(전체구역)", nameEn: "Olympic Park parking entry/exit records 2025", nameJa: "オリンピック公園 入出庫記録 2025", nameZh: "奥林匹克公园 车辆出入记录 2025", detail: { ko: "2025, 수집 원본 2,411,225건 / 학습 2,259,594건", en: "raw 2,411,225 / training 2,259,594", ja: "収集原本 2,411,225 / 学習 2,259,594", zh: "收集原始 2,411,225 / 训练 2,259,594" }, countNote: { ko: "실시간 연결 확인 · 학습 2,259,594건", en: "live connection check · 2,259,594 training rows", ja: "リアルタイム接続確認 · 学習 2,259,594件", zh: "实时连接确认 · 训练 2,259,594条" }, provider: KSPO, url: DG("15159093"), endpoint: `${KCISA}/API_CPM_008/request`, kind: "link", auth: "kcisa", usage: "출차 모델 연간 학습(키 승인 시)", modified: "2026-08-11", cycle: "실시간" },
  { key: "parkingLive", tier: "S", nameKo: "실시간 주차현황", nameEn: "Real-time parking status", nameJa: "リアルタイム駐車状況", nameZh: "实时停车状况", provider: KSPO, url: DG("15168686"), endpoint: "https://www.ksponco.or.kr/online/main/parkingorsApi.do", kind: "api", auth: "parking", usage: "실시간 주차 안내", modified: "2026-10-13", cycle: "실시간" },
  { key: "parkingCongestion", tier: "S", nameKo: "주차장 혼잡도 정보", nameEn: "Parking lot congestion", nameJa: "駐車場混雑度", nameZh: "停车场拥挤度", provider: KSPO, url: DG("15164156", "fileData"), kind: "file", auth: "dataGoKr", odcloud: "15164156", usage: "주차장별 원활/혼잡/만차 패턴", modified: "2026-09-22", cycle: "월간" },
  { key: "eventsEn", tier: "S", nameKo: "영문 공연정보", nameEn: "Performance info (English)", nameJa: "英語公演情報", nameZh: "英文演出信息", provider: KSPO, url: DG("15149169", "fileData"), kind: "file", auth: "dataGoKr", odcloud: "15149169", usage: "외국인 챗봇·공연 일정", modified: "2026-09-21", cycle: "연간" },
  { key: "events", tier: "S", nameKo: "올림픽공원 공연정보", nameEn: "Olympic Park performances", nameJa: "オリンピック公園 公演情報", nameZh: "奥林匹克公园 演出信息", provider: KSPO, url: DG("3037877"), endpoint: `${KCISA}/service/rest/meta/KSCperf`, kind: "link", auth: "kcisa", usage: "공연 일정·장소", modified: "2026-09-21", cycle: "실시간" },
  // 공동 제공 데이터(11개 기관) — 한국체육산업개발 개방 데이터가 아니라 다른 기관(X)으로 센다. 이름은 문화데이터광장 등록 이름 그대로(D-083)
  { key: "perf", tier: "X", nameKo: "한국문화정보원 외_공연정보(통합)", desc: { ko: "문화데이터광장 API_CCA_144 — 11개 기관 공동 제공. 한국체육산업개발(주) 연계분만 조회(keyword)", en: "culture data portal API_CCA_144 — provided jointly by 11 agencies; only the KSPO&CO-linked entries are requested (keyword)" }, nameEn: "Integrated performance info (KSPO&CO-linked entries)", nameJa: "公演情報(統合)(韓国体育産業開発 連携分)", nameZh: "演出信息(整合)(韩国体育产业开发 关联部分)", provider: "한국문화정보원 외 10개 기관(한국체육산업개발 포함)", url: "https://www.culture.go.kr/data", endpoint: `${KCISA}/API_CCA_144/request`, kind: "link", auth: "kcisa", usage: "한국체육산업개발(주) 연계분만 조회 — 다가오는 올림픽공원 공연 일정", modified: "2026-11-27", cycle: "상시" },
  { key: "kopis", tier: "X", nameKo: "공연예술통합전산망(KOPIS) 공연정보", desc: { ko: "올림픽공원 공연장의 공연목록·공연상세(KOPIS 오픈API)", en: "performance list and details for Olympic Park venues (KOPIS Open API)" }, nameEn: "KOPIS performance info — Olympic Park", nameJa: "KOPIS 公演情報 — オリンピック公園", nameZh: "KOPIS 演出信息 — 奥林匹克公园", provider: "(재)예술경영지원센터 공연예술통합전산망(KOPIS)", url: "https://www.kopis.or.kr", endpoint: "https://www.kopis.or.kr/openApi/restful/pblprfr", kind: "api", envKey: "KOPIS_API_KEY", usage: "다가오는 공연의 포스터·요일별 시작 시각·가격·출연·예매처", cycle: "실시간" },
  { key: "rentals", tier: "S", nameKo: "올림픽공원 대관정보", nameEn: "Facility rentals", provider: KSPO, url: DG("15015212"), endpoint: `${KCISA}/service/rest/meta12/getKSCD0803`, kind: "link", auth: "kcisa", usage: "붐빔 캘린더·운영자 예보", modified: "2026-11-23", cycle: "실시간" },
  { key: "operations", tier: "S", nameKo: "올림픽공원 운영현황", desc: { ko: "입장객·주차장", en: "visitors, parking" }, nameEn: "Park operations (visitors, parking)", provider: KSPO, url: DG("3074924"), endpoint: `${KCISA}/service/rest/meta12/getKSCD0801`, kind: "link", auth: "kcisa", usage: "연간·월별 방문 패턴", modified: "2026-09-21", cycle: "실시간" },
  { key: "lostItems", tier: "S", nameKo: "올림픽공원 및 미사경정공원 유실물 정보", nameEn: "Lost & found items", nameJa: "遺失物情報", nameZh: "失物招领信息", provider: KSPO, url: DG("15038496"), endpoint: `${KCISA}/service/rest/meta/KSClost`, kind: "link", auth: "kcisa", usage: "유실물 다국어 검색", modified: "2026-09-21", cycle: "실시간" },
  // ───── A급 ─────
  { key: "faq", tier: "A", nameKo: "자주 묻는 질문정보", nameEn: "FAQ", nameJa: "よくある質問", nameZh: "常见问题", provider: KSPO, url: DG("15089962", "fileData"), kind: "file", auth: "dataGoKr", odcloud: "15089962", usage: "챗봇 지식·폴백 응답", modified: "2026-09-22", cycle: "연간" },
  { key: "notices", tier: "A", nameKo: "공지사항", nameEn: "Notices", nameJa: "お知らせ", nameZh: "公告", provider: KSPO, url: DG("15100882"), endpoint: `${KCISA}/service/rest/meta/KSCnoti`, kind: "link", auth: "kcisa", usage: "챗봇 공지 안내", modified: "2026-09-21", cycle: "실시간" },
  { key: "news", tier: "A", nameKo: "올팍소식", nameEn: "OlPark news", provider: KSPO, url: DG("15100884"), endpoint: `${KCISA}/service/rest/meta/KSCopno`, kind: "link", auth: "kcisa", usage: "공원 소식", modified: "2026-09-21", cycle: "실시간" },
  { key: "roses", tier: "A", nameKo: "올림픽공원 수목정보", desc: { ko: "문화데이터광장 이름은 '올림픽공원 장미정보'", en: "listed as 'Olympic Park rose info' on the culture data portal" }, nameEn: "Rose varieties (tree info)", provider: KSPO, url: DG("15024888"), endpoint: `${KCISA}/service/rest/meta13/getKSCD0801`, kind: "link", auth: "kcisa", usage: "산책 코스·장미 품종 안내", modified: "2026-09-21", cycle: "실시간" },
  { key: "roseSquare", tier: "A", nameKo: "올림픽공원 장미광장", nameEn: "Rose Square", provider: KSPO, url: DG("15056986"), endpoint: `${KCISA}/service/rest/meta/KSCrose`, kind: "link", auth: "kcisa", usage: "산책 코스(장미 시즌)", modified: "2026-09-21", cycle: "실시간" },
  { key: "ecoGallery", tier: "A", nameKo: "올림픽공원 생태공원 갤러리", nameEn: "Eco park gallery", provider: KSPO, url: DG("15056581"), endpoint: `${KCISA}/service/rest/meta/KSCseng`, kind: "link", auth: "kcisa", usage: "산책 코스 사진", modified: "2026-09-21", cycle: "실시간" },
  { key: "photoGallery", tier: "A", nameKo: "포토 갤러리", nameEn: "Photo gallery", provider: KSPO, url: DG("15058240"), endpoint: `${KCISA}/service/rest/meta/KSCphot`, kind: "link", auth: "kcisa", usage: "공원 소식 사진", modified: "2026-09-21", cycle: "실시간" },
  { key: "lawn", tier: "A", nameKo: "잔디시설정보", nameEn: "Lawn areas", provider: KSPO, url: DG("15143220", "fileData"), kind: "file", auth: "dataGoKr", odcloud: "15143220", usage: "피크닉·산책 코스(개방 기간)", modified: "2026-09-21", cycle: "연간" },
  { key: "hotNews", tier: "A", nameKo: "올림픽공원 핫뉴스 정보", nameEn: "Olympic Park hot news", provider: KSPO, url: DG("15090715", "fileData"), kind: "file", auth: "dataGoKr", odcloud: "15090715", usage: "홈 공지·운영 중단 안내", modified: "2026-06-19" },
  { key: "ecoPhotos", tier: "A", nameKo: "올림픽공원 생태공원 갤러리", desc: { ko: "비정형데이터(사진 원본 파일)", en: "unstructured data (original photo files)" }, nameEn: "Eco park gallery photos (unstructured)", provider: KSPO, url: DG("15056581"), kind: "file", usage: "산책 코스·챗봇 사진 카드", modified: "2026-07-13" },
  { key: "realistic", tier: "A", nameKo: "올림픽공원 공연장 실감형 콘텐츠", nameEn: "Olympic Park venue 3D content", provider: KSPO, url: DG("15127487", "fileData"), kind: "file", auth: "dataGoKr", odcloud: "15127487", usage: "공연장 3D 파일 목록(실시간) + 공연 상세 좌석 시야(KSPO DOME 3D)", modified: "2026-09-22", cycle: "연간" },
  // ───── B급 ─────
  { key: "skating", tier: "B", nameKo: "올림픽공원 스케이트장 정보", nameEn: "Skating rink notices", provider: KSPO, url: DG("15056810"), endpoint: `${KCISA}/service/rest/meta/KSCskat`, kind: "link", auth: "kcisa", usage: "주민 모드(겨울)", modified: "2026-09-21", cycle: "실시간" },
  { key: "skatingEvents", tier: "B", nameKo: "스케이트장 이벤트 정보", nameEn: "Skating rink events", provider: KSPO, url: DG("15090719", "fileData"), kind: "file", auth: "dataGoKr", odcloud: "15090719", usage: "주민 모드(겨울)", modified: "2026-09-21", cycle: "1회성" },
  { key: "pool", tier: "B", nameKo: "올림픽수영장 정보", nameEn: "Olympic pool notices", provider: KSPO, url: DG("15059528"), endpoint: `${KCISA}/service/rest/meta/KSCswno`, kind: "link", auth: "kcisa", usage: "주민 모드", modified: "2026-09-21", cycle: "실시간" },
  { key: "poolCourses", tier: "B", nameKo: "올림픽수영장 강좌정보", nameEn: "Olympic pool classes", provider: KSPO, url: DG("15101610", "fileData"), kind: "file", auth: "dataGoKr", odcloud: "15101610", usage: "주민 모드(강좌)", modified: "2026-11-24", cycle: "연간" },
  { key: "sportsCenter", tier: "B", nameKo: "올림픽공원 스포츠센터 정보", nameEn: "Sports center notices", provider: KSPO, url: DG("15056513"), endpoint: `${KCISA}/service/rest/meta/KSCless`, kind: "link", auth: "kcisa", usage: "주민 모드", modified: "2026-09-21", cycle: "실시간" },
  { key: "sportsCourses", tier: "B", nameKo: "올림픽스포츠센터 강좌정보", nameEn: "Olympic sports center classes", provider: KSPO, url: DG("15110953", "fileData"), kind: "file", auth: "dataGoKr", odcloud: "15110953", usage: "주민 모드(강좌)", modified: "2026-09-21", cycle: "반기" },
  { key: "bundang", tier: "B", nameKo: "분당올림픽스포츠센터 정보", nameEn: "Bundang sports center notices", provider: KSPO, url: DG("15059479"), endpoint: `${KCISA}/service/rest/meta/KSCbuno`, kind: "link", auth: "kcisa", usage: "주민 모드(분당)", modified: "2026-09-21", cycle: "실시간" },
  { key: "bundangCourses", tier: "B", nameKo: "분당스포츠센터 강좌정보", nameEn: "Bundang sports center classes", provider: KSPO, url: DG("15118652", "fileData"), kind: "file", auth: "dataGoKr", odcloud: "15118652", usage: "주민 모드(분당 강좌)", modified: "2026-11-25", cycle: "연간" },
  { key: "ilsan", tier: "B", nameKo: "일산올림픽스포츠센터 정보", nameEn: "Ilsan sports center notices", provider: KSPO, url: DG("15059219"), endpoint: `${KCISA}/service/rest/meta/KSCilsa`, kind: "link", auth: "kcisa", usage: "주민 모드(일산)", modified: "2026-09-21", cycle: "실시간" },
  { key: "ilsanCourses", tier: "B", nameKo: "일산스포츠센터 강좌정보", nameEn: "Ilsan sports center classes", provider: KSPO, url: DG("15114776", "fileData"), kind: "file", auth: "dataGoKr", odcloud: "15114776", usage: "주민 모드(일산 강좌)", modified: "2026-11-24", cycle: "연간" },
  { key: "sportsEvents", tier: "B", nameKo: "스포츠센터 이벤트 정보", nameEn: "Sports center events", provider: KSPO, url: DG("15098997", "fileData"), kind: "file", auth: "dataGoKr", odcloud: "15098997", usage: "주민 모드(이벤트)", modified: "2026-09-21", cycle: "반기" },
  { key: "soccer", tier: "B", nameKo: "올팍축구장 정보", nameEn: "OlPark football pitch notices", provider: KSPO, url: DG("15057697"), endpoint: `${KCISA}/service/rest/meta/KSCsocc`, kind: "link", auth: "kcisa", usage: "주민 모드", modified: "2026-09-21", cycle: "실시간" },
  { key: "courses", tier: "B", nameKo: "올림픽공원 교육강좌정보", nameEn: "Lifelong-learning classes", provider: KSPO, url: DG("15029122"), endpoint: `${KCISA}/service/rest/meta15/getKSCD0920`, kind: "link", auth: "kcisa", usage: "주민 모드(교육)", modified: "2026-09-21", cycle: "실시간" },
  { key: "library", tier: "B", nameKo: "올림픽공원 도서정보", desc: { ko: "지샘터 도서관", en: "Jisaemteo library" }, nameEn: "Jisaemteo library books", provider: KSPO, url: DG("15008517"), endpoint: `${KCISA}/service/rest/meta2018/getKSCD0820181`, kind: "link", auth: "kcisa", usage: "주민 모드(도서)", modified: "2026-09-21", cycle: "실시간" },
  { key: "monthlyParking", tier: "B", nameKo: "월별주차현황", nameEn: "Monthly parking counts", provider: KSPO, url: DG("15131671", "fileData"), kind: "file", auth: "dataGoKr", odcloud: "15131671", usage: "운영자 추이·붐빔 계절성", modified: "2025-12-31", cycle: "연간" },
  { key: "sportsItems", tier: "B", nameKo: "스포츠센터 종목정보", nameEn: "Sports center programs", provider: KSPO, url: DG("15144839", "fileData"), kind: "file", auth: "dataGoKr", odcloud: "15144839", usage: "주민 모드 종목 목록", modified: "2025-08-22" },
  // ───── 타 기관(보조) ─────
  { key: "kmaForecast", tier: "X", nameKo: "단기예보 조회서비스", desc: { ko: "동네예보, 올림픽공원 격자", en: "village forecast, Olympic Park grid" }, nameEn: "KMA short-term forecast", nameJa: "気象庁 短期予報", nameZh: "气象厅 短期预报", provider: "기상청", url: "https://www.data.go.kr/data/15084084/openapi.do", endpoint: "https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getVilageFcst", kind: "api", envKey: ["KMA_KEY", "DATA_GO_KR_KEY"], usage: "날씨·야외공연 우천 경고" },
  { key: "facilities", tier: "X", nameKo: "올림픽공원 편의시설 정보", desc: { ko: "화장실·음수대 등 좌표", en: "coordinates of toilets, water fountains, etc." }, nameEn: "Olympic Park amenities (toilets, water, etc.)", provider: "서울올림픽기념국민체육진흥공단", url: DG("15089799", "fileData"), kind: "file", auth: "dataGoKr", odcloud: "15089799", usage: "편의시설 위치 안내(챗봇·지도 링크)", modified: "2021-09-24" },
  { key: "nearbyFacilities", tier: "X", nameKo: "전국체육시설 정보", desc: { ko: "송파구 — 공원 근처 체육시설", en: "Songpa-gu — sports facilities near the park" }, nameEn: "National sports facilities (Songpa-gu, near the park)", provider: "서울올림픽기념국민체육진흥공단", url: DG("15113986"), endpoint: "https://apis.data.go.kr/B551014/SRVC_API_SFMS_FACI/TODZ_API_SFMS_FACI", kind: "api", auth: "dataGoKr", usage: "주민 모드: 공원 근처 공공 체육시설·테니스장", modified: "2026-11-28", cycle: "수시" },
  { key: "openMeteo", tier: "X", nameKo: "Open-Meteo Weather Forecast API", desc: { ko: "기상청 키가 없을 때 대신 받는 예보", en: "fallback forecast when the KMA key is not set" }, nameEn: "Open-Meteo forecast (fallback)", nameJa: "Open-Meteo 予報(代替)", nameZh: "Open-Meteo 预报(备用)", provider: "Open-Meteo (CC BY 4.0)", url: "https://open-meteo.com/", endpoint: "https://api.open-meteo.com/v1/forecast", kind: "api", usage: "기상청 키 없을 때 날씨 폴백" },
  { key: "seoulCity", tier: "X", nameKo: "서울시 실시간 도시데이터", desc: { ko: "올림픽공원(POI127)", en: "Olympic Park (POI127)" }, nameEn: "Seoul real-time city data (Olympic Park POI127)", provider: "서울특별시", url: "https://data.seoul.go.kr/dataList/OA-21285/A/1/datasetView.do", endpoint: "http://openapi.seoul.go.kr:8088/{KEY}/json/citydata/1/5/{AREA}", kind: "api", envKey: "SEOUL_OPEN_API_KEY", usage: "인구 혼잡도·12시간 예측" },
  { key: "publicParking", tier: "X", nameKo: "서울시 공영주차장 안내 정보 · 서울시 시영주차장 실시간 주차대수 정보", desc: { ko: "공원 근처 주차장, 전국주차장정보표준데이터(송파구·강동구)로 보완", en: "lots near the park, supplemented with the national parking standard data (Songpa-gu, Gangdong-gu)" }, nameEn: "Seoul public parking lots near the park (info + live counts)", nameJa: "公園近くの公営駐車場(案内・リアルタイム台数)", nameZh: "公园附近公营停车场(信息·实时车位)", provider: "서울특별시", url: "https://data.seoul.go.kr/dataList/OA-13122/S/1/datasetView.do", endpoint: "http://openapi.seoul.go.kr:8088/{KEY}/json/GetParkInfo · GetParkingInfo (OA-21709)", kind: "api", envKey: "SEOUL_OPEN_API_KEY", usage: "주차 혼잡 시 근처 공영주차장 추천", modified: "2026-11-28", cycle: "실시간" },
  { key: "seoulSubway", tier: "X", nameKo: "서울시 지하철 실시간 도착정보", nameEn: "Seoul subway real-time arrivals", nameJa: "ソウル地下鉄 リアルタイム到着情報", nameZh: "首尔地铁 实时到站信息", provider: "서울특별시", url: "https://data.seoul.go.kr/dataList/OA-12764/F/1/datasetView.do", endpoint: "http://swopenapi.seoul.go.kr/api/subway/{KEY}/json/realtimeStationArrival/0/10/{STATION}", kind: "api", envKey: ["SEOUL_SUBWAY_API_KEY", "SEOUL_OPEN_API_KEY"], usage: "귀가 플랜(지하철)" },
];

export const DATASET_MAP: Record<string, DatasetInfo> = Object.fromEntries(DATASETS.map((d) => [d.key, d]));

export function datasetInfo(key: string): DatasetInfo {
  const d = DATASET_MAP[key];
  if (!d) throw new Error(`unknown dataset ${key}`);
  return d;
}

export function hasEnv(info: DatasetInfo): boolean {
  if (info.auth === "kcisa") return !!kcisaKey(info.key);
  if (info.auth === "dataGoKr") return !!dataGoKrKey();
  if (info.auth === "parking") return !!parkingKey();
  if (!info.envKey) return true;
  const keys = Array.isArray(info.envKey) ? info.envKey : [info.envKey];
  return keys.some((k) => !!process.env[k]);
}
