"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { LOCALES, LOCALE_COOKIE, LOCALE_LABELS } from "@/i18n/config";

export function setPrefCookie(name: string, value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
}

/** html 에 class 를 붙였다 떼고 쿠키에 기억 (lg: 글자 크게, dark: 다크 모드, hc: 고대비) */
export function usePrefToggle(cls: "lg" | "dark" | "hc", initial: boolean) {
  const [on, setOn] = useState(initial);
  const toggle = () => {
    const next = !on;
    document.documentElement.classList.toggle(cls, next);
    // 고대비는 쿠키 이름을 olpark_contrast 로 바꿔 예전에 켜 둔 설정(olpark_hc=1)을 무시 → 모두 꺼진 상태로 시작 (D-028)
    setPrefCookie(cls === "hc" ? "olpark_contrast" : `olpark_${cls}`, next ? "1" : "0");
    setOn(next);
  };
  return [on, toggle] as const;
}

/** 상단: 글자 크게 + 다크 모드 + 언어 (고대비는 더보기 > 화면 설정) */
export function PrefsControls({
  initialLg,
  initialDark,
}: {
  initialLg: boolean;
  initialDark: boolean;
}) {
  const locale = useLocale();
  const t = useTranslations("a11y");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [lg, toggleLg] = usePrefToggle("lg", initialLg);
  const [dark, toggleDark] = usePrefToggle("dark", initialDark);

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={toggleLg}
        aria-pressed={lg}
        title={t("textSize")}
        className={`h-9 min-w-9 rounded-xl px-2 text-sm font-bold ${lg ? "btn-primary" : "bg-ink-50 text-ink-800"}`}
      >
        가<span className="text-xs">+</span>
        <span className="sr-only">{t("textSize")}</span>
      </button>
      <button
        type="button"
        onClick={toggleDark}
        aria-pressed={dark}
        title={t("darkMode")}
        className={`grid h-9 w-9 place-items-center rounded-xl ${dark ? "btn-primary" : "bg-ink-50 text-ink-800"}`}
      >
        {/* 달(다크 켜기) / 해(다크 끄기) 아이콘 */}
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {dark ? (
            <path d="M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4" />
          ) : (
            <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
          )}
        </svg>
        <span className="sr-only">{t("darkMode")}</span>
      </button>
      <label className="sr-only" htmlFor="locale-select">
        {t("language")}
      </label>
      <select
        id="locale-select"
        value={locale}
        disabled={pending}
        onChange={(e) => {
          setPrefCookie(LOCALE_COOKIE, e.target.value);
          start(() => router.refresh());
        }}
        className="h-9 rounded-xl bg-ink-50 px-2 text-sm font-medium text-ink-800"
      >
        {LOCALES.map((l) => (
          <option key={l} value={l}>
            {LOCALE_LABELS[l]}
          </option>
        ))}
      </select>
    </div>
  );
}

/** 더보기 > 화면 설정: 고대비 모드 스위치 */
export function ContrastSwitch({ initial }: { initial: boolean }) {
  const t = useTranslations("a11y");
  const [hc, toggle] = usePrefToggle("hc", initial);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={hc}
      onClick={toggle}
      className="flex w-full items-center justify-between gap-3 text-left"
    >
      <span>
        <span className="block font-semibold text-ink-900">
          {t("contrast")}
        </span>
        <span className="muted block text-xs">{t("contrastDesc")}</span>
      </span>
      <span
        className={`relative h-7 w-12 shrink-0 rounded-full transition ${hc ? "btn-primary" : "bg-ink-100"}`}
      >
        <span
          className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${hc ? "left-6" : "left-1"}`}
        />
      </span>
    </button>
  );
}
