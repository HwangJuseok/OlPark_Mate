"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { SourceMeta } from "@/lib/data/types";

/**
 * 출처 모아보기 (D-020)
 * 카드·답변마다 붙던 출처 배지를 화면에서 빼고, 이 페이지에 쓰인 출처를 맨 아래 '데이터 출처' 한 곳에 모아 보여 준다.
 * <SourceBadge> 는 화면에 아무것도 그리지 않고 출처만 등록한다(기존 사용처 그대로 유지). 샘플 데이터 안내(FixtureNotice)는 카드 안에 그대로 둔다.
 */
type Registry = { add: (id: string, s: SourceMeta[]) => void; remove: (id: string) => void };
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
    []
  );
  const list = useMemo(() => {
    const byKey = new Map<string, SourceMeta>();
    for (const arr of map.values()) for (const s of arr) if (s && !byKey.has(s.key)) byKey.set(s.key, s);
    return [...byKey.values()];
  }, [map]);
  return (
    <Ctx.Provider value={reg}>
      <ListCtx.Provider value={list}>{children}</ListCtx.Provider>
    </Ctx.Provider>
  );
}

let seq = 0;
export function SourceBadge({ sources }: { sources: SourceMeta[]; className?: string }) {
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

const MODE_PILL: Record<string, string> = { live: "pill-ok", file: "bg-ink-50 text-ink-700", fixture: "pill-warn" };

/** 페이지 맨 아래 출처 목록 */
export function PageSources() {
  const t = useTranslations("common");
  const list = useContext(ListCtx);
  const path = usePathname();
  if (!list.length) return null;
  // 제공기관별로 묶기
  const groups = new Map<string, SourceMeta[]>();
  for (const s of list) (groups.get(s.provider) ?? groups.set(s.provider, []).get(s.provider)!).push(s);
  return (
    <section key={path} aria-labelledby="page-sources" className="card mt-6 p-4">
      <h2 id="page-sources" className="text-[15px] font-bold text-ink-900">
        {t("sourcesTitle")}
      </h2>
      <p className="muted mt-0.5 text-xs">{t("sourcesIntro")}</p>
      <div className="mt-3 grid gap-x-8 gap-y-3 md:grid-cols-2 lg:grid-cols-3">
        {[...groups.entries()].map(([provider, items]) => (
          <div key={provider}>
            <p className="text-xs font-semibold text-ink-700">{provider}</p>
            <ul className="mt-1 space-y-1">
              {items.map((s) => (
                <li key={s.key} className="flex items-center justify-between gap-2 text-[13px]">
                  <a href={s.url} target="_blank" rel="noreferrer" className="min-w-0 truncate text-ink-800 underline-offset-2 hover:underline" title={s.note ?? s.dataset}>
                    {s.dataset}
                  </a>
                  <span className={`pill shrink-0 !py-0 !text-[11px] ${MODE_PILL[s.mode] ?? ""}`}>{t(`status.${s.mode}`)}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

export function FixtureNotice({ sources }: { sources: SourceMeta[] }) {
  const t = useTranslations("common");
  if (!sources.some((s) => s?.mode === "fixture")) return null;
  return <p className="pill-warn mt-2 rounded-lg px-2.5 py-1.5 text-xs">{t("fixtureNotice")}</p>;
}
