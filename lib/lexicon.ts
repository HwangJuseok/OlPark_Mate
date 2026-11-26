/**
 * 다국어(en/ja/zh) 질의 → 한국어 키워드 사전.
 * 유실물 검색(search_lost_items)과 FAQ 검색, 규칙 기반 의도 분류에서 공용으로 사용.
 * LLM 키가 없어도 외국인 질의를 한국어 데이터에 매칭하기 위한 장치.
 */
export const LEXICON: Record<string, string[]> = {
  // 유실물 품목
  지갑: ["wallet", "purse", "財布", "さいふ", "钱包", "皮夹"],
  카드지갑: ["card holder", "card wallet", "カードケース", "卡包"],
  휴대폰: ["phone", "cellphone", "mobile", "smartphone", "iphone", "galaxy", "携帯", "スマホ", "スマートフォン", "手机"],
  우산: ["umbrella", "傘", "かさ", "雨伞", "伞"],
  무선이어폰: ["earphone", "earbuds", "airpods", "headphone", "イヤホン", "耳机"],
  모자: ["hat", "cap", "帽子"],
  안경: ["glasses", "spectacles", "sunglasses", "眼鏡", "メガネ", "眼镜"],
  가방: ["bag", "backpack", "handbag", "かばん", "バッグ", "包包", "背包", "手提包"],
  목도리: ["scarf", "muffler", "マフラー", "围巾"],
  장갑: ["glove", "gloves", "手袋", "手套"],
  텀블러: ["tumbler", "bottle", "water bottle", "水筒", "タンブラー", "保温杯", "水杯"],
  보조배터리: ["power bank", "battery", "charger", "モバイルバッテリー", "充电宝"],
  신분증: ["id card", "passport", "license", "身分証", "パスポート", "身份证", "护照"],
  열쇠: ["key", "keys", "鍵", "カギ", "钥匙"],
  카메라: ["camera", "カメラ", "相机"],
  응원봉: ["lightstick", "light stick", "ペンライト", "応援棒", "应援棒", "荧光棒"],
  // 시설·주제
  주차: ["parking", "park my car", "car park", "駐車", "パーキング", "停车"],
  화장실: ["toilet", "restroom", "bathroom", "washroom", "トイレ", "お手洗い", "厕所", "洗手间", "卫生间"],
  이용시간: ["hours", "opening", "open", "close", "時間", "営業", "开放时间", "几点"],
  자전거: ["bicycle", "bike", "cycling", "自転車", "自行车"],
  반려견: ["dog", "pet", "puppy", "犬", "ペット", "狗", "宠物"],
  드론: ["drone", "ドローン", "无人机"],
  대중교통: ["subway", "metro", "bus", "public transport", "station", "地下鉄", "バス", "電車", "地铁", "公交"],
  금연: ["smoke", "smoking", "cigarette", "喫煙", "タバコ", "吸烟", "抽烟"],
  장미: ["rose", "roses", "バラ", "薔薇", "玫瑰", "蔷薇"],
  분수: ["fountain", "噴水", "喷泉"],
  휠체어: ["wheelchair", "accessible", "disabled", "車椅子", "轮椅", "无障碍"],
  요금: ["fee", "price", "cost", "charge", "ticket", "料金", "値段", "费用", "价格", "收费"],
  분실: ["lost", "lose", "missing", "forgot", "なくした", "忘れ物", "落とし物", "丢", "遗失", "失物"],
  공연: ["concert", "show", "performance", "event", "festival", "公演", "コンサート", "ライブ", "イベント", "演出", "演唱会", "活动"],
  날씨: ["weather", "rain", "temperature", "forecast", "天気", "雨", "気温", "天气", "下雨", "气温"],
  산책: ["walk", "stroll", "course", "route", "散歩", "散策", "コース", "散步", "路线"],
  매점: ["store", "shop", "snack", "food", "売店", "コンビニ", "小卖部", "商店"],
  음수대: ["drinking water", "water fountain", "給水", "饮水"],
  잔디: ["lawn", "grass", "picnic", "芝生", "ピクニック", "草坪", "野餐"],
  스케이트: ["skate", "skating", "ice rink", "スケート", "滑冰"],
  테니스: ["tennis", "テニス", "网球"],
  수영: ["swim", "swimming", "pool", "プール", "水泳", "游泳"],
  축구: ["soccer", "football", "futsal", "サッカー", "足球"],
  도서관: ["library", "book", "図書館", "本", "图书馆", "书"],
};

/** 질의 문자열에서 한국어 키워드 목록 추출 (원문에 이미 한국어가 있으면 그대로 포함) */
export function toKoreanKeywords(q: string): string[] {
  const lower = q.toLowerCase();
  const out = new Set<string>();
  for (const [ko, alts] of Object.entries(LEXICON)) {
    if (lower.includes(ko) || alts.some((a) => lower.includes(a.toLowerCase()))) out.add(ko);
  }
  for (const tok of q.match(/[가-힣]{2,}/g) ?? []) out.add(tok);
  return [...out];
}

export function detectLang(q: string, fallback: "ko" | "en" | "ja" | "zh" = "ko"): "ko" | "en" | "ja" | "zh" {
  if (/[가-힣]/.test(q)) return "ko";
  if (/[぀-ヿ]/.test(q)) return "ja";
  if (/[一-鿿]/.test(q)) return "zh";
  if (/[a-z]/i.test(q)) return "en";
  return fallback;
}
