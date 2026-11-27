import { odcloudAdapter } from "../odcloudAdapter";
import type { VenueContentFile } from "../types";

/**
 * 올림픽공원 공연장 실감형 콘텐츠 — data.go.kr 15127487 (한국체육산업개발), odcloud 자동변환 API (DATA_GO_KR_KEY)
 * 실제 응답(2026-11-28): 14행 — 구분(실내/실외), 순번, 장소, 파일명, 홈페이지주소, 확장자
 *   KSPO DOME(SKP·DAE), SK핸드볼경기장·우리금융아트홀·88잔디마당·수변무대(SKP·GLB·E57)
 * 3D 파일 자체가 아니라 '파일 목록'이다. 실제 파일은 공공데이터포털 파일 다운로드·한국체육산업개발 홈페이지에서 받는다.
 * 지금 웹 3D(public/models/kspodome.glb)는 KSPO DOME DAE 를 경량화한 것.
 */
export const realistic = odcloudAdapter<VenueContentFile>("realistic");
