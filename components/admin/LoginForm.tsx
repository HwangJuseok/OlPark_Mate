"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Sk, SkLines } from "@/components/ui/Skeleton";

/**
 * 운영자 로그인 폼(D-076 A1·Q4). 비밀번호가 비어 있으면 입장 버튼을 비활성화하고 이유를 보여 준다.
 * 검증·잠금은 서버 액션(app/admin/page.tsx login)이 그대로 맡는다. 비밀번호 값은 어디에도 기록하지 않는다.
 * 입장을 누르면 바로(서버 응답을 기다리지 않고) 버튼이 '확인 중'으로 바뀌고 대시보드 모양의 스켈레톤이 뜬다(F-04).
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
        className="min-h-11 min-w-0 flex-1 rounded-lg border border-[var(--line)] px-3 py-2"
        autoComplete="current-password"
      />
      <Submit empty={empty} />
      <Hint empty={empty} />
      <Pending />
    </form>
  );
}

/** 입장 버튼: 서버 액션이 도는 동안 비활성 + '확인 중…' */
function Submit({ empty }: { empty: boolean }) {
  const t = useTranslations("admin");
  const { pending } = useFormStatus();
  return (
    <button className="btn-primary inline-flex min-h-11 items-center gap-2 rounded-lg px-4 disabled:cursor-not-allowed disabled:opacity-60" disabled={empty || pending} aria-disabled={empty || pending}>
      {pending && <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden />}
      {pending ? t("checking") : t("login")}
    </button>
  );
}

function Hint({ empty }: { empty: boolean }) {
  const t = useTranslations("admin");
  const { pending } = useFormStatus();
  return (
    <p id="pw-hint" className="muted basis-full text-xs" role="status">
      {pending ? t("enterWait") : empty ? t("emptyHint") : t("readyHint")}
    </p>
  );
}

/** 확인이 끝나 대시보드가 오기 전까지 보이는 자리(대시보드 첫 카드 모양) */
function Pending() {
  const { pending } = useFormStatus();
  if (!pending) return null;
  return (
    <div className="mt-3 basis-full" aria-hidden>
      <Sk className="mb-3 h-5 w-40" />
      <div className="grid gap-3 sm:grid-cols-3">
        <Sk className="h-11" />
        <Sk className="h-11" />
        <Sk className="h-11" />
      </div>
      <SkLines n={4} className="mt-4" />
      <Sk className="mt-4 h-40 w-full" />
    </div>
  );
}
