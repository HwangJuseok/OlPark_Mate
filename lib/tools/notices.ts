import { z } from "zod";
import { adapters } from "@/lib/data";
import { withoutOldPosts } from "@/lib/data/freshness";
import { todayKST } from "@/lib/time";
import { LangSchema } from "./events";
import { defineTool, L } from "./types";

export const getNotices = defineTool({
  name: "get_notices",
  title: "공지사항",
  description:
    "한국체육산업개발 공지사항 최신 목록 (운영 중단·대관 접수·행사 안내 등). Latest official notices.",
  input: z.object({
    limit: z.number().min(1).max(20).default(5),
    lang: LangSchema,
  }),
  async run({ limit, lang }) {
    const ds = await adapters.notices.load();
    const items = withoutOldPosts(ds.items, todayKST()).slice(0, limit);
    const summary = L(lang, {
      ko: `최근 공지 ${items.length}건이에요: ${items.map((i) => i.title).join(" / ")}`,
      en: `${items.length} latest notices (Korean titles): ${items.map((i) => i.title).join(" / ")}`,
      ja: `最新のお知らせ${items.length}件(韓国語): ${items.map((i) => i.title).join(" / ")}`,
      zh: `最新公告${items.length}条(韩语): ${items.map((i) => i.title).join(" / ")}`,
    });
    return { data: { items }, sources: [ds.source], summary, card: "notices" };
  },
});

export const getParkNews = defineTool({
  name: "get_park_news",
  title: "올팍소식·포토",
  description:
    "올팍소식과 포토 갤러리 최신 소식. Latest Olympic Park news and photo gallery posts.",
  input: z.object({ lang: LangSchema }),
  async run({ lang }) {
    const [newsDs, photo] = await Promise.all([
      adapters.news.load(),
      adapters.photoGallery.load(),
    ]);
    const news = {
      ...newsDs,
      items: withoutOldPosts(newsDs.items, todayKST()),
    };
    const items = [
      ...news.items.slice(0, 5),
      ...withoutOldPosts(photo.items, todayKST()).slice(0, 3),
    ];
    const summary = L(lang, {
      ko: `올림픽공원 소식이에요: ${news.items
        .slice(0, 3)
        .map((i) => i.title)
        .join(" / ")}`,
      en: `OlPark news (Korean): ${news.items
        .slice(0, 3)
        .map((i) => i.title)
        .join(" / ")}`,
      ja: `オルパク便り(韓国語): ${news.items
        .slice(0, 3)
        .map((i) => i.title)
        .join(" / ")}`,
      zh: `公园新闻(韩语): ${news.items
        .slice(0, 3)
        .map((i) => i.title)
        .join(" / ")}`,
    });
    return {
      data: { items },
      sources: [newsDs.source, photo.source],
      summary,
      card: "notices",
    };
  },
});
