/**
 * docs/datasets/<key>.md 와 DATA_STATUS.md 생성.
 *  - 필드: 실제 호출 응답(2026-11-27 점검) · 실제 CSV 헤더 · 문화데이터광장/data.go.kr 명세에서 확인한 값만 기록
 *  - 상태: data/processed/_api-status.json (scripts/check-apis.ts 결과, 키 값 없음)
 * 키 값은 절대 기록하지 않는다(환경변수 이름만).
 * 사용: npx tsx scripts/gen-docs.ts
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DATASETS } from "../lib/data/registry";
import type { DatasetInfo } from "../lib/data/types";

const DC = "title, alternativeTitle, creator, regDate, collectionDb, subjectCategory, subjectKeyword, extent, description";
const KCISA_REQ = "serviceKey, numOfRows, pageNo (XML 권장 — JSON 은 CDATA 필드를 null 로 반환)";
const ODC_REQ = "serviceKey(DATA_GO_KR_KEY), page, perPage (응답 {currentCount, data[], matchCount, page, perPage, totalCount})";

interface Spec {
  verified: string;
  fields: string;
  notes?: string[];
}
const S: Record<string, Spec> = {
  linked: { verified: "실제 호출(XML) 7,803건 전량", fields: "TITLE, URL, LOCAL_ID, ISSUED_DATE, DESCRIPTION, COLLECTED_DATE, REG_DT", notes: ["DESCRIPTION: `주차대수:331,방문객:1655, 기온:-5.2, 풍향:2.5, 강수량:0.0, 습도:77,휴일:구정 연휴`", "TITLE: `공연명:<공연1>\\n, <공연2>\\n,공연관람객수:5152` (공연명 안 쉼표·줄바꿈)", "**JSON 응답에서는 DESCRIPTION 이 7,803건 모두 null** → XML 로 수집", "호출 제한 5초당 1회(429)", "방문객 = 주차대수×3(평일)·×5(주말·휴일) 100% → 추정치, 미사용", "2025-01-01~12-31 중 957시간 누락(11~12월 926시간)"] },
  inout: { verified: "odcloud 실제 응답 215,528건 전량", fields: "입차일, 입차일시, 출차일시 (예: {\"입차일\":\"2024-07-01\",\"입차일시\":\"2024-07-01 19:45\",\"출차일시\":\"2024-07-01 19:48\"})", notes: ["기간 2024-07-01~31(한 달), 하루 평균 약 6,950건", "출차일시 누락 0건, 24시간 초과 주차 310건", "주차구역 컬럼 없음(설명상 구성 항목과 다름)", "scripts/fetch-inout.ts 로 수집(perPage 1000, 216회 호출)"] },
  inout2025: { verified: "문화데이터광장 명세", fields: "TITLE, URL, LOCAL_ID, ISSUED_DATE, DESCRIPTION, SUB_DESCRIPTION, COLLECTED_DATE, REG_DT", notes: ["data.go.kr 15159093 은 LINK → api.kcisa.kr API_CPM_008. 키 `KCISA_KEY_INOUT2025` 미보유"] },
  sportsItems: { verified: "odcloud 실제 응답", fields: "종목코드, 종목명, 시작 종료일, 등록일", notes: ["375건 중 374건 운영 중(종료 9999-12-31)", "'시작 종료일' 한 칸에 '시작~종료' 문자열"] },
  facilities: { verified: "odcloud 실제 응답", fields: "순번, 구분, 위치, 상세위치, 위도, 경도, 비고", notes: ["161곳: 쓰레기통 106·자판기 22·화장실 15·음수대 7·간이편의점 6·흡연구역 3·식음료판매점 2", "2021-09-24 버전, '코로나19로 사용불가' 등 오래된 비고", "제공: 서울올림픽기념국민체육진흥공단(보조 데이터로 분류)"] },
  parkingLive: { verified: "실제 호출", fields: "요청 apiKey(KSPONCO_PARKING_API_KEY) / 응답 `[{\"parking_sum\":1782}]`", notes: ["파라미터는 `apiKey` 만 동작(`ApiKey`·`apikey` → 401 `{\"error\":\"잘못된 API 키\"}`)", "Content-Type 은 text/html 이지만 본문은 JSON", "문서상 결과코드 0000/9999 는 정상 응답에 없음 → 9999·'점검' 문자열 감지 시 점검중 처리", "동2·남2·북2 합계 1개 값만 제공(주차장별·주차면 수 없음)", "혼잡률(%)은 2025 동시주차 최대(추정) 대비 — data/processed/parking-calibration.json"] },
  parkingCongestion: { verified: "CSV 실제 헤더(odcloud 401)", fields: "일련번호, 주차장아이디, 주차구역, 혼잡도(원활/혼잡/만차), 등록일, 등록시간" },
  eventsEn: { verified: "odcloud 실제 응답", fields: "공연이미지, 공연일자, 공연제목, 상세주소, 일련번호, 조회수" },
  perf: { verified: "실제 호출(XML, Accept: application/xml), 2026-11-27 · keyword 인자 2026-12-01", fields: "TITLE, CNTC_INSTT_NM, COLLECTED_DATE, ISSUED_DATE, DESCRIPTION, IMAGE_OBJECT, LOCAL_ID, URL, VIEW_COUNT, SUB_DESCRIPTION, SPATIAL_COVERAGE, EVENT_SITE, GENRE, DURATION, NUMBER_PAGES, TABLE_OF_CONTENTS, AUTHOR, CONTACT_POINT, ACTOR, CONTRIBUTOR, AUDIENCE, CHARGE, PERIOD, EVENT_PERIOD", notes: ["문화데이터광장 등록 이름 \"한국문화정보원 외_공연정보(통합)\" — 11개 기관 공동 제공(국립중앙극장, 한국예술종합학교, 국립부여박물관, 국립아시아문화전당, 예술의전당, (재)국립오페라단, 한국체육산업개발(주), 국립박물관문화재단, 한국문화정보원, (재)국립극단, 국립현대무용단). 갱신 상시, 데이터 수정일 2026-11-27, 상세 페이지에 이용허락 표기 없음(2026-12-01 사용자 확인) → 한국체육산업개발 데이터 수에 넣지 않음(D-083)", "요청 인자: serviceKey, numOfRows, pageNo, keyword(검색어: 연계기관명). 명세: numOfRows·pageNo 외 조건이 있으면 빈 값이라도 &keyword= 를 넣어 호출", "keyword=한국체육산업개발(주) 1페이지 1,000행이 모두 한국체육산업개발(주) 항목(\"한국체육산업개발\"도 같은 응답). 예전 방식(필터 없이 1~2페이지 2,000행)의 77건·다가오는 공연 21건을 모두 포함 → 1페이지만 호출(3.3MB, 예전 8.5MB)", "keyword 를 주어도 totalCount 는 전체 건수(59,124). 결과가 날짜순이 아님(1페이지 2010~2027년, 2페이지 2013~2018년), 2010~2012년 '주간행사 계획' 글 108건 포함 → 종료일 2024-12-01 이후만 사용(2024-11 까지는 올림픽공원 공연정보 KSCperf), 281건", "PERIOD \"YYYYMMDD YYYYMMDD\"(시작 끝), SPATIAL_COVERAGE 장소, DURATION 러닝타임, URL 올림픽공원 공연 상세", "한국체육산업개발 32건 기준 DESCRIPTION·IMAGE_OBJECT·CHARGE·EVENT_PERIOD 비어 있음(포스터·시각·가격 없음)", "1회 호출 2.0~24.3초(실행마다 첫 호출만 12~24초) → 6시간 캐시 + 저장본 먼저 표시(배경 갱신), 타임아웃 30초"] },
  kopis: { verified: "실제 호출(XML), 2026-11-27", fields: "목록: mt20id, prfnm, prfpdfrom, prfpdto, fcltynm, poster, area, genrenm, openrun, prfstate / 상세: + mt13id, prfcast, prfcrew, prfruntime, prfage, entrpsnm, pcseguidance, sty, dtguidance, styurls, relates(relatenm, relateurl), updatedate, mt10id", notes: ["시설 검색 prfplc?shprfnmfct=올림픽공원 → mt10id FC001247, 공연장 12곳(FC001247-01 KSPO DOME, -02 핸드볼경기장, -03 올림픽홀, -04 뮤즈라이브, -05 우리금융아트홀, -07 88잔디마당, -08 수변무대 …)", "목록 pblprfr?stdate&eddate&cpage&rows&prfplccd=FC001247 → 2026-11-27~2027-01-31 21건, 전부 포스터 있음", "상세 pblprfr/{mt20id} → 요일별 시작 시각(dtguidance), 가격(pcseguidance), 출연, 관람 연령, 예매처 링크", "포스터는 www.kopis.or.kr 이 301 → https://kopis.or.kr 로 바꿔 사용", "공연정보 통합(perf)과 같은 공연은 공연장+시작일로 합침(제목·종료일 표기가 기관마다 다름)", "이용 조건: 키 유효 1년, 3개월 미사용 시 승인 취소, KOPIS 활용 시 출처 명시"] },
  events: { verified: "실제 호출(XML)", fields: `${DC}, spatial, temporalCoverage, person, language, sourceTitle, rights, copyrightOthers, uci, contributor`, notes: ["totalCount 2,502, 대부분 2010~2015년 공연 기록", "날짜 전용 필드 없음: temporalCoverage(시작 시각 또는 날짜 문구)·본문에서 추출", "extent=러닝타임(\"60분\", \"4시간 30분\"), spatial=장소, regDate=적재 시각(2025-01-02 일괄)"] },
  rentals: { verified: "실제 호출(XML)", fields: `${DC}, spatial, temporalCoverage, person, language, sourceTitle, referenceIdentifier, rights, copyrightOthers, url, contributor`, notes: ["totalCount 717. 값이 있는 필드는 title·spatial·url 뿐, **날짜 필드 전부 비어 있음** → 캘린더 미사용"] },
  operations: { verified: "실제 호출(XML)", fields: `${DC}, spatialCoverage, temporal, person, language, sourceTitle, referenceIdentifier, rights, copyrightOthers, url, contributor`, notes: ["totalCount 123,808. '올림픽공원 입장객 1월' 같은 항목명만 있고 **수치 필드 없음** → 계절성은 월별주차현황 사용"] },
  lostItems: { verified: "실제 호출(XML)", fields: `${DC}, spatialCoverage, temporal, person, language, sourceTitle, rights, copyrightOthers, uci, contributor`, notes: ["totalCount 57,376. 개별 물품이 아닌 '습득물 공고' 게시글(본문 HTML 표에 물품 목록)", "게이트웨이 504 간헐 발생"] },
  faq: { verified: "odcloud 실제 응답", fields: "내용, 등록일, 순번, 일련번호, 제목, 카테고리" },
  notices: { verified: "실제 호출(XML)", fields: `${DC}, spatialCoverage, temporal, person, language, sourceTitle, rights, copyrightOthers, uci, contributor`, notes: ["description 에 HTML, 큰따옴표가 `<DQ>` 로 치환된 사례"] },
  news: { verified: "실제 호출(XML)", fields: `${DC}, spatialCoverage, temporal, person, language, sourceTitle, rights, copyrightOthers, uci, contributor` },
  roses: { verified: "실제 호출(XML, KCISA_KEY_ROSES)", fields: `${DC}, subDescription, spatial, temporalCoverage, person, language, reference, referenceIdentifier, rights, copyrightOthers, url, contributor`, notes: ["data.go.kr 명칭은 '수목정보'지만 응답은 장미 품종(collectionDb '올림픽공원 장미정보', 182건)", "같은 키로 장미광장(KSCrose) 호출 시 401"] },
  roseSquare: { verified: "실제 호출(XML, 2026-11-28)", fields: `${DC}, spatial, temporalCoverage, person, language, reference, rights, copyrightOthers, uci, contributor`, notes: ["182건 모두 title(품종명)·creator·regDate·collectionDb 만 값이 있고 나머지 칸(설명·이미지·장소)은 비어 있음", "품종 182개가 장미정보(roses, meta13/getKSCD0801)와 이름까지 같음"] },
  ecoGallery: { verified: "실제 호출(XML)", fields: `${DC}, spatial, temporalCoverage, person, language, reference, rights, copyrightOthers, uci, contributor`, notes: ["totalCount 268, 사진 제목만 있고 이미지 URL 없음 → 사진은 비정형데이터(ecoPhotos) 사용"] },
  photoGallery: { verified: "실제 호출(XML)", fields: `${DC}, spatialCoverage, temporal, person, language, sourceTitle, rights, copyrightOthers, uci, contributor` },
  lawn: { verified: "CSV 실제 헤더(odcloud 401)", fields: "순서, 장소, 개방시간, 개방내용, 링크" },
  hotNews: { verified: "odcloud 실제 응답", fields: "등록일, 순번, 시작일, 제목, 종료일, 파일위치, 핫뉴스번호, 홈페이지 주소" },
  ecoPhotos: { verified: "원본 zip(233장) 직접 확인", fields: "파일명 `YYYYMMDD_장소명(번호).jpg` (CP949 한글 파일명)", notes: ["날짜는 모두 2012년 → 등록일로 판단('겨울' 사진이 8월 날짜), 9자리 날짜 오타 3건·구분자 누락 1건", "명소 128개 표기 → 20개 명소로 정규화, 오타 보정(몽촌통성→몽촌토성, 벗꽃→벚꽃)", "WebP 최대 1200px·장당 200KB 이하(134MB → 35MB)"] },
  realistic: { verified: "odcloud 실제 호출(2026-11-28, DATA_GO_KR_KEY) + KSPO DOME 원본 zip 직접 확인", fields: "API: 구분, 순번, 장소, 파일명, 홈페이지주소, 확장자 (14행) / 원본: sketchfab(설계용)/source/temp_export.zip → temp_export.dae(COLLADA, SketchUp 22, 475MB, 지오메트리 104,540개, 면 263만 개) + 텍스처", notes: ["API 는 3D 파일 목록: KSPO DOME(SKP·DAE), SK핸드볼경기장·우리금융아트홀·88잔디마당·수변무대(SKP·GLB·E57). 파일은 포털 다운로드·한국체육산업개발 홈페이지", "trimesh 로 재질 색상별 병합·간소화(35만 면) → gltf-transform KHR_mesh_quantization → 7.9MB GLB", "텍스처는 간소화 후 UV 보존이 어려워 평균색으로 대체"] },
  skating: { verified: "실제 호출(XML)", fields: `${DC}, spatialCoverage, temporal, person, language, sourceTitle, rights, copyrightOthers, uci, contributor` },
  skatingEvents: { verified: "odcloud 실제 응답", fields: "등록일자, 마감구분, 순번, 스케이트장이벤트일련번호, 이벤트시작일자, 이벤트종료일자, 제목, 파일경로" },
  pool: { verified: "실제 호출(XML)", fields: `${DC}, spatialCoverage, temporal, person, language, sourceTitle, rights, copyrightOthers, uci, contributor` },
  poolCourses: { verified: "CSV 실제 헤더(odcloud 401)", fields: "일련번호, 강좌번호, 강좌서브번호, 시작월, 강좌코드명, 강좌명, 시작종료시간, 정원, 요일, 강습반, 강좌금액, 시작종료일자, 링크주소" },
  sportsCenter: { verified: "실제 호출(XML)", fields: `${DC}, spatialCoverage, temporal, person, language, sourceTitle, rights, copyrightOthers, uci, contributor`, notes: ["게이트웨이 504 간헐 발생"] },
  sportsCourses: { verified: "odcloud 실제 응답", fields: "강좌명, 강좌서브일련번호, 강좌일련번호, 수강금액, 수강대상, 수강시간, 수강시작일, 수강요일, 수강월, 수강종료일, 일련번호, 정원, 종목" },
  bundang: { verified: "실제 호출(XML, 2026-11-28)", fields: "title, creator, regDate, collectionDb, description", notes: ["3,408건, 오래된 글부터 옴(1쪽 2014~2016년, 마지막 쪽 2019~2021년)", "regDate 는 일괄 적재일(2023-01-05 / 2024-12-03)이라 글 작성일이 아님", "제목에 적힌 연도가 작년보다 오래돼 주민 모드 공지에서는 뺌(lib/data/freshness.ts)"] },
  bundangCourses: { verified: "CSV 실제 헤더(odcloud 401)", fields: "일련번호, 강좌번호, 시작월일, 종목, 강좌명, 시작종료시간, 정원, 요일, 강습반, 금액, 시작일, 종료일" },
  ilsan: { verified: "실제 호출(XML, 2026-11-28)", fields: `${DC}, spatialCoverage, temporal, ...`, notes: ["최근 글(2026-11)까지 있음 — 주민 모드 스포츠센터 공지에 '일산'으로 표시"] },
  ilsanCourses: { verified: "CSV 실제 헤더(odcloud 401)", fields: "일련번호, 강좌번호, 강좌서브번호, 시작월, 강좌코드명, 강좌명, 시작종료시간, 정원, 요일, 강습반, 강좌금액, 시작종료일자, 링크주소" },
  sportsEvents: { verified: "CSV 실제 헤더(odcloud 401)", fields: "일련번호, 이벤트 일련번호, 스포츠센터, 제목, 홈페이지링크, 시작일, 종료일, 첨부링크, 등록일" },
  soccer: { verified: "실제 호출(XML)", fields: `${DC}, spatialCoverage, temporal, person, language, sourceTitle, rights, copyrightOthers, uci, contributor` },
  courses: { verified: "실제 호출(XML, 2026-11-28)", fields: "title, creator, regDate, collectionDb, description, url", notes: ["46건 모두 2014~2015년 올림픽스케이트장 강습·이벤트 글(중복 포함). 명세의 charge·temporalCoverage 등은 비어 있음", "진행 중 강좌로 보이지 않게 주민 모드에서 뺌(lib/data/freshness.ts)"] },
  library: { verified: "실제 호출(XML)", fields: "title, alternativeTitle, creator, regDate, issuedDate, collectionDb, subject, subjectCategory, subjectKeyword, format, medium, language, sourceTitle, referenceIdentifier, localId, rights, uci, description, subDescription, url, contributor" },
  monthlyParking: { verified: "odcloud 실제 응답", fields: "연도, 월, 주차대수, 주차장소", notes: ["예: `{\"연도\":2023,\"월\":\"01월\",\"주차대수\":55937,\"주차장소\":\"올림픽공원\"}` (72행, 2023~2025)"] },
};

const api = existsSync("data/processed/_api-status.json") ? JSON.parse(readFileSync("data/processed/_api-status.json", "utf8")) : { datasets: {} };
const quality = existsSync("data/processed/_quality-file.json") ? JSON.parse(readFileSync("data/processed/_quality-file.json", "utf8")).datasets : {};
const STALE_DAYS: Record<string, number> = { 실시간: 90, 월간: 45, 반기: 200, 연간: 400 };
const today = new Date().toISOString().slice(0, 10);

function keyEnv(d: DatasetInfo) {
  if (d.auth === "kcisa") return `KCISA_KEY_${d.key.toUpperCase()}`;
  if (d.auth === "dataGoKr") return "DATA_GO_KR_KEY";
  if (d.auth === "parking") return "KSPONCO_PARKING_API_KEY";
  if (d.envKey) return [d.envKey].flat().join(" / ");
  return "—";
}
function stale(d: DatasetInfo) {
  if (!d.modified || !d.cycle || !STALE_DAYS[d.cycle]) return false;
  return (Date.parse(today) - Date.parse(d.modified)) / 86400000 > STALE_DAYS[d.cycle];
}

mkdirSync("docs/datasets", { recursive: true });
for (const d of DATASETS) {
  const sp = S[d.key];
  const st = api.datasets?.[d.key];
  const q = quality[d.key];
  const lines = [
    `# ${d.nameKo} (\`${d.key}\`)`,
    "",
    `- 등급 **${d.tier}** · 제공 ${d.provider} · 유형 ${d.kind}${d.cycle ? ` · 갱신 ${d.cycle}` : ""}${d.modified ? ` · 최종수정일 ${d.modified}` : ""}`,
    `- 출처: ${d.url}`,
    d.endpoint ? `- 엔드포인트: \`${d.endpoint}\`` : "",
    d.odcloud ? `- 실시간: odcloud \`https://api.odcloud.kr/api/${d.odcloud}/v1/{uddi}\` (Swagger 로 최신 uddi 선택) — ${ODC_REQ}` : "",
    d.auth === "kcisa" ? `- 요청: ${KCISA_REQ}` : "",
    `- 키 환경변수: \`${keyEnv(d)}\`${d.auth === "kcisa" ? " (없으면 KCISA_API_KEY)" : ""}`,
    st ? `- 점검(${api.checkedAt?.slice(0, 10)}): **${st.status}**${st.fallback ? ` → ${st.fallback} 폴백` : ""} · ${st.count ?? 0}건${st.latest ? ` · 최신 데이터 ${st.latest}` : ""}${st.error ? ` · ${st.error}` : ""}` : "",
    `- 활용: ${d.usage}`,
    "",
    "## 확인한 필드",
    sp ? `근거: ${sp.verified}\n\n\`\`\`\n${sp.fields}\n\`\`\`` : "(보조 데이터)",
    sp?.notes?.length ? `\n## 응답 특이사항\n${sp.notes.map((n) => `- ${n}`).join("\n")}` : "",
    q ? `\n## 품질 진단 (원본 ${q.rows}행 → ${q.kept}건, ${q.via})\n${q.issues.map((i: string) => `- ${i}`).join("\n")}` : "",
    "",
    `어댑터: \`lib/data/adapters/${d.key}.ts\``,
  ].filter((l) => l !== "");
  writeFileSync(path.join("docs/datasets", `${d.key}.md`), lines.join("\n") + "\n");
}

const kspo = DATASETS.filter((d) => d.tier !== "X");
const statusOf = (d: DatasetInfo) => api.datasets?.[d.key]?.status ?? "미점검";
const cnt = (pred: (s: string) => boolean) => kspo.filter((d) => pred(statusOf(d))).length;
const rows = DATASETS.map((d) => {
  const st = api.datasets?.[d.key] ?? {};
  const old = stale(d) ? `⚠ 오래됨(최종수정 ${d.modified})` : d.modified ?? "";
  return `| ${d.tier} | \`${d.key}\` | ${d.nameKo} | \`${keyEnv(d)}\` | **${st.status ?? "미점검"}** | ${st.fallback ?? (st.status === "live" ? "—" : "")} | ${st.count ?? ""} | ${st.latest ?? ""} | ${old} | [스펙](docs/datasets/${d.key}.md) |`;
});
writeFileSync(
  "DATA_STATUS.md",
  `# DATA_STATUS — 활용 데이터 현황

> 자동 생성: \`npx tsx --conditions=react-server --env-file=.env scripts/check-apis.ts && npx tsx scripts/gen-docs.ts\`
> 점검 시각: ${api.checkedAt ?? "-"} · 실제 호출 결과(키 값은 기록하지 않음). 실행 중 상태는 앱 **/developers**, **/admin → 데이터 품질 리포트**.

**한국체육산업개발 데이터 ${kspo.length}종** — live ${cnt((s) => s === "live")} · file ${cnt((s) => s === "file")} · 키 없음 ${cnt((s) => s === "키 없음")} · 키오류 ${cnt((s) => s === "키오류")} · 응답없음 ${cnt((s) => s === "응답없음")} · 기타 ${cnt((s) => !["live", "file", "키 없음", "키오류", "응답없음"].includes(s))}

상태 정의
- **live**: 실시간 API 정상 응답
- **file**: data.go.kr 파일 원본·수집 스크립트로 만든 \`data/processed/<key>.json\` (연계 데이터는 5초당 1회 제한으로 스크립트 수집)
- **키 없음**: 환경변수 미설정 → fixture(예시 데이터, 화면에 '예시' 배지)로 폴백
- **키오류**: 키 거부(401). data.go.kr 의 경우 해당 데이터 활용신청이 안 된 상태 → file 폴백
- **응답없음**: 타임아웃·5xx(504 간헐) → 캐시 → file/fixture 폴백
- **응답 형식 이상**: 응답은 오나 쓸 수 있는 값이 없음(예: 운영현황 수치 없음)
- **오래됨**: 상세페이지 최종수정일이 갱신주기를 넘김 (실시간 90일·월간 45일·반기 200일·연간 400일)

| 등급 | key | 데이터 | 키 환경변수 | 상태 | 폴백 | 건수 | 최신 데이터 | 최종수정일 | 스펙 |
|---|---|---|---|---|---|---|---|---|---|
${rows.join("\n")}

## 엔드포인트 확인 메모
- 종목정보(15144839)·편의시설(15089799)·입출차(15138735)는 data.go.kr 활용신청 승인 내역의 Swagger 로 확인 후 연결(2026-11-27)
- 편의시설은 서울올림픽기념국민체육진흥공단 제공이라 보조(X)로 분류
`
);
console.log("docs/datasets/*.md + DATA_STATUS.md written");
