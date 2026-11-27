"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { LOCALES, LOCALE_COOKIE, LOCALE_LABELS } from "@/i18n/config";

function setCookie(name: string, value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
}

/** 언어 선택 + 글자 크기 + 고대비 토글 (접근성) */
export function PrefsControls({ initialLg, initialHc }: { initialLg: boolean; initialHc: boolean }) {
  const locale = useLocale();
  const t = useTranslations("a11y");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [lg, setLg] = useState(initialLg);
  const [hc, setHc] = useState(initialHc);

  const toggle = (cls: "lg" | "hc", on: boolean) => {
    document.documentElement.classList.toggle(cls, on);
    setCookie(`olpark_${cls}`, on ? "1" : "0");
    if (cls === "lg") setLg(on);
    else setHc(on);
  };

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => toggle("lg", !lg)}
        aria-pressed={lg}
        title={t("textSize")}
        className={`h-9 min-w-9 rounded-xl px-2 text-sm font-bold ${lg ? "btn-primary" : "bg-ink-50 text-ink-800"}`}
      >
        가<span className="text-xs">+</span>
        <span className="sr-only">{t("textSize")}</span>
      </button>
      <button
        type="button"
        onClick={() => toggle("hc", !hc)}
        aria-pressed={hc}
        title={t("contrast")}
        className={`h-9 w-9 rounded-xl text-sm ${hc ? "btn-primary" : "bg-ink-50 text-ink-800"}`}
      >
        <span aria-hidden>◐</span>
        <span className="sr-only">{t("contrast")}</span>
      </button>
      <label className="sr-only" htmlFor="locale-select">
        {t("language")}
      </label>
      <select
        id="locale-select"
        value={locale}
        disabled={pending}
        onChange={(e) => {
          setCookie(LOCALE_COOKIE, e.target.value);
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
