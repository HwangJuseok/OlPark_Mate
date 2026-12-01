"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/Icon";

/** AI 도우미 화면 주소 — /chat?q=… 를 열면 ChatClient 가 그 질문을 바로 보낸다(initialQuery) */
export function chatHref(q: string) {
  return `/chat?q=${encodeURIComponent(q.trim())}`;
}

/**
 * 홈 첫 화면(초록 면) 'AI에게 바로 묻기': 입력창 + 보내기 + 예시 질문 칩 3개.
 * 주 행동('어떤 공연이에요?'·계단 없는 길 스위치) 아래 줄에 둔다 — 위계는 그 두 버튼이 먼저.
 */
export function AskAi({ standalone = false }: { standalone?: boolean } = {}) {
  const t = useTranslations("journey.ask");
  const router = useRouter();
  const id = useId();
  const [q, setQ] = useState("");
  const examples = [t("ex1"), t("ex2"), t("ex3")];
  return (
    <div className={standalone ? "" : "mt-4 border-t border-white/40 pt-4"}>
      {standalone && <p className="mb-3 text-base font-bold">{t("label")}</p>}
      <form
        role="search"
        aria-label={t("label")}
        onSubmit={(e) => {
          e.preventDefault();
          if (q.trim()) router.push(chatHref(q));
        }}
        className="flex min-w-0 gap-2"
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
          className="min-w-0 flex-1 rounded-xl border-2 border-white bg-white px-3 py-3 text-base sm:px-4 text-ink-900 placeholder:text-ink-500 focus-visible:outline-white"
        />
        <button
          type="submit"
          className="flex shrink-0 items-center gap-1.5 rounded-xl border-2 border-white px-3 py-3 text-base font-bold text-white hover:bg-white/15 focus-visible:outline-white sm:px-4"
        >
          <Icon name="chat" className="h-5 w-5" />
          {/* 좁은 화면은 아이콘만 보이고 이름은 화면 낭독기로 — 입력칸을 넓게 */}
          <span className="sr-only sm:not-sr-only">{t("send")}</span>
        </button>
      </form>
      <ul className="mt-3 flex flex-wrap gap-2" aria-label={t("examples")}>
        {examples.map((ex) => (
          <li key={ex} className="min-w-0 max-w-full">
            <Link
              href={chatHref(ex)}
              className="block max-w-full rounded-full border border-white px-3 py-1.5 text-sm font-medium text-white hover:bg-white/15 focus-visible:outline-white"
            >
              {ex}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
