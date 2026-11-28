/**
 * 올림픽공원 공연장·시설·출입문 이름 사전(한 곳) — 4개 언어 표기와 흔한 약칭.
 * 챗봇 주제 판정(lib/chat/guard.ts)이 이 사전으로 '공원 관련 질문'을 알아본다.
 */
export const PLACE_NAMES: Record<string, string[]> = {
  kspodome: ["KSPO DOME", "KSPO돔", "케이스포돔", "체조경기장", "올림픽체조경기장", "Gymnastics Arena", "KSPOドーム", "体操競技場", "KSPO巨蛋", "体操竞技场", "體操競技場"],
  arena: ["티켓링크 라이브 아레나", "티켓링크", "핸드볼경기장", "Ticketlink Live Arena", "Ticketlink", "Handball Arena", "Handball Stadium", "チケットリンク", "ライブアリーナ", "ハンドボール競技場", "手球竞技场", "手球競技場", "Ticketlink现场竞技场"],
  olympichall: ["올림픽홀", "Olympic Hall", "オリンピックホール", "奥林匹克大厅", "奥林匹克厅", "奧林匹克廳", "奥林匹克礼堂"],
  muselive: ["뮤즈라이브", "Muse Live", "ミューズライブ", "缪斯现场", "MUSE LIVE"],
  woori: ["우리금융아트홀", "우리아트홀", "역도경기장", "Woori Financial Art Hall", "Woori Art Hall", "ウリ金融アートホール", "ウリアートホール", "友利金融艺术厅", "友利艺术厅", "举重竞技场"],
  handball: ["핸드볼경기장", "Handball", "ハンドボール", "手球"],
  lawn88: ["88잔디마당", "88마당", "88 Lawn", "88 Grass Field", "88芝生広場", "88草坪", "88草地"],
  waterstage: ["수변무대", "88호수수변무대", "Waterside Stage", "Lakeside Stage", "水辺ステージ", "水边舞台", "湖畔舞台"],
  pool: ["올림픽수영장", "수영장", "Olympic Pool", "Olympic Swimming Pool", "オリンピックプール", "プール", "奥林匹克游泳馆", "游泳馆", "游泳池"],
  sportscenter: ["스포츠센터", "올림픽스포츠센터", "Sports Center", "Sports Centre", "スポーツセンター", "体育中心", "运动中心"],
  gates: ["평화의문", "평화의 문", "세계평화의문", "World Peace Gate", "Peace Gate", "平和の門", "世界平和の門", "和平之门", "世界和平之门", "동2문", "남2문", "북2문", "동1문", "남1문", "남3문", "서2문", "East Gate", "South Gate", "North Gate", "東2門", "南2門", "北2門", "东2门", "南2门", "北2门"],
  landmarks: ["평화의광장", "평화의 광장", "Peace Plaza", "平和の広場", "和平广场", "만남의광장", "만남의 광장", "몽촌토성", "Mongchon", "モンチョントソン", "梦村土城", "벨로드롬", "Velodrome", "ベロドローム", "自行车馆", "나홀로나무", "Lone Tree", "소마미술관", "SOMA", "장미광장", "Rose Square", "88호수", "몽촌해자"],
};

const norm = (s: string) => s.replace(/\s/g, "").toLowerCase();
const ALL = [...new Set(Object.values(PLACE_NAMES).flat().map(norm))];

/** 질문에 공원 공연장·시설·출입문 이름이 들어 있나 */
export function mentionsPlace(q: string) {
  const s = norm(q);
  return ALL.some((w) => s.includes(w));
}
