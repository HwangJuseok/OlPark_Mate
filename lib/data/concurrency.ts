/**
 * 동시 호출 수를 제한한 map(D-077). 외부 기관 서버 부담 제한: KOPIS·odcloud 는 동시 4개 이하, 문화데이터광장은 2개 이하.
 * 순서는 입력 순서대로 돌려준다. 한 항목이 실패하면 전체가 실패한다(호출 쪽에서 try/catch).
 */
export async function mapLimit<T, R>(items: readonly T[], limit: number, fn: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const n = Math.max(1, Math.min(limit, items.length));
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
      }
    }),
  );
  return out;
}
