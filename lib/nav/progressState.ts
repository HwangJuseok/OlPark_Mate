/**
 * 상단 진행 표시줄 상태(순수 함수, components/layout/NavProgress 가 렌더 중에 부른다).
 *  - 목표가 없으면 idle
 *  - 현재 주소(pathname?search)가 누른 시점 주소와 달라졌으면 done — 클릭한 주소와 같지 않아도 끝낸다
 *    (리다이렉트·쿼리 정규화·notFound 로 다른 주소에 도착하는 경우, D-073)
 *  - 아직 누른 시점 주소 그대로면 pending
 */
export type NavTarget = { from: string; to: string };
export type NavProgressState = "idle" | "pending" | "done";

export function progressState(target: NavTarget | null, here: string): NavProgressState {
  if (target === null) return "idle";
  return here === target.from ? "pending" : "done";
}
