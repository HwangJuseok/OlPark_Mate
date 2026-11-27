/**
 * 올림픽공원 공연장 사전.
 * - name/aliases: 공연장 명칭(공개 정보)과 데이터 제목에서 흔히 쓰이는 표기
 * - scale: 출차 모델용 공연 규모 구분. **가정값** (수용 인원 공식 수치를 데이터로 확보하지 못함 → docs/model.md)
 * - outdoor: 야외 여부 (우천 경고용)
 */
export interface Venue {
  id: string;
  nameKo: string;
  nameEn: string;
  aliases: string[];
  scale: "small" | "medium" | "large";
  outdoor: boolean;
  /** 가까운 주차구역(혼잡도 데이터의 주차구역 코드와 직접 매핑되는 공식 자료는 없음 → 가정) */
  nearZones: string[];
}

export const VENUES: Venue[] = [
  { id: "kspodome", nameKo: "KSPO DOME(체조경기장)", nameEn: "KSPO DOME", aliases: ["kspo dome", "kspodome", "케이스포돔", "체조경기장", "gymnastics", "체조"], scale: "large", outdoor: false, nearZones: ["P1A", "P1B", "P2"] },
  { id: "arena", nameKo: "티켓링크 라이브 아레나(핸드볼경기장)", nameEn: "Ticketlink Live Arena", aliases: ["ticketlink live arena", "티켓링크 라이브 아레나", "handball", "핸드볼경기장", "핸드볼"], scale: "medium", outdoor: false, nearZones: ["P4", "P5"] },
  { id: "muselive", nameKo: "뮤즈라이브(올림픽홀 내)", nameEn: "Muse Live (in Olympic Hall)", aliases: ["뮤즈라이브", "muse live"], scale: "small", outdoor: false, nearZones: ["P6", "P7"] },
  { id: "olympichall", nameKo: "올림픽홀", nameEn: "Olympic Hall", aliases: ["olympic hall", "올림픽홀"], scale: "medium", outdoor: false, nearZones: ["P6", "P7"] },
  { id: "woori", nameKo: "우리금융아트홀", nameEn: "Woori Financial Art Hall", aliases: ["woori", "우리금융아트홀", "우리금융 아트홀"], scale: "small", outdoor: false, nearZones: ["P8", "P9"] },
  { id: "lawn88", nameKo: "88잔디마당", nameEn: "88 Lawn", aliases: ["88잔디마당", "88 lawn", "88마당", "festival", "페스티벌", "fest"], scale: "large", outdoor: true, nearZones: ["P10", "P11"] },
  { id: "waterstage", nameKo: "수변무대", nameEn: "Waterside Stage", aliases: ["수변무대", "waterside", "88호수수변무대"], scale: "small", outdoor: true, nearZones: ["P8"] },
];

export const VENUE_MAP: Record<string, Venue> = Object.fromEntries(VENUES.map((v) => [v.id, v]));

/** 제목/장소 문자열에서 공연장 추정 */
export function inferVenue(text?: string): Venue | undefined {
  if (!text) return undefined;
  const t = text.toLowerCase();
  return VENUES.find((v) => v.aliases.some((a) => t.includes(a.toLowerCase())) || t.includes(v.nameKo.toLowerCase()));
}

export function venueName(id: string | undefined, lang: string) {
  const v = id ? VENUE_MAP[id] : undefined;
  if (!v) return lang === "ko" ? "장소 미상" : "Venue unknown";
  return lang === "ko" ? v.nameKo : v.nameEn;
}
