import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "올팍메이트 — 올림픽공원 AI 도우미",
    short_name: "올팍메이트",
    description: "공공데이터로 답하는 올림픽공원 AI 도우미 · 출차 예보 · 붐빔 캘린더",
    start_url: "/",
    display: "standalone",
    background_color: "#f2f4f6",
    theme_color: "#0c8541",
    lang: "ko",
    icons: [
      { src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // 홈 화면 아이콘을 길게 누르면 바로 가는 메뉴
    shortcuts: [
      { name: "AI 도우미", url: "/chat", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "출차 예보", url: "/exit", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "좌석 시야", url: "/seats", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
