#!/usr/bin/env node
/**
 * data.go.kr 파일데이터(CSV) 다운로드 스크립트.
 * - 파일데이터는 로그인 없이 다운로드 가능 (data.go.kr 상세페이지 안내 문구 확인).
 * - 다운로드 흐름은 data.go.kr 의 script_fileDetail.js / script_cmmFunction.js 를 확인해 재현:
 *   1) POST /tcs/dss/selectFileDataDownload.do  (publicDataPk, publicDataDetailPk)  → atchFileId, fileDetailSn
 *   2) GET  /cmm/cmm/fileDownload.do?atchFileId=..&fileDetailSn=..&dataNm=..
 * - 결과는 data/raw/<key>.csv (원본 인코딩 그대로) 로 저장.
 *
 * 사용: node scripts/fetch-filedata.mjs [key ...]
 */
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const BASE = "https://www.data.go.kr";
const OUT = path.resolve("data/raw");

// publicDataPk / publicDataDetailPk 는 각 상세페이지의 fn_fileDataDown(...) 호출 인자에서 확인한 값
export const FILE_DATASETS = {
  faq: ["15089962", "uddi:808028dd-d639-4f44-823f-97db5db5d322"],
  parkingCongestion: ["15164156", "uddi:34862174-8dc7-4230-9d35-ea44801c18f1"],
  eventsEn: ["15149169", "uddi:529e34c7-352f-4d42-a863-b8ba2b7ab8e2"],
  lawn: ["15143220", "uddi:d7523295-7d0e-4b9c-bfaa-c56b116e2da3"],
  skatingEvents: ["15090719", "uddi:8f46ab49-18b4-436b-922e-c5feff9dae0b"],
  poolCourses: ["15101610", "uddi:5b905746-38c5-406a-8d8e-b0f218f7b421"],
  sportsCourses: ["15110953", "uddi:197fd0fc-8ec1-4e8a-9a9f-cbf28d87ac9f"],
  bundangCourses: ["15118652", "uddi:504fe1b0-4573-44bd-b462-b8ff92b2fc90"],
  ilsanCourses: ["15114776", "uddi:daf9cfd0-4975-4646-a324-f16932b866ef"],
  sportsEvents: ["15098997", "uddi:e6d1c627-f8ea-4fa5-b73a-d0253207b323"],
};

async function download(key, [pk, detailPk]) {
  const body = new URLSearchParams({
    publicDataPk: pk,
    publicDataDetailPk: detailPk,
    atchFileId: "",
    fileDetailSn: "1",
    publicDataTyCode: "PR0051",
  });
  const r1 = await fetch(`${BASE}/tcs/dss/selectFileDataDownload.do`, {
    method: "POST",
    body,
    headers: { "content-type": "application/x-www-form-urlencoded" },
  });
  const j = JSON.parse(await r1.text());
  if (!j.status) throw new Error(`${key}: selectFileDataDownload 실패 ${j.error ?? ""}`);
  const info = j.dataSetFileDetailInfo ?? {};
  const name = info.dataNm || info.publicDataSj || key;
  const url = `${BASE}/cmm/cmm/fileDownload.do?atchFileId=${j.atchFileId}&fileDetailSn=${j.fileDetailSn}&dataNm=${encodeURI(name)}`;
  const r2 = await fetch(url);
  if (!r2.ok) throw new Error(`${key}: 다운로드 HTTP ${r2.status}`);
  const buf = Buffer.from(await r2.arrayBuffer());
  if (buf.subarray(0, 200).toString("latin1").toLowerCase().includes("<!doctype html")) {
    throw new Error(`${key}: CSV 대신 HTML 응답 (다운로드 제한/캡차 가능)`);
  }
  await writeFile(path.join(OUT, `${key}.csv`), buf);
  return { key, bytes: buf.length, name, updated: info.updtDt ?? info.lastUpdtDt ?? null };
}

const wanted = process.argv.slice(2);
await mkdir(OUT, { recursive: true });
const results = [];
for (const [key, ids] of Object.entries(FILE_DATASETS)) {
  if (wanted.length && !wanted.includes(key)) continue;
  try {
    const r = await download(key, ids);
    results.push(r);
    console.log(`OK   ${key.padEnd(18)} ${r.bytes} bytes  (${r.name})`);
  } catch (e) {
    console.log(`FAIL ${key.padEnd(18)} ${e.message}`);
  }
}
await writeFile(
  path.join(OUT, "_download-log.json"),
  JSON.stringify({ downloadedAt: new Date().toISOString(), results }, null, 2)
);
