"use client";

import { useLocale, useTranslations } from "next-intl";
import type { SourceMeta } from "@/lib/data/types";

const MODE_CLS: Record<string, string> = {
  live: "bg-green-50 text-ok border-green-200",
  file: "bg-navy-50 text-navy-700 border-navy-100",
  fixture: "bg-orange-50 text-orange-600 border-orange-100",
};

/** 모든 화면·답변에 붙는 출처 배지 (SPEC 1: "출처: 한국체육산업개발 ○○ 데이터") */
export function SourceBadge({ sources, className = "" }: { sources: SourceMeta[]; className?: string }) {
  const t = useTranslations("common");
  const locale = useLocale();
  const uniq = [...new Map(sources.filter(Boolean).map((s) => [s.key, s])).values()];
  if (!uniq.length) return null;
  return (
    <div className={`mt-2 flex min-w-0 flex-wrap gap-1 ${className}`}>
      {uniq.map((s) => {
        const kspo = s.provider.includes("한국체육산업개발");
        const name = locale === "ko" ? s.dataset : s.dataset;
        return (
          <a
            key={s.key}
            href={s.url}
            target="_blank"
            rel="noreferrer"
            title={s.note ?? `${s.provider} · ${s.dataset}`}
            className={`chip border ${MODE_CLS[s.mode] ?? ""} max-w-full`}
          >
            <span className="min-w-0 truncate">
              {kspo ? t("sourcePrefix") : `${t("source")}: ${s.provider}`} · {name}
            </span>
            <span className="shrink-0 font-semibold">[{t(`status.${s.mode}`)}]</span>
          </a>
        );
      })}
    </div>
  );
}

export function FixtureNotice({ sources }: { sources: SourceMeta[] }) {
  const t = useTranslations("common");
  if (!sources.some((s) => s?.mode === "fixture")) return null;
  return <p className="mt-2 rounded-lg bg-orange-50 px-2 py-1 text-xs text-orange-600">{t("fixtureNotice")}</p>;
}
