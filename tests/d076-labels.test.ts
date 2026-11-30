import { describe, expect, it } from "vitest";
import { kopisAge, kopisBooking, kopisPrice, kopisSchedule } from "@/lib/i18n/kopisText";
import { cityLevelLabel, lostItemLabel } from "@/lib/i18n/labels";

/** D-076 Ev3·H8·L5 — 영어(ja·zh 포함) 화면에서 한국어 고정 패턴 값을 규칙으로 바꾸고, 자유 텍스트는 지어내지 않는다 */
describe("KOPIS 고정 패턴 값 번역(화면 전용)", () => {
  it("요일: 한국어는 그대로, 영어·일본어·중국어는 요일만 바꾸고 시각은 유지", () => {
    const s = "목요일(19:30), 금요일(18:00), 토요일(17:00), 일요일(16:00)";
    expect(kopisSchedule(s, "ko")).toEqual({ text: s, done: true });
    expect(kopisSchedule(s, "en")).toEqual({ text: "Thu (19:30), Fri (18:00), Sat (17:00), Sun (16:00)", done: true });
    expect(kopisSchedule(s, "ja")?.text).toBe("木曜日 (19:30), 金曜日 (18:00), 土曜日 (17:00), 日曜日 (16:00)");
    expect(kopisSchedule(s, "zh")?.text).toBe("周四 (19:30), 周五 (18:00), 周六 (17:00), 周日 (16:00)");
    expect(kopisSchedule("월요일 ~ 금요일(19:30), HOL(15:00)", "en")?.text).toBe("Mon – Fri (19:30), Holidays (15:00)");
    expect(kopisSchedule(undefined, "en")).toBeUndefined();
  });
  it("관람 연령: 만 N세 이상 / N세 이상 / 전체 관람가 / N개월 이상, 그 밖은 원문 + done:false", () => {
    expect(kopisAge("만 7세 이상", "en")).toEqual({ text: "Ages 7+", done: true });
    expect(kopisAge("8세 이상", "ja")).toEqual({ text: "8歳以上", done: true });
    expect(kopisAge("전체 관람가", "zh")).toEqual({ text: "全年龄", done: true });
    expect(kopisAge("36개월 이상", "en")).toEqual({ text: "36 months+", done: true });
    expect(kopisAge("고등학생 이상 관람가", "en")).toEqual({ text: "고등학생 이상 관람가", done: false });
  });
  it("가격: 좌석 등급 사전 + 원 → 통화 표기, 모르는 좌석 이름은 원문 + done:false", () => {
    expect(kopisPrice("전석 198,000원", "en")).toEqual({ text: "All seats ₩198,000", done: true });
    expect(kopisPrice("VIP석 143,000원, R석 132,000원, S석 110,000원, A석 99,000원", "en")?.text).toBe("VIP ₩143,000, R ₩132,000, S ₩110,000, A ₩99,000");
    expect(kopisPrice("사운드체크석  198,000원, 스탠딩석 176,000원, 지정석 176,000원", "ja")).toEqual({ text: "サウンドチェック席 198,000ウォン, スタンディング 176,000ウォン, 指定席 176,000ウォン", done: true });
    expect(kopisPrice("무료", "zh")).toEqual({ text: "免费", done: true });
    const odd = kopisPrice("프리미엄패키지 250,000원", "en");
    expect(odd?.done).toBe(false);
    expect(odd?.text).toContain("프리미엄패키지");
    expect(kopisPrice("전석 198,000원", "ko")).toEqual({ text: "전석 198,000원", done: true });
  });
  it("예매처 이름: 사전에 있으면 바꾸고 없으면 원문", () => {
    expect(kopisBooking("멜론티켓", "en")).toBe("Melon Ticket");
    expect(kopisBooking("NHN티켓링크", "zh")).toBe("Ticketlink");
    expect(kopisBooking("멜론티켓", "ko")).toBe("멜론티켓");
    expect(kopisBooking("알수없는예매처", "en")).toBe("알수없는예매처");
  });
});

describe("범주가 정해진 데이터 값의 표기", () => {
  it("서울시 혼잡 단계 4종을 번역하고 모르는 값은 원문", () => {
    expect(cityLevelLabel("여유", "en")).toBe("Quiet");
    expect(cityLevelLabel("약간 붐빔", "ja")).toBe("やや混雑");
    expect(cityLevelLabel("붐빔", "zh")).toBe("拥挤");
    expect(cityLevelLabel("여유", "ko")).toBe("여유");
    expect(cityLevelLabel("기타", "en")).toBe("기타");
  });
  it("유실물 품명: 범주가 잡히면 '범주 (원문)', 아니면 원문 그대로(지어내지 않음)", () => {
    expect(lostItemLabel("카드지갑", "en")).toEqual({ text: "Card wallet (카드지갑)", categorized: true });
    expect(lostItemLabel("검정 지갑", "ja")).toEqual({ text: "財布 (검정 지갑)", categorized: true });
    expect(lostItemLabel("머니클립", "zh")).toEqual({ text: "钱夹 (머니클립)", categorized: true });
    expect(lostItemLabel("정체불명 물건", "en")).toEqual({ text: "정체불명 물건", categorized: false });
    expect(lostItemLabel("카드지갑", "ko")).toEqual({ text: "카드지갑", categorized: true });
  });
});
