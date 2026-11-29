import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

const nextConfig: NextConfig = {
  // Cache Components(cacheComponents)는 사용하지 않는다.
  // 이유: 쿠키 기반 다국어 + 외부 API 폴백 구조에서 동작 예측성이 더 중요함 (docs/decisions.md D-003)
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // data/processed, data/fixtures JSON 을 서버리스 함수 번들에 포함
  outputFileTracingExcludes: {
    "/**": ["./screenshots/**", "./docs/**", "./data/raw/**", "./scripts/**", "./.github/**"],
  },
  outputFileTracingIncludes: {
    "/**": ["./data/processed/**/*.json", "./data/processed/**/*.geojson", "./data/fixtures/**/*.json"],
  },
  // 썸네일 최적화(components/ui/Thumb.tsx): 외부 포스터 원본(1MB 넘는 PNG)을 48~150px·WebP 로 줄여 받는다
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "kopis.or.kr" },
      { protocol: "https", hostname: "www.kopis.or.kr" },
      { protocol: "https", hostname: "culture.seoul.go.kr" },
      { protocol: "https", hostname: "**.ksponco.or.kr" },
    ],
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 86400,
  },
  poweredByHeader: false,
  async headers() {
    return [
      {
        // 기본 보안 헤더(외부 지도·이미지 링크는 새 창으로 열기만 하므로 막을 것 없음)
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
