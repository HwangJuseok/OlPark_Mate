import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

/** 배포 주소(공유 미리보기·사이트맵). Vercel 이 아닌 곳에 올리면 NEXT_PUBLIC_SITE_URL 로 바꾼다 */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://opmate.vercel.app"
).replace(/\/$/, "");

/** 페이지마다 브라우저 탭 제목을 다르게(WCAG 2.4.2 Page Titled). 레이아웃의 템플릿이 "○○ · 올팍메이트" 로 붙인다 */
export function navMeta(
  key:
    | "chat"
    | "exit"
    | "calendar"
    | "more"
    | "lost"
    | "local"
    | "admin"
    | "developers"
    | "seats",
) {
  return async function generateMetadata(): Promise<Metadata> {
    const t = await getTranslations("nav");
    return { title: t(key) };
  };
}
