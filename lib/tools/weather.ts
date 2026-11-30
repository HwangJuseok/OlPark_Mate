import { DateArg } from "./args";
import { z } from "zod";
import { loadWeather, type WeatherDay } from "@/lib/data/weather";
import { listEvents } from "./events";
import { LangSchema } from "./events";
import { todayKST } from "@/lib/time";
import { defineTool, L, koTitle } from "./types";

export const getWeather = defineTool({
  name: "get_weather",
  title: "날씨·야외공연 우천 경고",
  description:
    "올림픽공원 날씨 예보와, 해당 날짜 야외 공연장(88잔디마당·수변무대) 공연이 있으면 우천 경고를 반환합니다. Weather forecast for Olympic Park plus rain warnings for outdoor-venue events.",
  input: z.object({ date: DateArg.optional().describe("YYYY-MM-DD, 기본값 오늘"), lang: LangSchema }),
  async run({ date, lang }) {
    const d = date ?? todayKST();
    const w = await loadWeather();
    const day: WeatherDay | undefined = w?.data.days.find((x) => x.date === d);
    const { data: ev, sources: evSrc } = await listEvents(d, d, lang);
    const outdoor = ev.events.filter((e) => e.outdoor);
    const rainy = !!day && (day.sky === "rain" || (day.rainProb ?? 0) >= 60);
    const warnings = rainy ? outdoor.map((e) => koTitle(e.title, lang)) : [];
    const skyTxt = (s?: WeatherDay["sky"]) =>
      L(lang, {
        ko: { clear: "맑음", cloudy: "흐림", rain: "비", snow: "눈" }[s ?? "cloudy"],
        en: s ?? "cloudy",
        ja: { clear: "晴れ", cloudy: "曇り", rain: "雨", snow: "雪" }[s ?? "cloudy"],
        zh: { clear: "晴", cloudy: "多云", rain: "雨", snow: "雪" }[s ?? "cloudy"],
      });
    const summary = !w
      ? L(lang, { ko: "날씨 정보를 가져오지 못했어요. 잠시 뒤에 다시 확인해 주세요.", en: "Weather unavailable.", ja: "天気情報を取得できませんでした。", zh: "无法获取天气信息。" })
      : !day
        ? L(lang, { ko: `${d} 예보는 아직 나오지 않았어요. 7일 안의 날씨를 볼 수 있어요.`, en: `No forecast yet for ${d} (7-day max).`, ja: `${d} の予報はまだありません(最大7日)。`, zh: `${d} 暂无预报(最多7天)。` })
        : L(lang, {
            ko: `${d}은 ${skyTxt(day.sky)}, ${day.tMin}~${day.tMax}°C이고 비 올 확률은 ${day.rainProb ?? "-"}%예요.${warnings.length ? ` 야외 공연은 비에 대비하세요: ${warnings.join(", ")}` : ""}`,
            en: `${d}: ${skyTxt(day.sky)}, ${day.tMin}–${day.tMax}°C, rain ${day.rainProb ?? "-"}%.${warnings.length ? ` Rain warning for outdoor shows: ${warnings.join(", ")}` : ""}`,
            ja: `${d} ${skyTxt(day.sky)}、${day.tMin}〜${day.tMax}°C、降水確率 ${day.rainProb ?? "-"}%。${warnings.length ? ` 野外公演は雨に注意: ${warnings.join(", ")}` : ""}`,
            zh: `${d} ${skyTxt(day.sky)}，${day.tMin}~${day.tMax}°C，降水概率 ${day.rainProb ?? "-"}%。${warnings.length ? ` 户外演出注意降雨: ${warnings.join(", ")}` : ""}`,
          });
    return {
      data: { date: d, now: d === todayKST() ? w?.data.now : undefined, day, hours: w?.data.hours.filter((h) => h.time.startsWith(d)) ?? [], outdoorEvents: outdoor, warnings },
      sources: [...(w ? [w.source] : []), ...evSrc],
      summary,
      card: "weather",
    };
  },
});
