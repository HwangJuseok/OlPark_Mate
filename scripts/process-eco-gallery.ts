/**
 * 생태공원 갤러리 비정형데이터(사진) → public/gallery/*.webp + data/processed/ecoPhotos.json
 *  1) 원본 zip 압축 해제: python scripts/unzip-kr.py <zip> data/raw/eco-gallery data/raw/eco-gallery/_list.txt
 *     (CP949 한글 파일명·"#Uc0dd" 이스케이프 복원)
 *  2) 파일명 "YYYYMMDD_장소명(번호).jpg" 파싱 → 날짜·제목·정규화 명소·계절
 *  3) WebP 변환: 긴 변 최대 1200px, 장당 200KB 이하가 될 때까지 품질을 낮춤
 * 사용: npx tsx scripts/process-eco-gallery.ts
 */
import { mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { DATASET_MAP } from "../lib/data/registry";
import type { EcoPhoto } from "../lib/data/types";

const SRC = "data/raw/eco-gallery/생태갤러리";
const OUT = "public/gallery";
const MAX_BYTES = 200 * 1024;

/** 장소명 → 공원 명소 정규화 (먼저 맞는 규칙 우선). 오타 보정: 몽촌통성→몽촌토성, 벗꽃→벚꽃 */
const SPOTS: [RegExp, string][] = [
  [/음악분수/, "몽촌해자 음악분수"],
  [/몽촌해자/, "몽촌해자"],
  [/몽촌[토통]성|목책/, "몽촌토성"],
  [/세계평화의문/, "세계평화의문"],
  [/평화의광장|국기광장/, "평화의광장"],
  [/나홀로나무/, "나홀로나무"],
  [/내성농장|원두막|허수아비|물레방아|조롱박/, "내성농장"],
  [/들꽃마루|해바라기/, "들꽃마루"],
  [/야생화단지|덩굴식물/, "야생화단지"],
  [/장미/, "장미광장"],
  [/88마당/, "88잔디마당"],
  [/88호수|수변무대/, "88호수"],
  [/곰말다리/, "곰말다리"],
  [/백호다리/, "백호다리"],
  [/만남의 광장/, "만남의광장"],
  [/한얼광장/, "한얼광장"],
  [/낙엽의\s?거리/, "낙엽의거리"],
  [/수영경기장|수영장/, "올림픽수영장"],
  [/가상의 구|조각/, "조각공원"],
  [/은행나무/, "은행나무"],
];
const SEASON_KW: [RegExp, EcoPhoto["season"]][] = [
  [/겨울|눈내리|눈 내리|철새/, "winter"],
  [/가을|낙엽|단풍/, "autumn"],
  [/여름|해바라기/, "summer"],
  [/봄|벚꽃|벗꽃|4월|꽃나들이/, "spring"],
];
const monthSeason = (m: number): EcoPhoto["season"] => (m >= 3 && m <= 5 ? "spring" : m >= 6 && m <= 8 ? "summer" : m >= 9 && m <= 11 ? "autumn" : "winter");

function parseName(file: string) {
  const base = file.replace(/\.jpe?g$/i, "");
  const m = base.match(/^(\d+)_?(.*)$/);
  const dateRaw = m?.[1] ?? "";
  let title = (m?.[2] ?? base).replace(/\(\d+\)$/, "").replace(/\d+$/, "").trim();
  title = title.replace(/몽촌통성/g, "몽촌토성").replace(/벗꽃/g, "벚꽃");
  let date: string | undefined;
  let dateValid = false;
  if (/^\d{8}$/.test(dateRaw)) {
    const d = `${dateRaw.slice(0, 4)}-${dateRaw.slice(4, 6)}-${dateRaw.slice(6, 8)}`;
    dateValid = !Number.isNaN(Date.parse(d)) && Number(dateRaw.slice(4, 6)) <= 12;
    if (dateValid) date = d;
  }
  const spot = SPOTS.find(([re]) => re.test(title))?.[1] ?? "올림픽공원 전경";
  const kw = SEASON_KW.find(([re]) => re.test(title));
  const season = kw ? kw[1] : date ? monthSeason(Number(date.slice(5, 7))) : null;
  return { dateRaw, date, dateValid, title, spot, season, seasonFrom: kw ? ("keyword" as const) : date ? ("month" as const) : null };
}

async function toWebp(src: string, dst: string) {
  // 1200px 에서 품질을 낮춰도 200KB 를 넘는 사진(디테일이 많은 풍경)은 해상도를 단계적으로 낮춘다
  for (const width of [1200, 1000, 860, 720]) {
    const img = sharp(src).rotate().resize({ width, height: width, fit: "inside", withoutEnlargement: true });
    for (const q of [80, 72, 64, 56, 48, 40]) {
      const buf = await img.clone().webp({ quality: q, effort: 5 }).toBuffer({ resolveWithObject: true });
      if (buf.data.length <= MAX_BYTES) {
        writeFileSync(dst, buf.data);
        return { bytes: buf.data.length, width: buf.info.width, height: buf.info.height, quality: q };
      }
    }
  }
  throw new Error(`200KB 이하로 줄일 수 없음: ${src}`);
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const files = readdirSync(SRC).filter((f) => /\.jpe?g$/i.test(f)).sort();
  const items: EcoPhoto[] = [];
  let over = 0;
  let srcBytes = 0;
  for (const [i, f] of files.entries()) {
    const id = `eco-${String(i + 1).padStart(3, "0")}`;
    const meta = parseName(f);
    srcBytes += statSync(path.join(SRC, f)).size;
    const w = await toWebp(path.join(SRC, f), path.join(OUT, `${id}.webp`));
    if (w.bytes > MAX_BYTES) over++;
    items.push({ id, file: `/gallery/${id}.webp`, originalName: f, ...meta, width: w.width, height: w.height, bytes: w.bytes });
  }
  const info = DATASET_MAP.ecoPhotos;
  const bySpot: Record<string, number> = {};
  items.forEach((p) => (bySpot[p.spot] = (bySpot[p.spot] ?? 0) + 1));
  const quality = {
    files: items.length,
    invalidDates: items.filter((p) => !p.dateValid).map((p) => p.originalName),
    years: [...new Set(items.map((p) => p.date?.slice(0, 4)).filter(Boolean))],
    seasonByKeyword: items.filter((p) => p.seasonFrom === "keyword").length,
    seasonByMonth: items.filter((p) => p.seasonFrom === "month").length,
    bySpot,
    typoFixed: files.filter((f) => /몽촌통성|벗꽃/.test(f)),
    srcMB: Math.round(srcBytes / 1e5) / 10,
    outMB: Math.round(items.reduce((s, p) => s + p.bytes, 0) / 1e5) / 10,
    over200KB: over,
  };
  writeFileSync(
    "data/processed/ecoPhotos.json",
    JSON.stringify({ source: { key: "ecoPhotos", dataset: info.nameKo, provider: info.provider, url: info.url, mode: "file" }, fetchedAt: new Date().toISOString(), note: "파일명 날짜는 등록일로 보임(2012년 8~9월에 '겨울' 사진 다수) → 계절은 파일명 키워드 우선", quality, items }, null, 0)
  );
  console.log(JSON.stringify(quality, null, 1));
}
void main();
