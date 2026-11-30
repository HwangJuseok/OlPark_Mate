/**
 * '내 공연' — 공연 상세에서 관람일을 골라 저장하면 홈 맨 위에 그 공연 기준 카드(시작·종료, 출차 예보, 좌석 시야, 길찾기, 캘린더)가 뜬다.
 * 서버에 아무것도 저장하지 않는다(이 브라우저의 localStorage 만). 브라우저에서도 쓰므로 서버 전용 모듈을 가져오지 않는다.
 */
import { performsOn, startTimesOn } from "@/lib/model/kopisSchedule";

export const MY_SHOW_KEY = "olpark_myshow";
/** 출차 모델과 같은 가정: KOPIS 러닝타임이 없으면 2시간 30분 */
export const ASSUMED_RUNTIME = 150;
/** 공연장 → 좌석 시야 공연장(lib/seatview EVENT_VENUE_TO_SEATVIEW 와 같음 — 좌석 데이터를 홈 번들에 넣지 않으려고 따로 둔다) */
export const SEATVIEW_OF: Record<string, string> = {
  kspodome: "kspodome",
  arena: "handball",
  woori: "woori",
};

export interface MyShow {
  id: string;
  title: string;
  venue?: string;
  venueName?: string;
  startDate: string;
  endDate?: string;
  schedule?: string;
  runtimeMin?: number;
  /** 내가 보러 가는 날(YYYY-MM-DD) */
  date: string;
}

const addDays = (d: string, n: number) => {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};

/** from 이후 공연이 있는 날(최대 n일). KOPIS 일정이 있으면 휴연일은 뺀다 */
export function showDates(
  s: Pick<MyShow, "startDate" | "endDate" | "schedule">,
  from: string,
  n = 30,
): string[] {
  const out: string[] = [];
  let d = s.startDate > from ? s.startDate : from;
  const end = s.endDate ?? s.startDate;
  for (let i = 0; i < 400 && d <= end && out.length < n; i++, d = addDays(d, 1))
    if (!s.schedule || performsOn(s.schedule, d)) out.push(d);
  return out;
}

const toClock = (min: number) =>
  `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** 그날 마지막 회차 시작 시각 + 러닝타임 → 종료 예상(출차 예보 화면과 같은 계산) */
export function showTimes(
  s: Pick<MyShow, "schedule" | "runtimeMin">,
  date: string,
) {
  const starts = s.schedule ? startTimesOn(s.schedule, date) : [];
  if (!starts.length) return undefined;
  const start = starts[starts.length - 1];
  const runtime = s.runtimeMin ?? ASSUMED_RUNTIME;
  const endMin = +start.slice(0, 2) * 60 + +start.slice(3, 5) + runtime;
  return {
    start,
    end: toClock(endMin),
    runtime,
    assumed: !s.runtimeMin,
    endMin,
  };
}

const esc = (v: string) =>
  v.replace(/[\\;,]/g, (m) => `\\${m}`).replace(/\n/g, "\\n");
const stamp = (d: string, hhmm: string) =>
  `${d.replaceAll("-", "")}T${hhmm.replace(":", "")}00`;

/** 휴대폰 캘린더용 .ics(한국 시간). 시작 시각을 모르면 하루 종일 일정. 2시간 전 알림 */
export function icsFor(
  s: MyShow,
  opts: { url: string; alarm: string; note: string },
): string {
  const t = showTimes(s, s.date);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//OlPark Mate//KO",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${s.id.replace(/[^\w-]/g, "")}-${s.date}@opmate.vercel.app`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
  ];
  if (t) {
    const endDate = t.endMin >= 24 * 60 ? addDays(s.date, 1) : s.date;
    lines.push(
      `DTSTART;TZID=Asia/Seoul:${stamp(s.date, t.start)}`,
      `DTEND;TZID=Asia/Seoul:${stamp(endDate, t.end)}`,
    );
  } else {
    lines.push(
      `DTSTART;VALUE=DATE:${s.date.replaceAll("-", "")}`,
      `DTEND;VALUE=DATE:${addDays(s.date, 1).replaceAll("-", "")}`,
    );
  }
  lines.push(
    `SUMMARY:${esc(s.title)}`,
    `LOCATION:${esc(`올림픽공원 ${s.venueName ?? ""}`.trim())}`,
    `DESCRIPTION:${esc(opts.note)}`,
    `URL:${opts.url}`,
  );
  if (t)
    lines.push(
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${esc(opts.alarm)}`,
      "TRIGGER:-PT2H",
      "END:VALARM",
    );
  lines.push("END:VEVENT", "END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}

/**
 * 저장된 값(문자열) → 내 공연. 깨졌거나 필드가 빠진 값(날짜 없음 등)은 저장된 공연이 없는 것으로 본다 —
 * 그대로 쓰면 날짜 계산에서 오류가 나 홈 화면 전체가 오류 화면이 된다. 화면 세 곳(홈 행동 문구·여정 카드·공연 상세)이 같이 쓴다.
 */
export function parseMyShow(raw: string | null | undefined): MyShow | null {
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as Partial<MyShow> | null;
    const day = /^\d{4}-\d{2}-\d{2}$/;
    if (!s || typeof s !== "object") return null;
    if (typeof s.id !== "string" || typeof s.title !== "string") return null;
    if (typeof s.date !== "string" || !day.test(s.date)) return null;
    if (typeof s.startDate !== "string" || !day.test(s.startDate)) return null;
    if (Number.isNaN(Date.parse(`${s.date}T00:00:00Z`)) || Number.isNaN(Date.parse(`${s.startDate}T00:00:00Z`))) return null;
    return s as MyShow;
  } catch {
    return null;
  }
}

export function readMyShow(): MyShow | null {
  try {
    return parseMyShow(localStorage.getItem(MY_SHOW_KEY));
  } catch {
    return null;
  }
}

export function writeMyShow(s: MyShow | null) {
  try {
    if (s) localStorage.setItem(MY_SHOW_KEY, JSON.stringify(s));
    else localStorage.removeItem(MY_SHOW_KEY);
    window.dispatchEvent(new Event("olpark-myshow"));
  } catch {
    /* 저장 불가(사생활 보호 모드 등) — 조용히 무시 */
  }
}

export function downloadIcs(
  s: MyShow,
  opts: { url: string; alarm: string; note: string },
) {
  const blob = new Blob([icsFor(s, opts)], {
    type: "text/calendar;charset=utf-8",
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `olpark-${s.date}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** 내 주차 위치(D-4) — 주차 구역·메모를 이 브라우저에만 저장한다. 서버로 보내지 않는다 */
export const PARKING_KEY = "olpark_parking";
export const PARKING_ZONES = ["east2", "south2", "north2", "other"] as const;
export interface ParkingSpot {
  zone: (typeof PARKING_ZONES)[number] | string;
  memo: string;
  savedAt: string;
}
export function readParking(): ParkingSpot | null {
  try {
    const v = localStorage.getItem(PARKING_KEY);
    return v ? (JSON.parse(v) as ParkingSpot) : null;
  } catch {
    return null;
  }
}
export function writeParking(p: ParkingSpot | null) {
  try {
    if (p) localStorage.setItem(PARKING_KEY, JSON.stringify(p));
    else localStorage.removeItem(PARKING_KEY);
    window.dispatchEvent(new Event("olpark-parking"));
  } catch {
    /* 저장 불가 — 조용히 무시 */
  }
}
