"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

/**
 * 운영자 로그인 폼(D-076 A1·Q4). 비밀번호가 비어 있으면 입장 버튼을 비활성화하고 이유를 보여 준다.
 * 검증·잠금은 서버 액션(app/admin/page.tsx login)이 그대로 맡는다. 비밀번호 값은 어디에도 기록하지 않는다.
 */
export function LoginForm({ action }: { action: (form: FormData) => void | Promise<void> }) {
  const t = useTranslations("admin");
  const [value, setValue] = useState("");
  const empty = value.trim().length === 0;
  return (
    <form action={action} className="flex flex-wrap gap-2">
      <label htmlFor="pw" className="sr-only">
        {t("password")}
      </label>
      <input
        id="pw"
        name="password"
        type="password"
        required
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={t("password")}
        aria-describedby="pw-hint"
        className="min-w-0 flex-1 rounded-lg border border-[var(--line)] px-3 py-2"
        autoComplete="current-password"
      />
      <button className="btn-primary rounded-lg px-4 disabled:cursor-not-allowed disabled:opacity-50" disabled={empty} aria-disabled={empty}>
        {t("login")}
      </button>
      <p id="pw-hint" className="muted basis-full text-xs">
        {empty ? t("emptyHint") : t("readyHint")}
      </p>
    </form>
  );
}
