"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/Icon";
import { FixtureNotice, SourceBadge } from "@/components/ui/SourceBadge";
import type { ChatReply } from "@/lib/chat/types";
import { followUps } from "@/lib/chat/followups";
import { useStepFree } from "@/lib/map/useStepFree";
import { MY_SHOW_KEY, parseMyShow, showTimes, type MyShow } from "@/lib/myshow";
import { CardRenderer } from "./CardRenderer";

// '내 공연' 저장값 읽기(GoToShow 와 같은 방식 — 다른 탭에서 바꿔도 따라온다)
const subscribeShow = (cb: () => void) => {
  window.addEventListener("storage", cb);
  window.addEventListener("olpark-myshow", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener("olpark-myshow", cb);
  };
};
const readShow = () => {
  try {
    return localStorage.getItem(MY_SHOW_KEY);
  } catch {
    return null;
  }
};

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
  // 맥락(2026-12-01): 허락한 위치는 이 화면 메모리에만 둔다(저장·전송 기록 없음). 내 공연·계단 없는 길은 이 브라우저 설정
  const [loc, setLoc] = useState<{ lat: number; lon: number } | null>(null);
  const [locState, setLocState] = useState<"idle" | "asking" | "on" | "denied">("idle");
  const [stepFree] = useStepFree();
  const myShow: MyShow | null = parseMyShow(useSyncExternalStore(subscribeShow, readShow, () => null));
  const askLocation = () => {
    if (locState === "on") {
      setLoc(null);
      setLocState("idle");
      return;
    }
    if (!("geolocation" in navigator)) return setLocState("denied");
    setLocState("asking");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLoc({ lat: p.coords.latitude, lon: p.coords.longitude });
        setLocState("on");
      },
      () => setLocState("denied"),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };
  const context = () => ({
    ...(loc ? { loc } : {}),
    ...(stepFree ? { stepFree: true } : {}),
    ...(myShow ? { myShow: { title: myShow.title, venue: myShow.venue, venueName: myShow.venueName, date: myShow.date, start: showTimes(myShow, myShow.date)?.start } } : {}),
  });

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
          context: context(),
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
          <ol className="space-y-4" aria-live="polite" aria-busy={busy}>
            {msgs.map((m, i) =>
              m.role === "user" ? (
                <li
                  key={i}
                  className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-brand-solid px-4 py-2.5 text-base text-white"
                >
                  {m.content}
                </li>
              ) : (
                <li key={i} className="max-w-[95%]">
                  <div
                    className={`rounded-2xl rounded-bl-md bg-ink-50 px-4 py-3 text-base leading-relaxed whitespace-pre-line ${m.error ? "text-bad" : "text-ink-900"}`}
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
                    {/* 행동 버튼: 도구 결과의 실제 좌표·번호로만(lib/chat/actions.ts) */}
                    {m.reply?.actions && m.reply.actions.length > 0 && (
                      <ul className="mt-3 flex flex-wrap gap-2" aria-label={t("actions")}>
                        {m.reply.actions.map((a) => (
                          <li key={a.href}>
                            <a
                              href={a.href}
                              {...(a.kind === "call" ? {} : { target: "_blank", rel: "noopener noreferrer" })}
                              className="tap inline-flex min-h-11 items-center gap-1 rounded-full bg-[var(--card)] px-4 text-sm font-semibold text-brand-700 hover:bg-ink-100"
                            >
                              {t(a.kind === "map" ? "actMap" : a.kind === "stepFree" ? "actStepFree" : "actCall", { name: a.name })}
                            </a>
                          </li>
                        ))}
                      </ul>
                    )}
                    {/* 다음 질문 칩: 부른 도구별로 미리 정한 질문 2개(lib/chat/followups.ts) — LLM 이 지어내지 않는다 */}
                    {m.reply && !m.error && i === msgs.length - 1 && !busy && (
                      <ul className="mt-3 flex flex-wrap gap-2" aria-label={t("next")}>
                        {followUps(m.reply.tools, (["ko", "en", "ja", "zh"].includes(locale) ? locale : "ko") as "ko" | "en" | "ja" | "zh", msgs[i - 1]?.content).map((fq) => (
                          <li key={fq}>
                            <button type="button" onClick={() => send(fq)} className="tap inline-flex min-h-11 items-center rounded-full bg-[var(--card)] px-4 text-sm text-ink-900 hover:bg-ink-100">
                              {fq}
                            </button>
                          </li>
                        ))}
                      </ul>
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
          <div className="mb-3 flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => send(s)}
                className="tap inline-flex min-h-11 items-center rounded-full bg-ink-50 px-4 text-sm text-ink-900 hover:bg-ink-100"
              >
                {s}
              </button>
            ))}
          </div>
        )}
        {/* 맥락: 위치는 버튼을 눌렀을 때만 묻는다. 내 공연·계단 없는 길 설정이 있으면 무엇을 기준으로 답하는지 보여 준다 */}
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={askLocation}
            aria-pressed={locState === "on"}
            className={`chip min-h-11 px-4 text-sm ${locState === "on" ? "chip-on border-brand-600 text-brand-700" : "border-transparent bg-ink-50 text-ink-900 hover:bg-ink-100"}`}
          >
            <Icon name="search" className="h-4 w-4" /> {locState === "on" ? t("locOn") : locState === "asking" ? t("locAsking") : t("locBtn")}
          </button>
          {myShow && <span className="muted">{t("myShowCtx", { title: myShow.title })}</span>}
          {stepFree && <span className="muted">· {t("stepFreeCtx")}</span>}
          {locState === "denied" && <span className="muted" role="status">{t("locDenied")}</span>}
          {locState === "on" && <span className="muted">{t("locNote")}</span>}
        </div>
        {/* 입력창: 홈과 같은 모양(높이 약 56px · 모서리 14px · 보내기는 안쪽 오른쪽 초록 정사각에 위 화살표) */}
        <form
          className="relative"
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
            className="h-14 w-full rounded-[14px] bg-ink-50 pr-16 pl-4 text-base text-ink-900"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className="btn-primary absolute top-1/2 right-1.5 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-[10px] disabled:opacity-40"
            aria-label={t("send")}
          >
            <Icon name="arrowUp" className="h-6 w-6" />
          </button>
        </form>
      </div>
    </section>
  );
}
