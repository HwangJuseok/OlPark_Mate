import type { WeatherData } from "@/lib/data/weather";
import type { CrowdDay } from "@/lib/tools/crowd";
import type { EventsData } from "@/lib/tools/events";
import type { ParkingData } from "@/lib/tools/parking";
import type { Lang } from "@/lib/tools/types";

export type BriefingIcon =
  "parking" | "train" | "rain" | "cloud" | "sun" | "info";

/** 첫 줄(head)은 크게, 나머지(lines)는 아이콘과 함께 한 줄씩 — 한 문장에 몰아 쓰면 홈 화면에서 읽기 어려웠다 */
export interface Briefing {
  head: string;
  lines: { icon: BriefingIcon; text: string }[];
}

/** "오늘의 한 줄 브리핑" — 날씨·공연·붐빔·주차를 조합한 규칙 기반 문장 (LLM 불필요) */
export function composeBriefing(
  lang: Lang,
  p: {
    weather?: WeatherData | null;
    today: string;
    events: EventsData;
    crowd?: CrowdDay;
    parking?: ParkingData;
  },
): Briefing {
  const day = p.weather?.days.find((d) => d.date === p.today);
  const lines: Briefing["lines"] = [];
  const n = p.events.events.length;
  const big = p.events.events.some(
    (e) => e.venue === "kspodome" || e.venue === "lawn88",
  );
  const tx = (m: Record<Lang, string>) => m[lang];
  // 근처 공영주차장(서울시) 중 먼저 권할 곳: 실시간 빈자리가 0인 곳은 빼고 첫 번째. 이름의 (구)·(시) 표시는 뗀다
  const lot = p.parking?.publicLots
    ?.find((l) => l.free === undefined || l.free > 0)
    ?.name.replace(/\s*\((구|시)\)$/, "");
  const lotText = lot
    ? tx({
        ko: ` · 근처 공영주차장: ${lot} 등`,
        en: ` · nearby public lot: ${lot}`,
        ja: ` · 近くの公営駐車場: ${lot}など`,
        zh: ` · 附近公营停车场: ${lot}等`,
      })
    : "";
  const transit = tx({
    ko: "대중교통 추천: 5·9호선 올림픽공원역, 8호선 몽촌토성역",
    en: "Take the subway: Olympic Park Stn (Lines 5·9), Mongchontoseong Stn (Line 8)",
    ja: "地下鉄がおすすめ: オリンピック公園駅(5·9号線)、夢村土城駅(8号線)",
    zh: "建议乘地铁: 奥林匹克公园站(5·9号线)、梦村土城站(8号线)",
  });

  let head: string;
  if (n > 0) {
    head = tx({
      ko: `오늘 공연 ${n}건${big ? " (대규모 포함)" : ""}`,
      en: `${n} show${n > 1 ? "s" : ""} today${big ? " (incl. a large one)" : ""}`,
      ja: `本日の公演 ${n}件${big ? "(大規模含む)" : ""}`,
      zh: `今天有${n}场演出${big ? "(含大型)" : ""}`,
    });
    lines.push({
      icon: "parking",
      text:
        tx({
          ko: "공연 전후로 주차장이 붐빌 수 있어요",
          en: "Parking gets busy before and after shows",
          ja: "公演の前後は駐車場が混み合います",
          zh: "演出前后停车场可能拥挤",
        }) + lotText,
    });
    lines.push({ icon: "train", text: transit });
  } else if (p.crowd?.level === "high") {
    head = tx({
      ko: "오늘은 붐빌 것으로 예상돼요",
      en: "Busy day expected",
      ja: "本日は混雑が予想されます",
      zh: "预计今天较拥挤",
    });
    lines.push({ icon: "train", text: transit });
  } else {
    head = tx({
      ko: "오늘은 공연이 없어 공원은 한산할 것 같아요",
      en: "No shows today — the park should be quiet",
      ja: "本日は公演がなく、公園は空いていそうです",
      zh: "今天没有演出，公园预计较为宽松",
    });
  }
  // 공연이 없어도 지금 공원 주차장이 붐비면 알려 준다
  if (n === 0 && p.parking?.parkBusy)
    lines.unshift({
      icon: "parking",
      text:
        tx({
          ko: "주차장은 지금 붐벼요(실시간 주차 대수 기준)",
          en: "Parking lots are busy right now (live count)",
          ja: "駐車場は今混んでいます(リアルタイムの台数基準)",
          zh: "停车场目前拥挤(实时车辆数)",
        }) + lotText,
    });
  if (day) {
    if ((day.rainProb ?? 0) >= 60 || day.sky === "rain")
      lines.push({
        icon: "rain",
        text: tx({
          ko: "비 소식이 있으니 우산을 챙겨요",
          en: "Rain is likely — bring an umbrella",
          ja: "雨の予報なので傘をお持ちください",
          zh: "可能下雨，请带伞",
        }),
      });
    if (day.sky === "snow")
      lines.push({
        icon: "cloud",
        text: tx({
          ko: "눈 예보가 있어 길이 미끄러울 수 있어요",
          en: "Snow is forecast — watch your step",
          ja: "雪の予報です、足元にご注意を",
          zh: "预报有雪，注意防滑",
        }),
      });
    if ((day.tMin ?? 99) <= 5)
      lines.push({
        icon: "info",
        text: tx({
          ko: `최저 ${Math.round(day.tMin!)}°C라 겉옷을 챙겨요`,
          en: `Low of ${Math.round(day.tMin!)}°C — bring a jacket`,
          ja: `最低${Math.round(day.tMin!)}°C、上着をお忘れなく`,
          zh: `最低${Math.round(day.tMin!)}°C，请带外套`,
        }),
      });
    else if ((day.tMax ?? 0) >= 30)
      lines.push({
        icon: "sun",
        text: tx({
          ko: "한낮에 더우니 물을 챙겨요",
          en: "It will be hot — stay hydrated",
          ja: "日中は暑いので水分補給を",
          zh: "白天炎热，注意补水",
        }),
      });
  }
  return { head, lines };
}
