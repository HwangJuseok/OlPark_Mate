import { odcloudAdapter } from "../odcloudAdapter";
import type { Facility } from "../types";

/**
 * 올림픽공원 편의시설 정보 — data.go.kr 15089799 (서울올림픽기념국민체육진흥공단), odcloud
 * 실제 응답: 순번, 구분(쓰레기통·자판기·화장실·간이편의점·식음료판매점·음수대·흡연구역), 위치, 상세위치, 위도, 경도, 비고 — 161곳
 */
export const facilities = odcloudAdapter<Facility>("facilities");
