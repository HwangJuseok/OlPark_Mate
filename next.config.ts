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
    "/**": ["./data/processed/**/*.json", "./data/fixtures/**/*.json"],
  },
  async headers() {
    return [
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
