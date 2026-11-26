/**
 * docs/datasets/<key>.md 와 DATA_STATUS.md 생성.
 * 필드 목록은 모두 직접 확인한 값:
 *   - 파일데이터: data/raw/*.csv 실제 헤더 (+ data.go.kr '데이터 항목(컬럼) 정보')
 *   - LINK형 API: 문화데이터광장 상세페이지 '출력 값 상세표' (data.go.kr → selectApiLinkUrl.do 로 연결된 페이지)
 * 사용: npx tsx scripts/gen-docs.ts
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DATASETS } from "../lib/data/registry";

const DC_BASE = "title, alternativeTitle, creator, regDate, collectionDb, subjectCategory, subjectKeyword, extent, description";
const DC_TAIL = "person, language, sourceTitle, rights, copyrightOthers, uci, contributor";
const KCISA_REQ = "serviceKey(필수), numOfRows, pageNo";

interface Spec {
  verifiedFrom: string;
  fields: string;
  mapping?: string;
  unverified?: string;
  culturePage?: string;
}

const C = (id: number) => `https://www.culture.go.kr/data/openapi/openapiView.do?id=${id}`;

const SPECS: Record<string, Spec> = {
  linked: { verifiedFrom: "문화데이터광장 상세", culturePage: C(675), fields: "TITLE, URL, LOCAL_ID, ISSUED_DATE, DESCRIPTION, COLLECTED_DATE, REG_DT", mapping: "DESCRIPTION 내부 항목 → LinkedHour{date,hour,carsIn,carsOut,eventTitle,tempC,rainMm,humidity}", unverified: "DESCRIPTION 안의 세부 항목(일자·시간대·차량대수·기온·습도·풍향 등, data.go.kr 설명 기준) 표기 형식. 키 승인 후 실제 응답으로 파서 확정 필요." },
  inout: { verifiedFrom: "문화데이터광장 상세 + data.go.kr 설명", culturePage: C(659), fields: "TITLE, URL, LOCAL_ID, ISSUED_DATE, DESCRIPTION, SUB_DESCRIPTION, COLLECTED_DATE, REG_DT (설명상 구성: 입차일시, 출차일시, 입차일, 주차구역)", mapping: "scripts/fetch-kcisa.ts 로 전체 수집 → scripts/build-exit-model.ts 에서 (입차일시, 출차일시, 주차구역) 사용", unverified: "입차일시/출차일시가 DESCRIPTION·SUB_DESCRIPTION 중 어디에 어떤 형식으로 들어가는지. 장기주차는 출차일시 누락(설명에 명시)." },
  parkingLive: { verifiedFrom: "한국체육산업개발 pubData/64 + 실제 호출", fields: "요청: apiKey / 응답: parking_sum (예: [{\"parking_sum\":1622}])", mapping: "parking_sum → ParkingLive.total (동2·남2·북2 합계)" },
  parkingCongestion: { verifiedFrom: "CSV 실제 헤더", fields: "일련번호, 주차장아이디, 주차구역, 혼잡도(원활/혼잡/만차), 등록일, 등록시간", mapping: "혼잡도 → smooth/busy/full, 등록시간 → hour 만 사용 (분:초 품질 이슈)" },
  eventsEn: { verifiedFrom: "CSV 실제 헤더", fields: "일련번호, 공연제목, 조회수, 상세주소, 공연이미지, 공연일자", mapping: "공연제목→title, 공연일자→startDate, 공연이미지→imageUrl, 상세주소→url (공연장 컬럼 없음 → 제목 키워드로 추정)" },
  events: { verifiedFrom: "문화데이터광장 상세", culturePage: C(96), fields: `${DC_BASE}, spatial, temporalCoverage, ${DC_TAIL}`, mapping: "title→제목, spatial→공연장, temporalCoverage→기간", unverified: "temporalCoverage 날짜 표기 형식" },
  rentals: { verifiedFrom: "문화데이터광장 상세", culturePage: C(353), fields: `${DC_BASE}, spatial, temporalCoverage, person, language, sourceTitle, referenceIdentifier, rights, copyrightOthers, url, contributor`, mapping: "title→행사명, spatial→장소, temporalCoverage→기간", unverified: "temporalCoverage 날짜 표기 형식" },
  operations: { verifiedFrom: "문화데이터광장 상세", culturePage: C(351), fields: `${DC_BASE}, spatialCoverage, temporal, person, language, sourceTitle, referenceIdentifier, rights, copyrightOthers, url, contributor`, mapping: "연·월, 입장객 수, 주차(출입차량) 수 추출", unverified: "입장객·주차 수치가 들어있는 필드와 형식 (설명: 연·월별 주차 수 및 입장객 수)" },
  lostItems: { verifiedFrom: "문화데이터광장 상세 + data.go.kr 설명", culturePage: C(420), fields: `${DC_BASE}, spatialCoverage, temporal, ${DC_TAIL}`, mapping: "title→품명, extent→수량, spatialCoverage→습득장소, regDate→접수일자 (개인정보 마스킹)", unverified: "품명/수량/습득장소의 필드 매핑(설명 기준 추정) — 키 승인 후 검증" },
  faq: { verifiedFrom: "CSV 실제 헤더 + 컬럼정의(영문명 rnum, FAQ_SEQ_N, category, SBJT, TXT, MDF_D)", fields: "순번, 일련번호, 카테고리, 제목, 내용, 등록일", mapping: "제목→question, 내용→answer" },
  notices: { verifiedFrom: "문화데이터광장 상세", culturePage: C(116), fields: `${DC_BASE}, spatialCoverage, temporal, ${DC_TAIL}` },
  news: { verifiedFrom: "문화데이터광장 상세", culturePage: C(120), fields: `${DC_BASE}, spatialCoverage, temporal, ${DC_TAIL}` },
  posters: { verifiedFrom: "data.go.kr 목록(문화포털 API 가이드 링크)", fields: "문화포털(culture.go.kr) API 가이드 페이지로 연결 — 상세 스펙 미확인", unverified: "엔드포인트·필드 전체" },
  trees: { verifiedFrom: "문화데이터광장 상세", culturePage: C(357), fields: `${DC_BASE}, subDescription, spatial, temporalCoverage, person, language, reference, referenceIdentifier, rights, copyrightOthers, url, contributor` },
  roseSquare: { verifiedFrom: "문화데이터광장 상세", culturePage: C(126), fields: `${DC_BASE}, spatial, temporalCoverage, person, language, reference, rights, copyrightOthers, uci, contributor` },
  ecoGallery: { verifiedFrom: "문화데이터광장 상세", culturePage: C(111), fields: `${DC_BASE}, spatial, temporalCoverage, person, language, reference, rights, copyrightOthers, uci, contributor` },
  photoGallery: { verifiedFrom: "문화데이터광장 상세", culturePage: C(112), fields: `${DC_BASE}, spatialCoverage, temporal, ${DC_TAIL}` },
  lawn: { verifiedFrom: "CSV 실제 헤더", fields: "순서, 장소, 개방시간, 개방내용, 링크", mapping: "개방내용 'MM-DD ~ MM-DD' → openFrom/openTo" },
  skating: { verifiedFrom: "문화데이터광장 상세", culturePage: C(123), fields: `${DC_BASE}, spatialCoverage, temporal, ${DC_TAIL}` },
  skatingEvents: { verifiedFrom: "CSV 실제 헤더", fields: "순번, 스케이트장이벤트일련번호, 제목, 이벤트시작일자, 이벤트종료일자, 마감구분, 파일경로, 등록일자" },
  tennis: { verifiedFrom: "한국체육산업개발 pubData/59·60 + 실제 호출", fields: "엔드포인트 monthlyApi.do — 키 없이 호출 시 {\"error\":\"잘못된 API 키\"}", unverified: "요청 변수명·응답 필드 (공개 키·명세 미게시)" },
  pool: { verifiedFrom: "문화데이터광장 상세", culturePage: C(121), fields: `${DC_BASE}, spatialCoverage, temporal, ${DC_TAIL}` },
  poolCourses: { verifiedFrom: "CSV 실제 헤더 + 컬럼정의(영문명 rnum,title,startmonth,lessoncode,lessonname,time,number,day,study_obj,gene_pay,date,url)", fields: "일련번호, 강좌번호, 강좌서브번호, 시작월, 강좌코드명, 강좌명, 시작종료시간, 정원, 요일, 강습반, 강좌금액, 시작종료일자, 링크주소" },
  sportsCenter: { verifiedFrom: "문화데이터광장 상세", culturePage: C(124), fields: `${DC_BASE}, spatialCoverage, temporal, ${DC_TAIL}` },
  sportsCourses: { verifiedFrom: "CSV 실제 헤더", fields: "일련번호, 강좌일련번호, 강좌서브일련번호, 수강월, 종목, 강좌명, 수강시간, 정원, 수강요일, 수강대상, 수강금액, 수강시작일, 수강종료일" },
  bundang: { verifiedFrom: "문화데이터광장 상세", culturePage: C(117), fields: `${DC_BASE}, spatialCoverage, temporal, ${DC_TAIL}` },
  bundangCourses: { verifiedFrom: "CSV 실제 헤더", fields: "일련번호, 강좌번호, 시작월일, 종목, 강좌명, 시작종료시간, 정원, 요일, 강습반, 금액, 시작일, 종료일" },
  ilsan: { verifiedFrom: "문화데이터광장 상세", culturePage: C(122), fields: `${DC_BASE}, spatialCoverage, temporal, ${DC_TAIL}` },
  ilsanCourses: { verifiedFrom: "CSV 실제 헤더", fields: "일련번호, 강좌번호, 강좌서브번호, 시작월, 강좌코드명, 강좌명, 시작종료시간, 정원, 요일, 강습반, 강좌금액, 시작종료일자, 링크주소" },
  sportsEvents: { verifiedFrom: "CSV 실제 헤더", fields: "일련번호, 이벤트 일련번호, 스포츠센터, 제목, 홈페이지링크, 시작일, 종료일, 첨부링크, 등록일" },
  soccer: { verifiedFrom: "문화데이터광장 상세", culturePage: C(128), fields: `${DC_BASE}, spatialCoverage, temporal, ${DC_TAIL}` },
  courses: { verifiedFrom: "문화데이터광장 상세", culturePage: C(398), fields: "title, creator, regDate, collectionDb, subjectCategory, description, charge, temporalCoverage, person, language, sourceTitle, url" },
  library: { verifiedFrom: "문화데이터광장 상세", culturePage: C(405), fields: "title, alternativeTitle, creator, regDate, issuedDate, collectionDb, subject, subjectCategory, subjectKeyword, format, medium, language, sourceTitle, referenceIdentifier, localId, rights, uci, description, subDescription, url, contributor" },
  monthlyMembers: { verifiedFrom: "문화데이터광장 상세", culturePage: C(352), fields: `${DC_BASE}, spatialCoverage, temporal, person, language, sourceTitle, referenceIdentifier, rights, copyrightOthers, url, contributor` },
};

const quality = existsSync("data/processed/_quality-file.json") ? JSON.parse(readFileSync("data/processed/_quality-file.json", "utf8")).datasets : {};

function statusOf(key: string): { status: string; why: string } {
  const d = DATASETS.find((x) => x.key === key)!;
  if (existsSync(`data/processed/${key}.json`)) return { status: "file", why: "data.go.kr 파일데이터 원본 가공" };
  if (key === "parkingLive") return { status: "live", why: "공개 키로 실시간 호출" };
  if (d.envKey) {
    const fx = existsSync(`data/fixtures/${key}.json`);
    return { status: fx ? "fixture" : "—", why: `${[d.envKey].flat().join(" 또는 ")} 입력 시 live` };
  }
  return { status: "live", why: "" };
}

mkdirSync("docs/datasets", { recursive: true });
for (const d of DATASETS) {
  const sp = SPECS[d.key];
  const q = quality[d.key];
  const st = statusOf(d.key);
  const md = [
    `# ${d.nameKo} (\`${d.key}\`)`,
    "",
    `- 등급: **${d.tier}** · 제공: ${d.provider} · 유형: ${d.kind}${d.cycle ? ` · 갱신주기: ${d.cycle}` : ""}${d.modified ? ` · 최종 수정일: ${d.modified}` : ""}`,
    `- 출처: ${d.url}`,
    d.endpoint ? `- 엔드포인트: \`${d.endpoint}\`` : "",
    sp?.culturePage ? `- 스펙 확인 페이지: ${sp.culturePage}` : "",
    d.endpoint?.includes("kcisa") ? `- 요청 인자: ${KCISA_REQ}` : "",
    `- 현재 상태: **${st.status}** ${st.why ? `(${st.why})` : ""}`,
    `- 활용: ${d.usage}`,
    "",
    "## 확인한 필드",
    sp ? `확인 근거: ${sp.verifiedFrom}` : "",
    "",
    sp ? "```\n" + sp.fields + "\n```" : "(타 기관 데이터 — 9단계에서 확인)",
    sp?.mapping ? `\n## 정규화 매핑\n${sp.mapping}` : "",
    sp?.unverified ? `\n## 미확인(키 승인 후 검증 필요)\n${sp.unverified}` : "",
    q ? `\n## 품질 진단 (원본 ${q.rows}행 → ${q.kept}건)\n${q.issues.map((i: string) => `- ${i}`).join("\n")}` : "",
    "",
    `어댑터: \`lib/data/adapters/${d.key}.ts\``,
    "",
  ]
    .filter((l) => l !== "")
    .join("\n");
  writeFileSync(path.join("docs/datasets", `${d.key}.md`), md + "\n");
}

const kspo = DATASETS.filter((d) => d.tier !== "X");
const rows = DATASETS.map((d) => {
  const st = statusOf(d.key);
  return `| ${d.tier} | \`${d.key}\` | ${d.nameKo} | ${d.kind} | **${st.status}** | ${st.why} | [상세](docs/datasets/${d.key}.md) |`;
});
const count = (s: string) => kspo.filter((d) => statusOf(d.key).status === s).length;
writeFileSync(
  "DATA_STATUS.md",
  `# DATA_STATUS — 활용 데이터 현황

> 자동 생성: \`npx tsx scripts/gen-docs.ts\` (생성 시각 ${new Date().toISOString()})
> 런타임 실제 상태(키 입력 여부·API 응답)는 앱의 **/developers** 와 **/admin → 데이터 품질 리포트**에서 실시간으로 확인할 수 있습니다.

**한국체육산업개발 데이터 ${kspo.length}종 연결** — live ${count("live")} · file ${count("file")} · fixture ${count("fixture")} · 미연결 ${count("—")}
(타 기관 보조 데이터 ${DATASETS.length - kspo.length}종 별도)

상태 정의
- **live**: 실시간 API 호출 (실패 시 자동으로 file → fixture 폴백)
- **file**: data.go.kr 파일데이터 원본(\`data/raw\`)을 가공한 \`data/processed/<key>.json\`
- **fixture**: 키 승인 전 샘플(\`data/fixtures/<key>.json\`). 화면에 '샘플' 배지 표시. 키 입력 시 코드 변경 없이 live 로 전환

| 등급 | key | 데이터 | 유형 | 상태 | 비고 | 스펙 |
|---|---|---|---|---|---|---|
${rows.join("\n")}

## 키 승인 후 할 일
1. \`.env.local\`(또는 Vercel 환경변수)에 \`KCISA_API_KEY\` 입력 → fixture 19종이 자동으로 live 전환
2. \`npx tsx scripts/fetch-kcisa.ts inout linked\` 로 입출차 240만 건·연계 데이터 수집 → \`npx tsx scripts/build-exit-model.ts\` 로 출차 모델 재생성
3. \`npx tsx scripts/gen-docs.ts\` 로 이 문서 갱신
`
);
console.log("docs/datasets/*.md + DATA_STATUS.md written");
