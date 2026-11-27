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

export function ChatClient({ initialQuery }: { initialQuery?: string }) {
  const t = useTranslations("chat");
  const locale = useLocale();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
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

  // 블록으로 감싼다: 최신 Chromium 의 scrollIntoView 는 Promise 를 반환해 effect cleanup 으로 오인됨
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, busy]);

  const suggestions = t.raw("suggestions") as string[];

  // 입력창은 화면 맨 아래(대화형 메신저처럼). 대화가 짧아도 화면 높이만큼 늘려 입력창을 바닥에 둔다.
  return (
    <div className="flex min-h-[calc(100dvh-15rem)] flex-col lg:min-h-[calc(100dvh-13rem)]">
      <p className="muted mb-3 text-xs">{t("disclaimer")}</p>
      <ol className="space-y-3" aria-live="polite">
        {msgs.map((m, i) =>
          m.role === "user" ? (
            <li
              key={i}
              className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md btn-primary px-3 py-2 text-sm font-normal"
            >
              {m.content}
            </li>
          ) : (
            <li key={i} className="max-w-[95%]">
              <div
                className={`card rounded-bl-md px-3 py-2 text-sm leading-relaxed whitespace-pre-line ${m.error ? "text-bad" : ""}`}
              >
                {m.reply && (
                  <span
                    className={`chip mb-1 ${m.reply.mode === "ai" ? "bg-brand-50 text-brand-600" : "bg-ink-50 text-ink-700"}`}
                  >
                    {m.reply.mode === "ai" ? t("ai") : t("fallback")}
                  </span>
                )}
                <div>{m.content}</div>
                {m.reply?.cards.map((c, j) => (
                  <CardRenderer key={j} card={c} />
                ))}
                {m.reply && m.reply.sources.length > 0 && (
                  <>
                    <SourceBadge sources={m.reply.sources} />
                    <FixtureNotice sources={m.reply.sources} />
                  </>
                )}
                {m.reply && m.reply.tools.length > 0 && (
                  <p className="muted mt-1 text-[10px]">
                    {t("toolUsed")}: {[...new Set(m.reply.tools)].join(", ")}
                  </p>
                )}
              </div>
            </li>
          ),
        )}
        {busy && <li className="muted text-sm">{t("thinking")}</li>}
      </ol>
      <div ref={endRef} />
      {/* 남는 높이를 채워 추천 질문·입력창을 바닥으로 */}
      <div className="min-h-4 flex-1" />
      {msgs.length === 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => send(s)}
              className="chip border-ink-100 bg-ink-50 px-3 py-1.5 text-sm text-ink-800"
            >
              {s}
            </button>
          ))}
        </div>
      )}
      <form
        className={`sticky bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-20 flex gap-2 rounded-2xl border border-[var(--line)] bg-[var(--card)] p-2 shadow-lg lg:bottom-4`}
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
          className="min-w-0 flex-1 bg-transparent px-2 text-[15px] outline-none"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          className="grid h-10 w-10 place-items-center btn-primary rounded-xl disabled:opacity-40"
          aria-label={t("send")}
        >
          <Icon name="send" />
        </button>
      </form>
    </div>
  );
}
