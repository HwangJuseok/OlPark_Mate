"use client";
import { useCallback, useSyncExternalStore } from "react";

/** "♿ 계단 없는 길로 안내" 설정 — 홈 토글과 지도 패널 전환 버튼이 같은 값을 쓴다. 이 브라우저에만 저장한다(서버로 보내지 않음). */
export const STEP_FREE_KEY = "olpark-stepfree";
const EVT = "olpark-stepfree";

const subscribe = (cb: () => void) => {
  window.addEventListener("storage", cb);
  window.addEventListener(EVT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVT, cb);
  };
};
const read = () => {
  try {
    return localStorage.getItem(STEP_FREE_KEY) === "1";
  } catch {
    return false;
  }
};

export function useStepFree(): [boolean, (v: boolean) => void] {
  const on = useSyncExternalStore(subscribe, read, () => false);
  const set = useCallback((v: boolean) => {
    try {
      localStorage.setItem(STEP_FREE_KEY, v ? "1" : "0");
    } catch {
      /* 저장 못 해도 화면은 동작 */
    }
    window.dispatchEvent(new Event(EVT));
  }, []);
  return [on, set];
}
