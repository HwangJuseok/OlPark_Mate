/**
 * 운영자 로그인 실패 제한 — 같은 IP 에서 10분 안에 5번 틀리면 10분 동안 막는다.
 * 서버 메모리에 두므로 서버리스 인스턴스마다 따로 센다(완전한 차단이 아니라 무차별 대입을 느리게 하는 장치).
 * 실패 때마다 1초 기다려 한 연결에서의 시도 속도도 늦춘다.
 */
const WINDOW_MS = 10 * 60e3;
const MAX_FAILS = 5;
const LOCK_MS = 10 * 60e3;
const state = new Map<string, { fails: number[]; lockedUntil: number }>();

export function isLocked(ip: string, now = Date.now()) {
  const s = state.get(ip);
  return !!s && s.lockedUntil > now;
}

/** 실패를 기록하고, 이번 실패로 잠겼으면 true */
export function recordFailure(ip: string, now = Date.now()) {
  const s = state.get(ip) ?? { fails: [], lockedUntil: 0 };
  s.fails = s.fails.filter((t) => now - t < WINDOW_MS);
  s.fails.push(now);
  if (s.fails.length >= MAX_FAILS) {
    s.lockedUntil = now + LOCK_MS;
    s.fails = [];
  }
  state.set(ip, s);
  if (state.size > 5000) for (const [k, v] of state) if (v.lockedUntil < now && !v.fails.length) state.delete(k);
  return s.lockedUntil > now;
}

export function recordSuccess(ip: string) {
  state.delete(ip);
}

export const LOGIN_LIMIT = { WINDOW_MS, MAX_FAILS, LOCK_MS };
