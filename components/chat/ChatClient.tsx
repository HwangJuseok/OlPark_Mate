"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { FixtureNotice, SourceBadge } from "@/components/ui/SourceBadge";
import type { ChatReply } from "@/lib/chat/types";
import { CardRenderer } from "./CardRenderer";

type Msg =
  | { role: "user"; content: string }
  | { role: "assistant"; content: string; reply?: ChatReply; error?: boolean };

/**
 * LLM 답에 가끔 섞여 오는 굵게 표시(별표 두 개로 감싼 구절)를 글자 그대로 보이지 않게 <strong> 으로 그린다.
 * 짝이 맞을 때만 바꾸고, 그 밖의 마크다운은 건드리지 않는다(답 글 자체·API 응답은 그대로).
 */
function Emphasis({ text }: { text: string }) {
  const parts = text.split("**");
  if (parts.length < 3 || parts.length % 2 === 0) return <>{text}</>;
  return <>{parts.map((p, i) => (i % 2 ? <strong key={i} className="font-semibold">{p}</strong> : p))}</>;
}

export function ChatClient({
  initialQuery,
  title,
}: {
  initialQuery?: string;
  title: string;
}) {
  const t = useTranslations("chat");
  const locale = useLocale();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const sentInitial = useRef(false);

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    const next: Msg[] = [...msgs, { role: "user", content: q }];
    setMsgs(next);
    setInput("");
    setBusy(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          lang: locale,
          messages: next.map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      if (res.status === 429) {
        setMsgs([
          ...next,
          { role: "assistant", content: t("rateLimited"), error: true },
        ]);
      } else {
        const reply = (await res.json()) as ChatReply;
        setMsgs([...next, { role: "assistant", content: reply.text, reply }]);
      }
    } catch {
      setMsgs([...next, { role: "assistant", content: "⚠", error: true }]);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (initialQuery && !sentInitial.current) {
      sentInitial.current = true;
      void send(initialQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  // 새 메시지가 오면 채팅창 안쪽만 맨 아래로 스크롤(페이지 전체는 움직이지 않음)
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [msgs, busy]);

  const suggestions = t.raw("suggestions") as string[];

  // 채팅창 박스: [제목·안내] / [대화(박스 안에서 스크롤)] / [추천 질문·입력창]. 화면 높이에 맞춘다.
  return (
    <section className="card flex h-[calc(100dvh-12.5rem)] min-h-[28rem] flex-col overflow-hidden lg:h-[calc(100dvh-9rem)]">
      <header className="border-b border-[var(--line)] px-5 py-4">
        <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-ink-900">
          <Icon name="chat" className="h-6 w-6 text-brand-500" />
          {title}
        </h1>
        <p className="muted mt-0.5 text-xs">{t("disclaimer")}</p>
      </header>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-4 py-4 lg:px-6"
        tabIndex={0}
        role="region"
        aria-label={title}
      >
        {msgs.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-50">
              <Icon name="chat" className="h-7 w-7 text-brand-500" />
            </span>
            <p className="text-sm font-semibold text-ink-900">
              {t("placeholder")}
            </p>
          </div>
        ) : (
          <ol className="space-y-3" aria-live="polite" aria-busy={busy}>
            {msgs.map((m, i) =>
              m.role === "user" ? (
                <li
                  key={i}
                  className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-brand-solid px-3.5 py-2 text-sm text-white"
                >
                  {m.content}
                </li>
              ) : (
                <li key={i} className="max-w-[95%]">
                  <div
                    className={`rounded-2xl rounded-bl-md bg-ink-50 px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line ${m.error ? "text-bad" : "text-ink-900"}`}
                  >
                    {m.reply && (
                      <span
                        className={`chip mb-1 ${m.reply.mode === "ai" ? "bg-brand-50 text-brand-600" : "bg-[var(--card)] text-ink-700"}`}
                      >
                        {m.reply.mode === "ai" ? t("ai") : t("fallback")}
                      </span>
                    )}
                    <div>{m.reply?.mode === "ai" ? <Emphasis text={m.content} /> : m.content}</div>
                    {m.reply?.cards.map((c, j) => (
                      <CardRenderer key={j} card={c} />
                    ))}
                    {m.reply && m.reply.sources.length > 0 && (
                      <>
                        <SourceBadge sources={m.reply.sources} />
                        <FixtureNotice sources={m.reply.sources} />
                      </>
                    )}
                    {/* 도구 이름 줄(개발자용 정보)은 넓은 화면에서만 보인다(F-03). 공공데이터 출처는 화면 아래 '데이터 출처'에 늘 남는다(SourceBadge) */}
                    {m.reply && m.reply.tools.length > 0 && (
                      <p className="muted mt-1 hidden text-2xs lg:block">
                        {t("toolUsed")}:{" "}
                        {[...new Set(m.reply.tools)].join(", ")}
                      </p>
                    )}
                  </div>
                </li>
              ),
            )}
            {busy && <li className="muted text-sm">{t("thinking")}</li>}
          </ol>
        )}
      </div>

      <div className="border-t border-[var(--line)] px-4 py-3 lg:px-6">
        {msgs.length === 0 && (
          <div className="mb-2.5 flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => send(s)}
                className="chip border-ink-100 bg-ink-50 px-3 py-1.5 text-sm text-ink-800 hover:bg-ink-100"
              >
                {s}
              </button>
            ))}
          </div>
        )}
        <form
          className="flex gap-2 rounded-2xl border border-[var(--line)] bg-ink-50 p-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
        >
          <label htmlFor="chat-input" className="sr-only">
            {t("placeholder")}
          </label>
          <input
            id="chat-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t("placeholder")}
            maxLength={500}
            className="min-w-0 flex-1 bg-transparent px-2 text-sm text-ink-900 outline-none"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className="btn-primary grid h-10 w-10 place-items-center rounded-xl disabled:opacity-40"
            aria-label={t("send")}
          >
            <Icon name="send" />
          </button>
        </form>
      </div>
    </section>
  );
}
