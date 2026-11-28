/** holdout-2 판정기: 정규식 대조 전에 답의 시각(12시간제·한/일/중 표기)·천 단위 구분·날짜 표기를 표준형으로 덧붙인다(원문은 그대로 둔다) */
export function normalizeForJudge(t: string) {
  const out: string[] = [];
  const hm = (h: number, m: number) => `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  const s = t.replace(/：/g, ":");
  for (const m of s.matchAll(/\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)/gi)) {
    let h = +m[1] % 12;
    if (/p/i.test(m[3])) h += 12;
    out.push(hm(h, +(m[2] ?? 0)));
  }
  for (const m of s.matchAll(/(오전|오후|저녁|밤|午前|午後|夜|上午|下午|晚上)\s*(\d{1,2})\s*(?:시|時|点|點)(?:\s*(\d{1,2})\s*(?:분|分)|\s*(반|半))?/g)) {
    let h = +m[2];
    if (/오후|저녁|밤|午後|夜|下午|晚上/.test(m[1]) && h < 12) h += 12;
    out.push(hm(h, m[3] ? +m[3] : m[4] ? 30 : 0));
  }
  for (const m of s.matchAll(/(?<![\d:])(\d{1,2})\s*(?:시|時|点|點)(?:\s*(\d{1,2})\s*(?:분|分))?/g)) out.push(hm(+m[1], m[2] ? +m[2] : 0));
  for (const m of s.matchAll(/\d{1,3}(?:,\d{3})+/g)) out.push(m[0].replace(/,/g, ""));
  for (const m of s.matchAll(/(\d{1,2})\s*(?:월|月)\s*(\d{1,2})\s*(?:일|日|号)/g)) out.push(`${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`);
  const MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  for (const m of s.matchAll(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})\b/gi)) out.push(`${String(MON.indexOf(m[1].toLowerCase()) + 1).padStart(2, "0")}-${m[2].padStart(2, "0")}`);
  return out.length ? `${s}\n${out.join(" ")}` : s;
}
