"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/Icon";

/** AI 도우미 화면 주소 — /chat?q=… 를 열면 ChatClient 가 그 질문을 바로 보낸다(initialQuery) */
export function chatHref(q: string) {
  return `/chat?q=${encodeURIComponent(q.trim())}`;
}

/**
 * 홈 첫 화면(초록 면) 'AI에게 바로 묻기' 입력창(2026-12-01 정돈): 흰 입력창 하나, 아이콘 없이, 보내기는 입력창 안 오른쪽 초록 정사각(위 화살표).
 * 높이 약 56px · 모서리 14px · PC 최대 폭 약 620px. 예시 질문 칩은 뺐다. 보내면 /chat?q= 로 가서 바로 답을 받는다.
 * 글자색은 흰 면 위 고정값(진한 회색·보조 회색)이라 다크·고대비에서도 대비가 유지된다.
 */
export function AskAi() {
  const t = useTranslations("journey.ask");
  const router = useRouter();
  const id = useId();
  const [q, setQ] = useState("");
  return (
    <form
      role="search"
      aria-label={t("label")}
      onSubmit={(e) => {
        e.preventDefault();
        if (q.trim()) router.push(chatHref(q));
      }}
      className="relative mt-5 w-full max-w-[620px]"
    >
      <label htmlFor={id} className="sr-only">
        {t("label")}
      </label>
      <input
        id={id}
        type="text"
        name="q"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t("placeholder")}
        maxLength={1000}
        enterKeyHint="send"
        autoComplete="off"
        className="h-14 w-full rounded-[14px] bg-white pr-16 pl-4 text-base text-[#151b22] placeholder:text-[#5a6572] focus-visible:outline-white"
      />
      <button
        type="submit"
        aria-label={t("send")}
        className="btn-primary absolute top-1/2 right-1.5 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-[10px]"
      >
        <Icon name="arrowUp" className="h-6 w-6" />
      </button>
    </form>
  );
}
