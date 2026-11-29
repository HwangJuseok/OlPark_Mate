/**
 * 역→공연장 저장본(data/processed/venueAccess.json — TMAP·SK 응답)을 빌드·테스트 전에 준비한다. 이 파일은 약관을 고려해
 * 공개 저장소에 두지 않는다(.gitignore, docs/decisions.md D-072). 순서:
 *  1. 환경 변수 VENUE_ACCESS_B64(gzip → base64) 가 있으면 그 값으로 파일을 쓴다 — 배포(Vercel)·CI(GitHub Secrets) 경로
 *  2. 없고 로컬 파일이 이미 있으면 그대로 둔다
 *  3. 둘 다 없으면 공개 대체 파일(venueAccess.public.json: 서울시 역 좌표·엘리베이터·리프트만, stub:true)을 복사하고 그 사실을 출력한다
 *     → 새 클론에서도 설치·테스트·빌드가 돈다. TMAP 값이 필요한 테스트·골든 비교는 "TMAP 저장본 없음(비공개)"으로 건너뛴다
 *  Vercel 빌드(VERCEL=1)에서 1·2 가 모두 안 되면 빌드를 실패시켜 이전 배포를 유지한다(VENUE_ACCESS_ALLOW_STUB=1 이면 대체 파일로 진행).
 *  값 만들기(로컬, 파일로만 — 내용을 출력하지 않는다): node scripts/ensure-venue-access.mjs --encode <출력 파일>
 *  실행: npm install 뒤(postinstall)·next build 앞(prebuild)에 자동으로 돈다. 파일 내용은 어디에도 출력하지 않는다.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";

const FILE = "data/processed/venueAccess.json";
const STUB = "data/processed/venueAccess.public.json";

const enc = process.argv.indexOf("--encode");
if (enc !== -1) {
  const out = process.argv[enc + 1];
  if (!out) throw new Error("사용: node scripts/ensure-venue-access.mjs --encode <출력 파일>");
  const raw = readFileSync(FILE);
  if (JSON.parse(raw.toString("utf8")).stub) throw new Error(`${FILE} 이 대체 파일이다 — 비공개 저장본을 두고 다시 실행`);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, gzipSync(raw).toString("base64"));
  console.log(`→ ${out} (${raw.length} B → base64 ${gzipSync(raw).toString("base64").length}자). 이 값을 배포 환경 변수 VENUE_ACCESS_B64 에 넣는다`);
  process.exit(0);
}

const b64 = process.env.VENUE_ACCESS_B64?.trim();
if (b64) {
  let json;
  try {
    json = gunzipSync(Buffer.from(b64, "base64")).toString("utf8");
    const d = JSON.parse(json);
    if (!d.venues || !Object.keys(d.venues).length) throw new Error("venues 비어 있음");
  } catch (e) {
    console.error(`VENUE_ACCESS_B64 를 읽을 수 없음(${e instanceof Error ? e.message : e}) — 값을 다시 만든다: node scripts/ensure-venue-access.mjs --encode <파일>`);
    process.exit(1);
  }
  writeFileSync(FILE, json);
  console.log(`${FILE}: 환경 변수(VENUE_ACCESS_B64)에서 복원`);
} else if (existsSync(FILE)) {
  const stub = JSON.parse(readFileSync(FILE, "utf8")).stub === true;
  console.log(`${FILE}: ${stub ? "공개 대체 파일(TMAP 저장본 없음 · 비공개)" : "로컬 저장본"} 사용`);
  if (stub && process.env.VERCEL && !process.env.VENUE_ACCESS_ALLOW_STUB) fail();
} else {
  if (process.env.VERCEL && !process.env.VENUE_ACCESS_ALLOW_STUB) fail();
  copyFileSync(STUB, FILE);
  console.log(`${FILE}: TMAP 저장본 없음(비공개) → 공개 대체 파일 복사. 역→공연장 도보 경로·대중교통·지하철 혼잡도는 비어 있고, 이를 쓰는 테스트·골든 비교는 건너뛴다`);
}

function fail() {
  console.error("배포 빌드에 TMAP 저장본이 없다. 환경 변수 VENUE_ACCESS_B64 를 넣고 다시 배포한다(이전 배포는 그대로 유지됨). 대체 파일로 배포하려면 VENUE_ACCESS_ALLOW_STUB=1");
  process.exit(1);
}
