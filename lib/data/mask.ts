/** 개인정보 마스킹 (SPEC 9: 유실물 데이터에 개인정보가 있으면 마스킹) */
export function maskPII(s?: string): string | undefined {
  if (!s) return s;
  return s
    .replace(/01[016789][-.\s]?\d{3,4}[-.\s]?\d{4}/g, "010-****-****")
    .replace(/0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}/g, "0**-****-****")
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "***@***")
    .replace(/\d{6}[-\s]?[1-4]\d{6}/g, "******-*******")
    .replace(/(성명|이름|소유자|주인)\s*[:：]?\s*([가-힣])[가-힣]{1,3}/g, (_m, label, first) => `${label} ${first}**`)
    .replace(/(\d{4})[-\s]?\d{4}[-\s]?\d{4}[-\s]?(\d{4})/g, "$1-****-****-$2");
}
