/**
 * 제공 데이터가 '지난 자료 모음'인지 판단한다.
 * 문화데이터광장 일부 API(분당 스포츠센터 공지, 평생교육원 강좌)는 키를 받아 보면 2014~2021년 글만 있고,
 * regDate 는 글 작성일이 아니라 일괄 적재일(예: 50건 모두 2023-01-05)이라 날짜로는 오래됐는지 알 수 없다(2026-11-28 실측).
 * → 제목에 적힌 연도 중 가장 최근 연도로 판단한다. 연도가 하나도 없으면 판단하지 않는다(지난 자료로 보지 않음).
 */
export function newestYearMentioned(
  texts: (string | undefined)[],
  today: string,
): number | undefined {
  const thisYear = Number(today.slice(0, 4));
  let max: number | undefined;
  for (const t of texts)
    for (const m of (t ?? "").matchAll(/(?<!\d)(20\d{2})(?!\d)/g)) {
      const y = Number(m[1]);
      if (y <= thisYear + 1 && (max === undefined || y > max)) max = y;
    }
  return max;
}

/** 가장 최근에 언급된 연도가 작년보다 이전이면 지난 자료 모음으로 본다 */
export function archiveYear(
  texts: (string | undefined)[],
  today: string,
): number | undefined {
  const y = newestYearMentioned(texts, today);
  return y !== undefined && y < Number(today.slice(0, 4)) - 1 ? y : undefined;
}

/**
 * 글 하나씩: 제목에 적힌 가장 최근 연도가 작년보다 이전이면 뺀다("2013년 청소년 겨울방학특강", "2020년도 고객만족도 조사" 등).
 * 공지 날짜(regDate)가 작성일이 아니라 일괄 적재일이라 옛 글이 맨 위에 오던 문제(수영장·홈 공지·올팍소식). 연도가 없는 글은 둔다.
 */
/**
 * 홈 공지 전용(D-076 H5, 화면만): 위 규칙에 더해 날짜가 서로 다른 목록이면 접수일이 maxAgeDays(기본 365일)를 넘은 글을 뺀다.
 * 날짜가 전부 같은 목록은 일괄 적재일이라 날짜로 거르지 않는다. 도구(get_notices·get_park_news·get_local_sports)는 withoutOldPosts 를 그대로 쓴다(응답 불변).
 */
export function withoutStalePosts<T extends { title: string; date?: string }>(items: T[], today: string, maxAgeDays = 365): T[] {
  const base = withoutOldPosts(items, today);
  const dates = new Set(items.map((p) => p.date).filter(Boolean));
  if (dates.size <= 1) return base;
  const cutoff = Date.parse(`${today}T00:00:00Z`) - maxAgeDays * 864e5;
  return base.filter((p) => !(p.date && /^\d{4}-\d{2}-\d{2}/.test(p.date) && Date.parse(`${p.date.slice(0, 10)}T00:00:00Z`) < cutoff));
}

export function withoutOldPosts<T extends { title: string }>(
  items: T[],
  today: string,
): T[] {
  const cut = Number(today.slice(0, 4)) - 1;
  return items.filter((p) => {
    const y = newestYearMentioned([p.title], today);
    return y === undefined || y >= cut;
  });
}
