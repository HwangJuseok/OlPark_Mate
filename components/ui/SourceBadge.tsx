"use client";

import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { datasetLabel, providerLabel } from "@/lib/data/sourceLabel";
import type { Lang } from "@/lib/tools/types";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { SourceMeta } from "@/lib/data/types";

/**
 * 출처 모아보기 (D-020)
 * 카드·답변마다 붙던 출처 배지를 화면에서 빼고, 이 페이지에 쓰인 출처를 맨 아래 '데이터 출처' 한 곳에 모아 보여 준다.
 * <SourceBadge> 는 화면에 아무것도 그리지 않고 출처만 등록한다(기존 사용처 그대로 유지). 샘플 데이터 안내(FixtureNotice)는 카드 안에 그대로 둔다.
 */
type Registry = {
  add: (id: string, s: SourceMeta[]) => void;
  remove: (id: string) => void;
};
const Ctx = createContext<Registry | null>(null);
const ListCtx = createContext<SourceMeta[]>([]);

export function SourcesProvider({ children }: { children: React.ReactNode }) {
  const [map, setMap] = useState<Map<string, SourceMeta[]>>(new Map());
  const reg = useMemo<Registry>(
    () => ({
      add: (id, s) => setMap((m) => new Map(m).set(id, s)),
      remove: (id) =>
        setMap((m) => {
          const n = new Map(m);
          n.delete(id);
          return n;
        }),
    }),
    [],
  );
  const list = useMemo(() => {
    const byKey = new Map<string, SourceMeta>();
    for (const arr of map.values())
      for (const s of arr) if (s && !byKey.has(s.key)) byKey.set(s.key, s);
    return [...byKey.values()];
  }, [map]);
  return (
    <Ctx.Provider value={reg}>
      <ListCtx.Provider value={list}>{children}</ListCtx.Provider>
    </Ctx.Provider>
  );
}

let seq = 0;
export function SourceBadge({
  sources,
}: {
  sources: SourceMeta[];
  className?: string;
}) {
  const reg = useContext(Ctx);
  const [id] = useState(() => `s${++seq}`);
  const sig = sources
    .filter(Boolean)
    .map((s) => `${s.key}:${s.mode}`)
    .join("|");
  useEffect(() => {
    if (!reg) return;
    reg.add(id, sources.filter(Boolean));
    return () => reg.remove(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reg, id, sig]);
  return null;
}

/** 상태 점 색: 실시간 밝은 초록 · 저장본 짙은 남색 · 예시 주황 */
const MODE_DOT: Record<string, string> = {
  live: "bg-[var(--dot-live)]",
  file: "bg-[var(--dot-saved)]",
  fixture: "bg-[var(--dot-fixture)]",
};

/** 페이지 맨 아래 출처 목록 — 작게: 기관 이름 뒤에 데이터 이름을 한 줄로 이어 붙인다(상태는 색 점, 범례 1줄) */
export function PageSources() {
  const t = useTranslations("common");
  const lang = useLocale() as Lang;
  const list = useContext(ListCtx);
  const path = usePathname();
  if (!list.length) return null;
  // 제공기관별로 묶기
  const groups = new Map<string, SourceMeta[]>();
  for (const s of list)
    (
      groups.get(s.provider) ?? groups.set(s.provider, []).get(s.provider)!
    ).push(s);
  const modes = [...new Set(list.map((s) => s.mode))];
  return (
    <section
      key={path}
      aria-labelledby="page-sources"
      className="mt-6 rounded-2xl border border-[var(--line)] px-4 py-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="page-sources" className="text-xs font-bold text-ink-900">
          {t("sourcesTitle")}
        </h2>
        <p className="muted flex flex-wrap items-center gap-x-3 text-2xs">
          {modes.map((m) => (
            <span key={m} className="inline-flex items-center gap-1">
              <i
                aria-hidden
                className={`inline-block h-2 w-2 rounded-full ${MODE_DOT[m] ?? ""}`}
              />
              {t(`status.${m}`)}
            </span>
          ))}
        </p>
      </div>
      <dl className="mt-1.5 space-y-1 text-xs leading-relaxed">
        {[...groups.entries()].map(([provider, items]) => (
          <div key={provider} className="flex flex-wrap items-baseline gap-x-3">
            <dt className="font-semibold text-ink-700">{providerLabel(provider, lang)}</dt>
            <dd className="flex min-w-0 flex-wrap gap-x-3 gap-y-0.5">
              {items.map((s) => (
                <span key={s.key} className="inline-flex items-center gap-1">
                  <i
                    aria-hidden
                    className={`inline-block h-2 w-2 rounded-full ${MODE_DOT[s.mode] ?? ""}`}
                  />
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noreferrer"
                    className="-my-1 inline-block py-1 text-ink-800 underline-offset-2 hover:underline"
                    title={s.note ?? s.dataset}
                  >
                    {datasetLabel(s, lang)}
                    <span className="sr-only"> ({t(`status.${s.mode}`)})</span>
                  </a>
                </span>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function FixtureNotice({ sources }: { sources: SourceMeta[] }) {
  const t = useTranslations("common");
  if (!sources.some((s) => s?.mode === "fixture")) return null;
  return (
    <p className="pill-warn mt-2 rounded-lg px-2.5 py-1.5 text-xs">
      {t("fixtureNotice")}
    </p>
  );
}
