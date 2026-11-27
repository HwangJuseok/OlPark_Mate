/** 출력·문서에 키 값이 남지 않도록 환경변수의 키/시크릿 값을 마스킹 */
const SECRETS = () =>
  Object.entries(process.env)
    .filter(([k, v]) => /KEY|SECRET|TOKEN|PASSWORD/i.test(k) && v && v.length >= 8)
    .map(([, v]) => v as string);

export function redact(s: string) {
  let out = s;
  for (const v of SECRETS()) for (const form of [v, encodeURIComponent(v)]) out = out.split(form).join("<KEY>");
  return out;
}
