import { describe, expect, it } from "vitest";
import { isLocked, LOGIN_LIMIT, recordFailure, recordSuccess } from "@/lib/auth/loginLimit";

describe("운영자 로그인 실패 제한", () => {
  it("10분 안에 5번 틀리면 10분 잠기고, 지나면 풀린다", () => {
    const ip = "203.0.113.7";
    const t0 = 1_000_000;
    for (let i = 0; i < LOGIN_LIMIT.MAX_FAILS - 1; i++) expect(recordFailure(ip, t0 + i)).toBe(false);
    expect(recordFailure(ip, t0 + 10)).toBe(true);
    expect(isLocked(ip, t0 + 60_000)).toBe(true);
    expect(isLocked(ip, t0 + 10 + LOGIN_LIMIT.LOCK_MS + 1)).toBe(false);
  });
  it("성공하면 기록을 지운다", () => {
    const ip = "203.0.113.8";
    recordFailure(ip, 0);
    recordSuccess(ip);
    expect(isLocked(ip, 1)).toBe(false);
  });
});
