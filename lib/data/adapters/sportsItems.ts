import { odcloudAdapter } from "../odcloudAdapter";
import type { SportsItem } from "../types";

/** 스포츠센터 종목정보 — data.go.kr 15144839, odcloud. 실제 응답: 종목코드, 종목명, 시작 종료일, 등록일 (375건) */
export const sportsItems = odcloudAdapter<SportsItem>("sportsItems");
