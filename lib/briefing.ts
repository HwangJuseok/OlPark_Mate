import type { WeatherData } from "@/lib/data/weather";
import type { CrowdDay } from "@/lib/tools/crowd";
import type { EventsData } from "@/lib/tools/events";
import type { ParkingData } from "@/lib/tools/parking";
import type { Lang } from "@/lib/tools/types";

/** "오늘의 한 줄 브리핑" — 날씨·공연·붐빔·주차를 조합한 규칙 기반 문장 (LLM 불필요) */
export function composeBriefing(
  lang: Lang,
  p: { weather?: WeatherData | null; today: string; events: EventsData; crowd?: CrowdDay; parking?: ParkingData }
): string {
  const day = p.weather?.days.find((d) => d.date === p.today);
  const parts: string[] = [];
  const n = p.events.events.length;
  const big = p.events.events.some((e) => e.venue === "kspodome" || e.venue === "lawn88");
  const tx = (m: Record<Lang, string>) => m[lang];

  if (n > 0) {
    parts.push(
      tx({
        ko: `오늘 공연 ${n}건${big ? "(대규모 포함)" : ""} — 공연 전후 주차 혼잡이 예상되니 대중교통(5·9호선 올림픽공원역, 8호선 몽촌토성역)을 추천해요`,
        en: `${n} show${n > 1 ? "s" : ""} today${big ? " (incl. a large one)" : ""} — expect busy parking; we recommend the subway (Olympic Park Stn, Lines 5·9)`,
        ja: `本日公演${n}件${big ? "(大規模含む)" : ""} — 駐車場の混雑が予想されるため地下鉄(5·9号線 オリンピック公園駅)がおすすめです`,
        zh: `今天有${n}场演出${big ? "(含大型)" : ""} — 停车场可能拥挤，建议乘地铁(5·9号线奥林匹克公园站)`,
      })
    );
  } else if (p.crowd?.level === "high") {
    parts.push(tx({ ko: "오늘은 붐빌 것으로 예상돼요 — 대중교통을 추천해요", en: "Busy day expected — take public transport", ja: "混雑が予想されます — 公共交通機関がおすすめ", zh: "预计今天较拥挤 — 建议乘公共交通" }));
  } else {
    parts.push(tx({ ko: "오늘은 등록된 공연이 없어 비교적 한산할 것으로 보여요", en: "No shows listed today, so it should be relatively quiet", ja: "本日は公演がなく比較的空いていそうです", zh: "今天没有演出，预计较为宽松" }));
  }
  if (day) {
    if ((day.rainProb ?? 0) >= 60 || day.sky === "rain") parts.push(tx({ ko: "비 소식이 있으니 우산 챙기세요", en: "rain is likely, bring an umbrella", ja: "雨の予報なので傘をお持ちください", zh: "可能下雨，请带伞" }));
    if (day.sky === "snow") parts.push(tx({ ko: "눈 예보가 있어 미끄럼에 주의하세요", en: "snow is forecast, watch your step", ja: "雪の予報です、足元にご注意を", zh: "预报有雪，注意防滑" }));
    if ((day.tMin ?? 99) <= 5) parts.push(tx({ ko: `최저 ${Math.round(day.tMin!)}°C, 겉옷 챙기세요`, en: `low of ${Math.round(day.tMin!)}°C — bring a jacket`, ja: `最低${Math.round(day.tMin!)}°C、上着をお忘れなく`, zh: `最低${Math.round(day.tMin!)}°C，请带外套` }));
    else if ((day.tMax ?? 0) >= 30) parts.push(tx({ ko: "한낮 더위에 물을 챙기세요", en: "it will be hot, stay hydrated", ja: "日中は暑いので水分補給を", zh: "白天炎热，注意补水" }));
  }
  return parts.join(" · ");
}
