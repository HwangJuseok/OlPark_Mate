/**
 * 출처 표기를 응답 언어에 맞춘다 — MCP 응답의 출처 줄, 챗봇에 넘기는 출처, 화면 하단 '데이터 출처'가 모두 이것을 쓴다.
 *  - 머리말: ko "출처:", en "Source:", ja "出典:", zh "来源:"
 *  - 기관명: 아래 PROVIDER 사전(한 곳)
 *  - 데이터 이름: 번역 이름 뒤에 데이터셋 메타의 등록 제목(nameKo — 공공데이터포털·서울 열린데이터광장 제목 그대로, docs/dataset-titles.md)을 괄호로 — 출처표시를 위해 자르지 않는다.
 *    건수 같은 부가 정보(detail)는 괄호 밖에 붙인다. 한국어 출처 줄도 "등록 제목, 건수" 꼴이다.
 *    번역 이름은 데이터셋 메타(lib/data/registry.ts 의 nameEn·nameJa·nameZh). 없으면 한국어 이름만 쓴다.
 *  - 상태 [live]/[file]/[fixture] 는 그대로.
 */
import type { Lang } from "@/lib/tools/types";
import { DATASET_MAP } from "./registry";

export const PROVIDER: Record<string, Record<Exclude<Lang, "ko">, string>> = {
  "한국체육산업개발(주)": { en: "Korea Sports Promotion Co. (KSPO&CO)", ja: "韓国体育産業開発(KSPO&CO)", zh: "韩国体育产业开发(KSPO&CO)" },
  "한국문화정보원 외 10개 기관(한국체육산업개발 포함)": { en: "Korea Culture Information Service Agency and 10 other agencies (incl. KSPO&CO)", ja: "韓国文化情報院ほか10機関(韓国体育産業開発を含む)", zh: "韩国文化信息院等11个机构(含韩国体育产业开发)" },
  "(재)예술경영지원센터 공연예술통합전산망(KOPIS)": { en: "Korea Arts Management Service (KOPIS)", ja: "芸術経営支援センター(KOPIS)", zh: "艺术经营支援中心(KOPIS)" },
  "(재)예술경영지원센터": { en: "Korea Arts Management Service", ja: "芸術経営支援センター", zh: "艺术经营支援中心" },
  기상청: { en: "Korea Meteorological Administration", ja: "韓国気象庁", zh: "韩国气象厅" },
  서울특별시: { en: "Seoul Metropolitan Government", ja: "ソウル特別市", zh: "首尔特别市" },
  서울올림픽기념국민체육진흥공단: { en: "Korea Sports Promotion Foundation", ja: "国民体育振興公団", zh: "国民体育振兴公团" },
  "SK오픈API TMAP · 서울특별시": { en: "SK Open API TMAP · Seoul Metropolitan Government", ja: "SK Open API TMAP · ソウル特別市", zh: "SK Open API TMAP · 首尔特别市" },
  공공데이터포털: { en: "Public Data Portal", ja: "公共データポータル", zh: "公共数据门户" },
};
/** 레지스트리에 없는 출처의 번역 이름 */
const EXTRA: Record<string, Partial<Record<Exclude<Lang, "ko">, string>>> = {
  venueAccess: {
    en: "Station-to-venue walking routes (TMAP pedestrian) · Seoul subway elevator and wheelchair-lift locations",
    ja: "駅から会場までの徒歩経路(TMAP歩行者)・ソウル地下鉄エレベーター・車いすリフト位置",
    zh: "车站到场馆步行路线(TMAP步行)·首尔地铁电梯·轮椅升降机位置",
  },
};

export const SOURCE_PREFIX: Record<Lang, string> = { ko: "출처:", en: "Source:", ja: "出典:", zh: "来源:" };

export function providerLabel(provider: string, lang: Lang) {
  return lang === "ko" ? provider : (PROVIDER[provider]?.[lang] ?? provider);
}

export function datasetLabel(s: { key?: string; dataset: string }, lang: Lang) {
  const meta = s.key ? DATASET_MAP[s.key] : undefined;
  // 한국어: 등록 제목 그대로, 건수 같은 부가 정보는 다른 언어와 같이 이름 뒤에 붙인다(F-13)
  if (lang === "ko") return meta?.detail?.ko && s.dataset === meta.nameKo ? `${s.dataset}, ${meta.detail.ko}` : s.dataset;
  const field = lang === "en" ? "nameEn" : lang === "ja" ? "nameJa" : "nameZh";
  const tr = meta?.[field] ?? (s.key ? EXTRA[s.key]?.[lang] : undefined);
  // 원래 이름 = 데이터셋 메타의 공식 제목(없으면 메타의 한국어 이름, 메타가 없으면 출처에 적힌 이름). 자르지 않는다
  const original = meta?.officialKo ?? meta?.nameKo ?? s.dataset;
  if (!tr) return original; // 번역 이름이 없으면 한국어 이름만
  const detail = meta?.detail?.[lang];
  return `${tr} (${original})${detail ? `, ${detail}` : ""}`;
}

export function sourceLabel(s: { key?: string; provider: string; dataset: string }, lang: Lang) {
  return { provider: providerLabel(s.provider, lang), dataset: datasetLabel(s, lang) };
}

/** 응답 맨 아래 출처 줄 한 줄 */
export function sourceLine(sources: { key?: string; provider: string; dataset: string; mode: string }[], lang: Lang) {
  return `${SOURCE_PREFIX[lang]} ${sources.map((s) => `${providerLabel(s.provider, lang)}, ${datasetLabel(s, lang)} [${s.mode}]`).join("; ")}`;
}
