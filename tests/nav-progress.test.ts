import { describe, expect, it } from "vitest";
import { progressState } from "@/lib/nav/progressState";

describe("상단 진행 표시줄 종료 조건(D-073)", () => {
  const t = { from: "/?", to: "/exit?" };
  it("누른 뒤 아직 같은 주소면 pending, 목표 주소에 닿으면 done", () => {
    expect(progressState(null, "/?")).toBe("idle");
    expect(progressState(t, "/?")).toBe("pending");
    expect(progressState(t, "/exit?")).toBe("done");
  });
  it("리다이렉트·쿼리 정규화·notFound 로 다른 주소에 도착해도 done(20초 동안 남지 않는다)", () => {
    expect(progressState(t, "/exit?venue=kspodome")).toBe("done");
    expect(progressState(t, "/admin?")).toBe("done");
    expect(progressState({ from: "/calendar?month=2026-12", to: "/calendar?month=2026-11" }, "/calendar?month=2026-11&day=2026-11-01")).toBe("done");
  });
});
