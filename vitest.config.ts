import path from "node:path";
import { defineConfig } from "vitest/config";

/** 단위 테스트(순수 로직). `server-only` 는 Next 서버 번들 표시용이라 테스트에선 빈 모듈로 바꾼다. */
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname),
      "server-only": path.resolve(__dirname, "tests/stubs/server-only.ts"),
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
});
