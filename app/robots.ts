import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/meta";

/** AI 학습용 수집 봇. 사용자가 직접 요청해서 오는 Claude-User·ChatGPT-User 는 넣지 않는다 */
const AI_CRAWLERS = [
  "ClaudeBot",
  "GPTBot",
  "CCBot",
  "Google-Extended",
  "Applebot-Extended",
  "meta-externalagent",
  "Bytespider",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      // "/calendar?" 는 월·날짜가 붙은 주소만 막는다. 기본 /calendar 는 검색에 남는다
      { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/calendar?"] },
      { userAgent: AI_CRAWLERS, disallow: "/" },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
