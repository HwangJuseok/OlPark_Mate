/**
 * data/fixtures/<key>.json 생성 — API 키 승인 전 개발·시연용 샘플.
 * 원칙:
 *  - 실데이터로 대체 가능한 경우(영문 공연정보 파일 → 공연/대관 fixture)는 실데이터를 사용하고 출처를 note 에 명시
 *  - 항목 제목은 data.go.kr 상세페이지 "설명"에 예시로 적힌 표현만 사용 (내용을 지어내지 않음)
 *  - 숫자는 결정적(seed) 합성값이며 note 에 "합성 샘플"로 표시 → UI 에 '샘플' 배지 표시
 * 사용: npx tsx scripts/make-fixtures.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type {
  BoardPost,
  BookItem,
  CourseItem,
  EventItem,
  LostItem,
  MemberStat,
  NatureItem,
  OperationsMonth,
  RentalItem,
  TennisDay,
} from "../lib/data/types";

const OUT = path.resolve("data/fixtures");
mkdirSync(OUT, { recursive: true });

let seed = 20261127;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];

function save<T>(key: string, items: T[], note: string) {
  writeFileSync(path.join(OUT, `${key}.json`), JSON.stringify({ fetchedAt: "2026-11-27T00:00:00+09:00", note, items }, null, 1));
  console.log(`fixture ${key.padEnd(16)} ${items.length}`);
}

const eventsEn = JSON.parse(readFileSync("data/processed/eventsEn.json", "utf8")).items as EventItem[];

/* ── S: 공연정보 / 대관정보 → 영문 공연정보(실데이터) 기반 ── */
save(
  "events",
  eventsEn.filter((e) => e.startDate >= "2024-01-01").map((e) => ({ ...e, id: `fx-${e.id}` })),
  "문화데이터광장 키 미설정 → '영문 공연정보' 파일데이터(실데이터)의 공연명·공연일자로 구성한 대체 데이터. 공연장은 제목으로 추정."
);
save(
  "rentals",
  eventsEn
    .filter((e) => e.startDate >= "2024-01-01")
    .map((e): RentalItem => ({ id: `fx-r-${e.id}`, title: e.title, venue: e.venue, startDate: e.startDate, endDate: e.startDate })),
  "문화데이터광장 키 미설정 → '영문 공연정보'(실데이터) 일정을 대관 일정으로 대체. 실제 대관정보(2013~, 717건)는 키 입력 시 자동 반영."
);

/* ── S: 운영현황 (월별 입장객·주차) — 합성 ── */
{
  const items: OperationsMonth[] = [];
  const season = [0.55, 0.6, 0.85, 1.15, 1.35, 1.2, 0.95, 0.9, 1.1, 1.4, 1.05, 0.7];
  for (const year of [2023, 2024, 2025])
    for (let m = 1; m <= 12; m++) {
      const base = 900000 * season[m - 1] * (1 + (year - 2023) * 0.03);
      items.push({ year, month: m, site: "올림픽공원", visitors: Math.round(base * (0.92 + rnd() * 0.16)), cars: Math.round(base * 0.11 * (0.9 + rnd() * 0.2)) });
    }
  save("operations", items, "합성 샘플(실제 수치 아님). 실제 운영현황(2013~, 584건)은 문화데이터광장 키 입력 시 자동 반영.");
}

/* ── S: 유실물 — 합성 (품명은 일반 명사) ── */
{
  const itemsKo = ["지갑", "휴대폰", "우산", "카드지갑", "무선이어폰", "모자", "안경", "가방", "목도리", "장갑", "텀블러", "보조배터리", "신분증", "열쇠", "카메라", "응원봉"];
  const places = ["KSPO DOME 1층 로비", "핸드볼경기장 입구", "올림픽홀 객석", "평화의광장", "88잔디마당", "몽촌호수 산책로", "장미광장", "남2문 주차장", "미사경정공원 조정호 산책로", "미사경정공원 매점"];
  const items: LostItem[] = [];
  for (let i = 0; i < 60; i++) {
    const d = new Date(Date.UTC(2026, 9, 1) + Math.floor(rnd() * 57) * 86400000).toISOString().slice(0, 10);
    const place = pick(places);
    items.push({ id: `fx-lost-${i}`, item: pick(itemsKo), qty: "1", place, foundDate: d, park: place.startsWith("미사") ? "미사경정공원" : "올림픽공원", status: rnd() > 0.25 ? "보관중" : "반환완료" });
  }
  items.sort((a, b) => b.foundDate.localeCompare(a.foundDate));
  save("lostItems", items, "합성 샘플(실제 습득물 아님). 실제 유실물(384건)은 문화데이터광장 키 입력 시 자동 반영.");
}

/* ── A: 공지·소식 (제목은 data.go.kr 설명 예시 문구) ── */
const posts = (titles: string[], prefix: string, url: string): BoardPost[] =>
  titles.map((t, i) => ({ id: `${prefix}-${i}`, title: t, date: new Date(Date.UTC(2026, 10, 25) - i * 6 * 86400000).toISOString().slice(0, 10), url }));
save("notices", posts(["상호존중의 날 운영", "자전거 대여소 안내", "대관 접수 안내", "버스킹 공연 안내", "서비스 중단 안내"], "fx-noti", "https://www.ksponco.or.kr/board.es?mid=a10301000000&bid=0046"), "제목은 data.go.kr '공지사항' 설명의 예시 문구. 날짜는 샘플.");
save("news", posts(["상호존중의 날 운영", "자전거 대여소 안내", "대관 접수 안내", "버스킹 공연 안내"], "fx-news", "https://www.ksponco.or.kr/board.es?mid=a10301000000&bid=0046"), "제목은 data.go.kr '올팍소식' 설명의 예시 문구. 날짜는 샘플.");
save("photoGallery", posts(["농촌일촌돕기 봉사활동", "업무협약 체결", "공원 캠페인 시행", "적극행정 우수사례 경진대회 부서 시상식"], "fx-photo", "https://www.ksponco.or.kr/gallery.es?mid=a10303000000&bid=0038"), "제목은 data.go.kr '포토 갤러리' 설명의 예시 문구.");
save("posters", [] as BoardPost[], "공연 포스터 API(문화포털) 키 미설정 — 공연 카드는 영문 공연정보의 공연이미지(실데이터)를 사용.");

/* ── A: 수목·장미·생태 (명칭은 설명 예시) ── */
save("roseSquare", ["Hybrid Tea Roses", "Antique Touch Roses", "Floribunda Roses", "Landscape Roses", "Climbing Roses"].map((n, i): NatureItem => ({ id: `fx-rose-${i}`, name: n, kind: "rose", season: "5~6월(봄), 9~10월(가을)", place: "장미광장" })), "장미 계통명은 data.go.kr '장미광장' 설명 예시. 개화 시기는 FAQ(장미광장 만개 시기) 답변 기준.");
save("ecoGallery", ["가을 몽촌뜰", "조각의 숲 자작나무 군락지", "장미광장 봄 개화", "봄 몽촌뜰", "뜰꽃마루"].map((n, i): NatureItem => ({ id: `fx-eco-${i}`, name: n, kind: "eco", place: n.replace(/^(봄|가을)\s*/, "") })), "사진명은 data.go.kr '생태공원 갤러리' 설명 예시.");
save("trees", [] as NatureItem[], "수목정보(182건)는 문화데이터광장 키 입력 시 반영. (설명에 수종 예시가 없어 샘플을 만들지 않음)");

/* ── B: 센터 공지·강좌·도서 ── */
save("skating", posts(["스케이트 강습 일정", "개장식 안내", "일일입장 안내", "연휴 운영 일정", "운영 중단 안내", "환불 규정", "운영 종료 안내"], "fx-skat", "https://www.ksponco.or.kr/olympicpark/"), "제목은 data.go.kr '스케이트장 정보' 설명 예시. 설명상 2019~2021 시즌까지 운영.");
save("pool", posts(["등록안내 및 운영 계획", "주차혼잡안내", "프로그램 신설", "공개수업", "특강 모집"], "fx-pool", "https://www.ksponco.or.kr/sports/board.es?mid=a50301000000&bid=0001"), "제목은 data.go.kr '올림픽수영장 정보' 설명 예시.");
save("sportsCenter", posts(["회원모집 안내", "폐전지 수거 캠페인", "회원등록 ESG이벤트", "휴관안내", "SNS 이벤트"], "fx-ctr", "https://www.ksponco.or.kr/sports/board.es?mid=a60301000000&bid=0005"), "제목은 data.go.kr '올림픽공원 스포츠센터 정보' 설명 예시.");
save("bundang", posts(["프로그램 신설", "공개수업", "할인제도", "특강 모집", "회원 모집"], "fx-bd", "https://www.ksponco.or.kr/sports/board.es?mid=b10301000000&bid=0017"), "제목은 data.go.kr 설명 예시.");
save("ilsan", posts(["프로그램 신설", "공개수업", "할인제도", "특강 모집", "회원 모집"], "fx-is", "https://www.ksponco.or.kr/sports/board.es?mid=a90301000000&bid=0014"), "제목은 data.go.kr 설명 예시.");
save("soccer", posts(["풋살경기 대관 개장 안내", "고객의견 개선 사항", "서비스 중단안내", "온라인 수강신청 방법 안내", "축구교실 모집안내"], "fx-soc", "https://www.ksponco.or.kr/sports/board.es?mid=a80301000000&bid=0010"), "제목은 data.go.kr '올팍축구장 정보' 설명 예시.");
save(
  "courses",
  ["통기타", "드럼", "색소폰", "하모니카", "칼림바", "탭댄스", "훌라댄스"].map((n, i): CourseItem => ({ id: `fx-edu-${i}`, center: "올림픽공원 평생교육원", sport: "음악·무용", name: n, ongoing: true })),
  "강좌명은 data.go.kr '교육강좌정보' 설명 예시. 설명상 현재는 음악연습실만 운영."
);
save(
  "library",
  ["다시 쓰는 여성 세계사", "동물 권리 이야기", "한국의 전통미장기술", "고전 콘서트", "신기한 동물 그림책", "진화 그림책"].map((t, i): BookItem => ({ id: `fx-book-${i}`, title: t, url: "https://www.ksponco.or.kr/lib/book/one/list?mid=b30201000000" })),
  "도서명은 data.go.kr '도서정보' 설명 예시(16,101권 중 일부)."
);
{
  const items: MemberStat[] = [];
  for (const center of ["올림픽수영장", "올림픽스포츠센터", "분당올림픽스포츠센터", "일산올림픽스포츠센터"])
    for (const year of [2013, 2014, 2015])
      for (let m = 1; m <= 12; m++) items.push({ center, sport: "전체", year, month: m, members: Math.round(3000 + rnd() * 1500) });
  save("monthlyMembers", items, "합성 샘플(실제 수치 아님). 실제 월회원 현황(2013~2015)은 키 입력 시 반영.");
}
{
  const items: TennisDay[] = [];
  for (let d = 0; d < 21; d++) {
    const date = new Date(Date.UTC(2026, 10, 27) + d * 86400000).toISOString().slice(0, 10);
    for (const court of ["하드코트", "클레이코트", "실내코트"]) {
      const total = court === "실내코트" ? 8 : 12;
      items.push({ date, court, total, reserved: Math.min(total, Math.round(total * (0.4 + rnd() * 0.6))) });
    }
  }
  save("tennis", items, "합성 샘플. 테니스장 예약현황 API는 기관 발급 apiKey 필요(KSPO_TENNIS_API_KEY). 코트 구분명은 가정.");
}
