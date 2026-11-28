/**
 * 출처 표기를 응답 언어에 맞춘다 — MCP 응답의 출처 줄, 챗봇에 넘기는 출처, 화면 하단 '데이터 출처'가 모두 이것을 쓴다.
 *  - 머리말: ko "출처:", en "Source:", ja "出典:", zh "来源:"
 *  - 기관명: 아래 PROVIDER 사전(한 곳)
 *  - 데이터 이름: 번역 이름 뒤에 원래 한국어 이름을 괄호로(공공누리 출처표시를 위해 원문은 지우지 않는다).
 *    번역 이름은 데이터셋 메타(lib/data/registry.ts 의 nameEn·nameJa·nameZh). 없으면 한국어 이름만 쓴다.
 *  - 상태 [live]/[file]/[fixture] 는 그대로.
 */
import type { Lang } from "@/lib/tools/types";
import { DATASET_MAP } from "./registry";

export const PROVIDER: Record<string, Record<Exclude<Lang, "ko">, string>> = {
  "한국체육산업개발(주)": { en: "Korea Sports Promotion Co. (KSPO&CO)", ja: "韓国体育産業開発(KSPO&CO)", zh: "韩国体育产业开发(KSPO&CO)" },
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

/** 끝의 "(…숫자…)" 같은 부가 설명(연도·건수)을 이름 본체와 나눈다 */
const split = (name: string) => {
  const m = name.match(/^(.*?)\s*\(([^()]*\d[^()]*)\)\s*$/);
  return m ? { base: m[1], detail: m[2] } : { base: name, detail: "" };
};

export function providerLabel(provider: string, lang: Lang) {
  return lang === "ko" ? provider : (PROVIDER[provider]?.[lang] ?? provider);
}

export function datasetLabel(s: { key?: string; dataset: string }, lang: Lang) {
  if (lang === "ko") return s.dataset;
  const field = lang === "en" ? "nameEn" : lang === "ja" ? "nameJa" : "nameZh";
  const tr = (s.key && (DATASET_MAP[s.key]?.[field] ?? EXTRA[s.key]?.[lang])) || null;
  if (!tr) return s.dataset; // 번역 이름이 없으면 한국어 이름만
  const t = split(tr);
  const k = split(s.dataset);
  return `${t.base} (${k.base})${t.detail ? `, ${t.detail}` : ""}`;
}

export function sourceLabel(s: { key?: string; provider: string; dataset: string }, lang: Lang) {
  return { provider: providerLabel(s.provider, lang), dataset: datasetLabel(s, lang) };
}

/** 응답 맨 아래 출처 줄 한 줄 */
export function sourceLine(sources: { key?: string; provider: string; dataset: string; mode: string }[], lang: Lang) {
  return `${SOURCE_PREFIX[lang]} ${sources.map((s) => `${providerLabel(s.provider, lang)}, ${datasetLabel(s, lang)} [${s.mode}]`).join("; ")}`;
}
