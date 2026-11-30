/**
 * 데이터 값 가운데 범주가 정해진 것의 표기(D-076 H8·L5). 화면과, 2026-12-01 부터는 도구 요약문(유실물 품명 범주·안내센터 이름, F-12)도 같이 쓴다.
 */
import type { Lang } from "@/lib/tools/types";

type T = Record<Lang, string>;

/** 서울시 실시간 도시데이터 AREA_CONGEST_LVL(여유·보통·약간 붐빔·붐빔) */
const CITY_LEVEL: Record<string, T> = {
  여유: { ko: "여유", en: "Quiet", ja: "空いている", zh: "宽松" },
  보통: { ko: "보통", en: "Moderate", ja: "普通", zh: "一般" },
  "약간 붐빔": { ko: "약간 붐빔", en: "Somewhat busy", ja: "やや混雑", zh: "较拥挤" },
  붐빔: { ko: "붐빔", en: "Busy", ja: "混雑", zh: "拥挤" },
};
export function cityLevelLabel(level: string, lang: Lang): string {
  return CITY_LEVEL[level.trim()]?.[lang] ?? level;
}

/**
 * 유실물 품명의 범주 — 검색에 쓰는 사전(lib/lexicon.ts)과 같은 품목 목록을 표시용으로 정리한 것.
 * 품명 자체는 자유 텍스트라 번역하지 않고, 범주가 잡히면 "Wallet (카드지갑)"처럼 범주 + 원문, 못 잡으면 원문 그대로다.
 */
const LOST_CATEGORY: [string, T][] = [
  ["카드지갑", { ko: "카드지갑", en: "Card wallet", ja: "カードケース", zh: "卡包" }],
  ["지갑", { ko: "지갑", en: "Wallet", ja: "財布", zh: "钱包" }],
  ["휴대폰", { ko: "휴대폰", en: "Phone", ja: "携帯電話", zh: "手机" }],
  ["핸드폰", { ko: "휴대폰", en: "Phone", ja: "携帯電話", zh: "手机" }],
  ["우산", { ko: "우산", en: "Umbrella", ja: "傘", zh: "雨伞" }],
  ["이어폰", { ko: "이어폰", en: "Earphones", ja: "イヤホン", zh: "耳机" }],
  ["에어팟", { ko: "에어팟", en: "AirPods", ja: "AirPods", zh: "AirPods" }],
  ["모자", { ko: "모자", en: "Hat", ja: "帽子", zh: "帽子" }],
  ["안경", { ko: "안경", en: "Glasses", ja: "眼鏡", zh: "眼镜" }],
  ["선글라스", { ko: "선글라스", en: "Sunglasses", ja: "サングラス", zh: "太阳镜" }],
  ["가방", { ko: "가방", en: "Bag", ja: "かばん", zh: "包" }],
  ["백팩", { ko: "백팩", en: "Backpack", ja: "リュック", zh: "背包" }],
  ["목도리", { ko: "목도리", en: "Scarf", ja: "マフラー", zh: "围巾" }],
  ["장갑", { ko: "장갑", en: "Gloves", ja: "手袋", zh: "手套" }],
  ["텀블러", { ko: "텀블러", en: "Tumbler", ja: "タンブラー", zh: "保温杯" }],
  ["물병", { ko: "물병", en: "Water bottle", ja: "水筒", zh: "水瓶" }],
  ["보조배터리", { ko: "보조배터리", en: "Power bank", ja: "モバイルバッテリー", zh: "充电宝" }],
  ["충전기", { ko: "충전기", en: "Charger", ja: "充電器", zh: "充电器" }],
  ["신분증", { ko: "신분증", en: "ID card", ja: "身分証", zh: "身份证" }],
  ["여권", { ko: "여권", en: "Passport", ja: "パスポート", zh: "护照" }],
  ["열쇠", { ko: "열쇠", en: "Keys", ja: "鍵", zh: "钥匙" }],
  ["카메라", { ko: "카메라", en: "Camera", ja: "カメラ", zh: "相机" }],
  ["응원봉", { ko: "응원봉", en: "Light stick", ja: "ペンライト", zh: "应援棒" }],
  ["머니클립", { ko: "머니클립", en: "Money clip", ja: "マネークリップ", zh: "钱夹" }],
  ["시계", { ko: "시계", en: "Watch", ja: "時計", zh: "手表" }],
  ["반지", { ko: "반지", en: "Ring", ja: "指輪", zh: "戒指" }],
  ["목걸이", { ko: "목걸이", en: "Necklace", ja: "ネックレス", zh: "项链" }],
  ["귀걸이", { ko: "귀걸이", en: "Earrings", ja: "イヤリング", zh: "耳环" }],
  ["카드", { ko: "카드", en: "Card", ja: "カード", zh: "卡" }],
  ["현금", { ko: "현금", en: "Cash", ja: "現金", zh: "现金" }],
  ["의류", { ko: "의류", en: "Clothing", ja: "衣類", zh: "衣物" }],
  ["옷", { ko: "옷", en: "Clothing", ja: "衣類", zh: "衣物" }],
  ["책", { ko: "책", en: "Book", ja: "本", zh: "书" }],
  ["장난감", { ko: "장난감", en: "Toy", ja: "おもちゃ", zh: "玩具" }],
  ["인형", { ko: "인형", en: "Plush toy", ja: "ぬいぐるみ", zh: "玩偶" }],
];
/** 유실물을 접수하는 공원 안내센터 이름(공고에 나오는 두 곳) — 4개 언어 고정 표(F-12). 모르는 이름은 원문 그대로 */
const LOST_CENTER: Record<string, T> = {
  "평화의 광장 안내센터": { ko: "평화의 광장 안내센터", en: "Peace Plaza info center", ja: "平和の広場 案内センター", zh: "和平广场服务中心" },
  "만남의 광장 안내센터": { ko: "만남의 광장 안내센터", en: "Mannam Plaza info center", ja: "出会いの広場 案内センター", zh: "相逢广场服务中心" },
};
export function lostCenterLabel(center: string | undefined, lang: Lang): string | undefined {
  if (!center) return undefined;
  return LOST_CENTER[center.replace(/s+/g, " ").trim()]?.[lang] ?? center;
}

export function lostItemLabel(item: string, lang: Lang): { text: string; categorized: boolean } {
  if (lang === "ko") return { text: item, categorized: true };
  const hit = LOST_CATEGORY.find(([k]) => item.includes(k));
  if (!hit) return { text: item, categorized: false };
  return { text: `${hit[1][lang]} (${item})`, categorized: true };
}
