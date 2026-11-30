/**
 * KOPIS 가 한국어로만 주는 고정 패턴 값(요일·관람 연령·가격·예매처 이름)을 4개 언어로 바꾼다(D-076 Ev3).
 *  - 규칙(정규식·사전)으로 바꿀 수 있는 부분만 바꾸고, 자유 텍스트(공연 제목·출연진)는 손대지 않는다.
 *  - 바꾸지 못한 부분이 남으면 `done: false` 를 돌려주고, 화면이 "원문(한국어)" 표시를 붙인다. 지어내지 않는다.
 *  - 화면 표시 전용이다. 챗봇·MCP 도구 응답에는 쓰지 않는다(도구 응답 불변).
 */
import type { Lang } from "@/lib/tools/types";

type T = Record<Lang, string>;
export type Translated = { text: string; done: boolean };

const DOW: Record<string, T> = {
  월요일: { ko: "월요일", en: "Mon", ja: "月曜日", zh: "周一" },
  화요일: { ko: "화요일", en: "Tue", ja: "火曜日", zh: "周二" },
  수요일: { ko: "수요일", en: "Wed", ja: "水曜日", zh: "周三" },
  목요일: { ko: "목요일", en: "Thu", ja: "木曜日", zh: "周四" },
  금요일: { ko: "금요일", en: "Fri", ja: "金曜日", zh: "周五" },
  토요일: { ko: "토요일", en: "Sat", ja: "土曜日", zh: "周六" },
  일요일: { ko: "일요일", en: "Sun", ja: "日曜日", zh: "周日" },
  공휴일: { ko: "공휴일", en: "Holidays", ja: "祝日", zh: "节假日" },
  HOL: { ko: "공휴일", en: "Holidays", ja: "祝日", zh: "节假日" },
  매일: { ko: "매일", en: "Daily", ja: "毎日", zh: "每天" },
};

/** "목요일(19:30), 금요일(18:00)" → "Thu (19:30), Fri (18:00)". 요일 밖의 글자는 그대로 */
export function kopisSchedule(s: string | undefined, lang: Lang): Translated | undefined {
  if (!s) return undefined;
  if (lang === "ko") return { text: s, done: true };
  let done = true;
  const text = s
    .replace(/월요일|화요일|수요일|목요일|금요일|토요일|일요일|공휴일|HOL|매일/g, (m) => DOW[m][lang])
    .replace(/\s*~\s*/g, " – ")
    .replace(/\(/g, " (")
    .replace(/\s+\(/g, " (")
    .trim();
  if (/[가-힣]/.test(text)) done = false;
  return { text, done };
}

/** "만 7세 이상" / "8세 이상" / "전체 관람가" / "36개월 이상" */
export function kopisAge(s: string | undefined, lang: Lang): Translated | undefined {
  if (!s) return undefined;
  const v = s.trim();
  if (lang === "ko") return { text: v, done: true };
  if (/^전체\s*관람가$/.test(v)) return { text: { en: "All ages", ja: "全年齢", zh: "全年龄" }[lang], done: true };
  const y = v.match(/^만?\s*(\d+)\s*세\s*이상$/);
  if (y) return { text: { en: `Ages ${y[1]}+`, ja: `${y[1]}歳以上`, zh: `${y[1]}岁以上` }[lang], done: true };
  const m = v.match(/^(\d+)\s*개월\s*이상$/);
  if (m) return { text: { en: `${m[1]} months+`, ja: `${m[1]}か月以上`, zh: `${m[1]}个月以上` }[lang], done: true };
  return { text: v, done: false };
}

const SEAT: Record<string, T> = {
  전석: { ko: "전석", en: "All seats", ja: "全席", zh: "全席" },
  스탠딩석: { ko: "스탠딩석", en: "Standing", ja: "スタンディング", zh: "站席" },
  지정석: { ko: "지정석", en: "Reserved", ja: "指定席", zh: "指定席" },
  사운드체크석: { ko: "사운드체크석", en: "Soundcheck", ja: "サウンドチェック席", zh: "彩排席" },
  플로어석: { ko: "플로어석", en: "Floor", ja: "フロア席", zh: "内场" },
  일반석: { ko: "일반석", en: "General", ja: "一般席", zh: "普通席" },
  자유석: { ko: "자유석", en: "Free seating", ja: "自由席", zh: "自由席" },
};
const WON: Record<Exclude<Lang, "ko">, (n: string) => string> = { en: (n) => `₩${n}`, ja: (n) => `${n}ウォン`, zh: (n) => `${n}韩元` };

/** "VIP석 143,000원, R석 132,000원" → "VIP ₩143,000, R ₩132,000"; "전석 198,000원" → "All seats ₩198,000"; "무료" → "Free" */
export function kopisPrice(s: string | undefined, lang: Lang): Translated | undefined {
  if (!s) return undefined;
  const v = s.trim().replace(/\s+/g, " ");
  if (lang === "ko") return { text: v, done: true };
  if (/^무료$/.test(v)) return { text: { en: "Free", ja: "無料", zh: "免费" }[lang], done: true };
  let done = true;
  const parts = v.split(/,\s*(?=[^\d])/).map((part) => {
    const m = part.trim().match(/^(.+?)\s*([\d,]+)\s*원$/);
    if (!m) {
      done = false;
      return part.trim();
    }
    const [, seat, price] = m;
    const key = seat.replace(/\s/g, "");
    const name = SEAT[key]?.[lang] ?? (/^[A-Za-z]+석$/.test(key) ? key.replace(/석$/, "") : undefined) ?? (/^(\d+)층석?$/.test(key) ? `${key.match(/^(\d+)/)![1]}F` : undefined);
    if (!name) done = false;
    return `${name ?? seat} ${WON[lang](price)}`;
  });
  return { text: parts.join(", "), done };
}

const BOOKING: Record<string, T> = {
  멜론티켓: { ko: "멜론티켓", en: "Melon Ticket", ja: "Melon Ticket", zh: "Melon Ticket" },
  NHN티켓링크: { ko: "NHN티켓링크", en: "Ticketlink", ja: "Ticketlink", zh: "Ticketlink" },
  티켓링크: { ko: "티켓링크", en: "Ticketlink", ja: "Ticketlink", zh: "Ticketlink" },
  네이버N예약: { ko: "네이버N예약", en: "Naver Reservation", ja: "NAVER予約", zh: "Naver预约" },
  놀유니버스: { ko: "놀유니버스", en: "NOL Universe", ja: "NOL Universe", zh: "NOL Universe" },
  인터파크: { ko: "인터파크", en: "Interpark", ja: "Interpark", zh: "Interpark" },
  인터파크티켓: { ko: "인터파크티켓", en: "Interpark Ticket", ja: "Interpark Ticket", zh: "Interpark Ticket" },
  예스24: { ko: "예스24", en: "YES24", ja: "YES24", zh: "YES24" },
  위메프: { ko: "위메프", en: "Wemakeprice", ja: "Wemakeprice", zh: "Wemakeprice" },
  티켓베이: { ko: "티켓베이", en: "Ticketbay", ja: "Ticketbay", zh: "Ticketbay" },
};
/** 예매처 이름. 사전에 없으면 원문 */
export function kopisBooking(name: string, lang: Lang): string {
  return BOOKING[name.replace(/\s/g, "")]?.[lang] ?? name;
}
