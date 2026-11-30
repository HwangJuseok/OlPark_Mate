import { isRealDate } from "@/lib/tools/args";
import { createHash, timingSafeEqual } from "node:crypto";
import { getLocale, getTranslations } from "next-intl/server";
import { cookies, headers } from "next/headers";
import { isLocked, recordFailure, recordSuccess } from "@/lib/auth/loginLimit";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import {
  MonthlyBars,
  OccupancyChart,
  PostEventChart,
} from "@/components/admin/AdminCharts";
import { Card } from "@/components/ui/Card";
import { LoginForm } from "@/components/admin/LoginForm";
import { LoadingShell } from "@/components/ui/LoadingShell";
import { PageTitle } from "@/components/ui/PageTitle";
import { SkLines } from "@/components/ui/Skeleton";
import { FixtureNotice, SourceBadge } from "@/components/ui/SourceBadge";
import { adapters } from "@/lib/data";
import type { InoutDay } from "@/lib/data/adapters/inout";
import { loadExitModel, modelSources } from "@/lib/model/load";
import { getDataQualityReport, opsForecast, OPS_RULE_DEFAULT } from "@/lib/tools/ops";
import { OpsAlerts } from "@/components/ops/OpsAlerts";
import type { Lang } from "@/lib/tools/types";
import { todayKST, weekday } from "@/lib/time";
import { navMeta } from "@/lib/meta";

export const generateMetadata = navMeta("admin");

export const dynamic = "force-dynamic";

const COOKIE = "olpark_admin";
/**
 * 비밀번호 = ADMIN_PASSWORD. 기본값(olpark2026)은 저장소에 공개돼 있으므로 **배포(Vercel)에서는 쓰지 않고**,
 * ADMIN_PASSWORD 가 없으면 로그인을 막는다. 기본값은 로컬 개발·스크린샷용으로만.
 */
const pw = (): string | null =>
  process.env.ADMIN_PASSWORD || (process.env.VERCEL ? null : "olpark2026");
const token = () => {
  const p = pw();
  return p
    ? createHash("sha256").update(`olpark:${p}`).digest("hex").slice(0, 32)
    : null;
};
const sha = (s: string) => createHash("sha256").update(s).digest();

async function login(form: FormData) {
  "use server";
  const p = pw();
  if (!p) redirect("/admin");
  // 실패 제한: 같은 IP 10분 안에 5번 틀리면 10분 잠금(lib/auth/loginLimit.ts)
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
  if (isLocked(ip)) redirect("/admin?e=2");
  if (timingSafeEqual(sha(String(form.get("password") ?? "")), sha(p))) {
    recordSuccess(ip);
    (await cookies()).set(COOKIE, token()!, {
      httpOnly: true,
      secure: !!process.env.VERCEL,
      sameSite: "lax",
      path: "/admin",
      maxAge: 60 * 60 * 8,
    });
    redirect("/admin");
  }
  const locked = recordFailure(ip);
  await new Promise((r) => setTimeout(r, 1000));
  redirect(locked ? "/admin?e=2" : "/admin?e=1");
}
async function logout() {
  "use server";
  (await cookies()).delete({ name: COOKIE, path: "/admin" });
  redirect("/admin");
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; e?: string; lead?: string; staff?: string }>;
}) {
  const t = await getTranslations("admin");
  const tn = await getTranslations("nav");
  const lang = (await getLocale()) as Lang;
  const sp = await searchParams;
  const tk = token();
  const authed = !!tk && (await cookies()).get(COOKIE)?.value === tk;

  if (!authed) {
    return (
      <>
        <PageTitle title={t("title")} />
        <Card>
          {!pw() ? (
            <p className="text-sm text-ink-800">{t("disabled")}</p>
          ) : (
            <>
              <p className="mb-1 text-sm text-ink-800">{t("about")}</p>
              <p className="muted mb-3 text-xs">{t("demoNote")}</p>
              <LoginForm action={login} />
            </>
          )}
          {sp.e && <p className="mt-2 text-sm text-bad">{t(sp.e === "2" ? "locked" : "wrong")}</p>}
        </Card>
      </>
    );
  }

  const date =
    sp.date && isRealDate(sp.date) ? sp.date : todayKST(); // 없는 날짜(2026-00-00)는 오늘로
  // 겹침 권고 규칙: 운영자가 이 화면에서 정한다(비우면 기본값 예시 — docs/ops-rules.md)
  const num = (v: string | undefined, lo: number, hi: number) => {
    const n = v === undefined || v === "" ? NaN : Number(v);
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : undefined;
  };
  const ruleOpts = { overflowLeadMin: num(sp.lead, 0, 360), extraStaffPerVenue: num(sp.staff, 0, 20) };

  // 입장 속도(F-04, D-082): 전에는 품질 리포트(46종 실제 호출 확인, 늘 약 8초)까지 모두 기다린 뒤 한꺼번에 그렸다 → 입장 뒤 8초 동안 빈 화면.
  // 지금은 머리(제목·나가기)를 바로 보내고 카드마다 따로 흘려보낸다(Suspense): 예보 약 1.6초(데워지면 바로), 추이·사후 리포트는 파일이라 바로,
  // 품질 리포트만 실제 확인이 끝날 때 채워진다. 운영자 응답은 캐시하지 않는다(force-dynamic 그대로) — 계산에 쓰는 공개 데이터의 어댑터 캐시만 쓴다
  return (
    <>
      <div className="flex items-center justify-between">
        <PageTitle title={t("title")} />
        <form action={logout}>
          <button className="-my-2 inline-flex min-h-11 items-center text-xs underline">{t("logout")}</button>
        </form>
      </div>
      <div className="space-y-3">
        <Suspense fallback={<CardWait title={t("forecast")} lines={9} />}>
          <ForecastCard date={date} ruleOpts={ruleOpts} lang={lang} />
        </Suspense>
        <Suspense fallback={<CardWait title={t("trends")} lines={6} />}>
          <TrendsCard lang={lang} />
        </Suspense>
        <Suspense fallback={<CardWait title={t("postReport")} lines={5} />}>
          <PostReportCard />
        </Suspense>
        <Suspense fallback={<QualityWait />}>
          <QualityCard lang={lang} />
        </Suspense>

        {/* 개발자 · MCP — 더보기 메뉴에서 옮겨 옴. 페이지(/developers)는 외부 개발자용 안내라 비밀번호 없이 열림 */}
        <Card title={tn("developers")} icon="code">
          <p className="text-sm text-ink-800">{t("devDesc")}</p>
          <Link
            href="/developers"
            className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-700 underline-offset-2 hover:underline"
          >
            {t("devOpen")} ›
          </Link>
        </Card>
      </div>
    </>
  );
}

/** 카드가 채워지기 전 자리(제목은 실제 제목 그대로, 본문은 스켈레톤) */
function CardWait({ title, lines }: { title: string; lines: number }) {
  return (
    <LoadingShell>
      <section className="card min-w-0 p-5">
        <h2 className="mb-3 text-base font-bold tracking-tight text-ink-900">{title}</h2>
        <SkLines n={lines} />
      </section>
    </LoadingShell>
  );
}

/** 품질 리포트는 실제 호출 확인(최대 약 8초)을 기다린다 — 그동안 무엇을 하는지 적는다 */
async function QualityWait() {
  const t = await getTranslations("admin");
  return (
    <Card title={t("quality")} icon="database">
      <div role="status" className="flex items-center gap-3 rounded-xl bg-ink-50 px-4 py-3">
        <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" aria-hidden />
        <span className="text-sm text-ink-800">{t("qualityChecking")}</span>
      </div>
    </Card>
  );
}

/** 1. 행사일 수요 예보 */
async function ForecastCard({ date, ruleOpts, lang }: { date: string; ruleOpts: { overflowLeadMin?: number; extraStaffPerVenue?: number }; lang: Lang }) {
  const t = await getTranslations("admin");
  const tc = await getTranslations("common");
  const [fc, model] = await Promise.all([opsForecast(date, lang, ruleOpts), loadExitModel()]);
  const f = fc.data;
  const examples = (model?.postEvents ?? []).map((p) => p.date);
  const field = "h-11 w-full rounded-lg border border-[var(--line)] bg-[var(--card)] px-3 text-sm text-ink-900";
  const chip = (d: string) => (
    <li key={d}>
      <Link
        href={`/admin?date=${d}`}
        aria-current={d === date ? "true" : undefined}
        className={`chip tap min-h-8 px-3 text-xs ${d === date ? "chip-on" : "text-ink-800 hover:bg-ink-50"}`}
      >
        {d}
      </Link>
    </li>
  );
  return (
    <Card title={t("forecast")} icon="parking">
      {/* 입력: 라벨과 입력을 짝지어 한 칸씩 — 넓은 화면 3칸 + 버튼, 좁은 화면 세로(F-05) */}
      <form className="grid gap-3 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
        <div>
          <label htmlFor="d" className="mb-1 block text-xs font-semibold text-ink-800">
            {t("dateLabel")}
          </label>
          <input id="d" type="date" name="date" defaultValue={date} className={field} />
        </div>
        <div>
          <label htmlFor="lead" className="mb-1 block text-xs font-semibold text-ink-800">
            {t("leadLabel")}
          </label>
          <input id="lead" type="number" name="lead" min={0} max={360} step={10} defaultValue={ruleOpts.overflowLeadMin ?? OPS_RULE_DEFAULT.overflowLeadMin} className={field} />
        </div>
        <div>
          <label htmlFor="staff" className="mb-1 block text-xs font-semibold text-ink-800">
            {t("staffLabel")}
          </label>
          <input id="staff" type="number" name="staff" min={0} max={20} defaultValue={ruleOpts.extraStaffPerVenue ?? OPS_RULE_DEFAULT.extraStaffPerVenue} className={field} />
        </div>
        <button className="btn-primary h-11 rounded-lg px-5 text-sm">{t("showForecast")}</button>
      </form>

      {/* 예시 날짜: 칩 5개 + 나머지는 접어 둔다 */}
      {examples.length > 0 && (
        <div className="mt-3">
          <p className="muted mb-1 text-xs">{t("examples")}</p>
          <ul className="flex flex-wrap gap-1.5">{examples.slice(0, 5).map(chip)}</ul>
          {examples.length > 5 && (
            <details className="mt-1">
              <summary className="tap inline-flex min-h-8 cursor-pointer items-center text-xs font-semibold text-brand-700">{t("examplesMore", { n: examples.length - 5 })}</summary>
              <ul className="mt-1 flex flex-wrap gap-1.5">{examples.slice(5).map(chip)}</ul>
            </details>
          )}
        </div>
      )}

      {/* 그날 공연: 공연별 목록(공연명 · 공연장 · 시작 시각) + 규모·요일 유형은 그 언어 표기로 */}
      <div className="mt-4 rounded-xl bg-ink-50 p-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <p className="text-sm font-bold text-ink-900">{f.events.length ? t("showsOn", { date: f.date, n: f.events.length }) : `${f.date} · ${t("noEvent")}`}</p>
          <span className="chip !py-0 text-2xs">
            {t("eventScale")}: {t(`scale.${f.scale}`)}
          </span>
          <span className="chip !py-0 text-2xs">{tc(f.dayType)}</span>
        </div>
        {f.events.length > 0 && (
          <ul className="mt-2 divide-y divide-[var(--line)]">
            {f.events.map((e, i) => (
              <li key={i} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-1.5 text-sm">
                <span className="min-w-0 font-semibold text-ink-900">{e.title}</span>
                <span className="muted min-w-0 text-xs">
                  {e.venueName ?? t("venueUnknown")} · {e.start ?? t("startUnknown")} · {t(`scale.${e.scale}`)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <OpsAlerts f={f} lang={lang} />
      <p className="mt-2 text-xs font-semibold">{t("occupancyNote")}</p>
      <div className="my-2 grid grid-cols-2 gap-2 text-center">
        <div className="rounded-xl bg-ink-50 p-2">
          <p className="muted text-xs">{t("fullAt")}</p>
          <p className="text-xl font-bold">{f.fullAt ?? "—"}</p>
        </div>
        <div className="rounded-xl bg-brand-50 p-2">
          <p className="muted text-xs">{t("overflow")}</p>
          <p className="text-xl font-bold text-brand-600">{f.overflowAt ?? t("notNeeded")}</p>
        </div>
      </div>
      <p className="text-xs font-semibold">{t("occupancy")}</p>
      <OccupancyChart occ={f.occupancy} cap={f.capacityEst} label={t("occupancy")} />
      <p className="mt-2 text-xs font-semibold">{t("staffing")}</p>
      <ul className="text-sm">
        {f.staffing.length ? (
          f.staffing.map((s, i) => (
            <li key={i}>
              • {s.from}~{s.to} · {t("staffN", { n: s.staff })} · {s.reason}
            </li>
          ))
        ) : (
          <li className="muted">—</li>
        )}
      </ul>
      <p className="mt-2 text-xs font-semibold">{t("zones")}</p>
      <div className="grid grid-cols-3 gap-1 text-xs sm:grid-cols-4">
        {f.zones.map((z) => (
          <div key={z.zone} className={`rounded-lg border p-1.5 ${z.near ? "border-brand-500" : "border-[var(--line)]"}`}>
            <b>{z.zone}</b> {z.near && <span className="text-brand-600">· {t("nearVenue")}</span>}
            <div className="muted">{z.fullFromHour !== null ? t("hourFrom", { h: z.fullFromHour }) : t("neverFull")}</div>
          </div>
        ))}
      </div>
      <SourceBadge sources={fc.sources} />
      {f.basis === "synthetic" && <p className="mt-2 rounded-lg bg-brand-50 px-2 py-1 text-xs text-brand-600">{t("synthetic")}</p>}
    </Card>
  );
}

/** 2. 운영현황 추이 — 저장 파일·캐시된 공개 데이터라 바로 그려진다 */
async function TrendsCard({ lang }: { lang: Lang }) {
  const t = await getTranslations("admin");
  const [ops, inout, mp, lk] = await Promise.all([adapters.operations.load(), adapters.inout.load(), adapters.monthlyParking.load(), adapters.linked.load()]);
  const mpRows = (mp.items as { year: number; month: number; place: string; cars: number }[]).filter((r) => r.place.includes("올림픽"));
  const parkMonths = mpRows.map((r) => ({ x: `${String(r.year).slice(2)}.${String(r.month).padStart(2, "0")}`, v: r.cars }));
  const lkRows = (lk.items as { hour: number; parked: number | null; date: string; suspect?: boolean }[]).filter((r) => !r.suspect);
  const hourly = Array.from({ length: 24 }, (_, h) => {
    const v = lkRows.filter((r) => r.hour === h && r.parked !== null).map((r) => r.parked!);
    return { x: `${h}`, v: v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : 0 };
  });
  const months = ops.items
    .filter((o) => o.site === "올림픽공원" && o.visitors)
    .slice(-24)
    .map((o) => ({ x: `${String(o.year).slice(2)}.${String(o.month).padStart(2, "0")}`, v: o.visitors! }));
  const days = inout.items as InoutDay[];
  // 요일 이름은 화면 언어로(일요일부터)
  const wdNames = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(lang, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2026, 10, 1 + i))));
  const byWd = wdNames.map((x, i) => {
    const ds = days.filter((d) => weekday(d.date) === i);
    return { x, v: ds.length ? Math.round(ds.reduce((s, d) => s + d.exits, 0) / ds.length) : 0 };
  });
  return (
    <Card title={t("trends")} icon="people">
      <p className="text-xs font-semibold">{t("monthlyParking")}</p>
      <MonthlyBars data={parkMonths} label={t("monthlyParking")} />
      <SourceBadge sources={[mp.source]} />
      <p className="mt-3 text-xs font-semibold">{t("hourlyParked")}</p>
      <MonthlyBars data={hourly} label={t("hourlyParked")} />
      <p className="muted text-2xs">{t("visitorsEstimated")}</p>
      <SourceBadge sources={[lk.source]} />
      <p className="mt-3 text-xs font-semibold">{t("visitors")}</p>
      <MonthlyBars data={months} label={t("visitors")} />
      <SourceBadge sources={[ops.source]} />
      <FixtureNotice sources={[ops.source]} />
      <p className="mt-3 text-xs font-semibold">{t("weekdayExits")}</p>
      <MonthlyBars data={byWd} label={t("weekdayExits")} />
      <SourceBadge sources={[inout.source]} />
    </Card>
  );
}

/** 3. 사후 리포트(예측 vs 실제) */
async function PostReportCard() {
  const t = await getTranslations("admin");
  const model = await loadExitModel();
  if (!model) return null;
  return (
    <Card title={t("postReport")} icon="car">
      <p className="muted mb-2 text-xs">{t("postSummary", { holdout: model.validation.holdout, mae: model.validation.maeExitsPer10min, base: model.validation.baselineMae, clear: model.validation.maeClearMin })}</p>
      <div className="space-y-4">
        {model.postEvents.map((p) => (
          <div key={p.date}>
            <p className="text-sm font-semibold">
              {p.date} · {p.title.slice(0, 60)}
            </p>
            <p className="muted text-xs">
              {t("end", { t: p.estEnd })} ({p.endMethod === "surge" ? t("endBySurge") : p.endMethod}) · {t(`scale.${p.scale}`)} · {t("mae", { n: p.mae })}
            </p>
            <PostEventChart actual={p.actual} predicted={p.predicted} labels={{ actual: t("actual"), predicted: t("predicted") }} />
          </div>
        ))}
      </div>
      <SourceBadge sources={modelSources(model)} />
    </Card>
  );
}

/** 4. 데이터 품질 리포트 — 데이터마다 실제 호출로 연결 상태를 확인한다(최대 약 8초) */
async function QualityCard({ lang }: { lang: Lang }) {
  const t = await getTranslations("admin");
  const quality = await getDataQualityReport.run({ lang });
  const q = quality.data as {
    rows: {
      key: string;
      tier: string;
      name: string;
      mode: string;
      count: number | null;
      countNote?: string;
      modified?: string;
      lagDays: number | null;
      stale: boolean;
      liveError?: string;
      latencyMs?: number;
      issues: string[];
    }[];
    missingExit: { records: number; excludedMissingExit: number; share: number; basis: string } | null;
  };
  const MODE: Record<string, string> = { live: "text-ok", file: "text-ink-700", fixture: "text-brand-600", none: "text-bad" };
  return (
    <Card title={t("quality")} icon="database">
      <p className="mb-2 text-sm">{quality.summary}</p>
      {q.missingExit && <p className="mb-2 text-xs">{t("missingExit", { n: q.missingExit.excludedMissingExit.toLocaleString(), p: q.missingExit.share })}</p>}
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t("quality")}>
        <table className="w-full min-w-[560px] text-left text-xs">
          <thead className="muted">
            <tr>
              <th className="py-1">{t("dataset")}</th>
              <th>{t("mode")}</th>
              <th>n</th>
              <th>{t("lag")}</th>
              <th>{t("apiStatus")}</th>
              <th>{t("issues")}</th>
            </tr>
          </thead>
          <tbody>
            {q.rows.map((r) => (
              <tr key={r.key} className="border-t border-[var(--line)] align-top">
                <td className="py-1">
                  {r.tier} · {r.name}
                </td>
                <td className={`font-semibold ${MODE[r.mode] ?? ""}`}>{r.mode}</td>
                <td>{r.countNote ?? r.count ?? ""}</td>
                <td className={r.stale ? "font-semibold text-bad" : ""}>
                  {r.lagDays ?? ""}
                  {r.stale ? ` (${t("stale")})` : ""}
                </td>
                <td className="muted">{r.liveError ? `⚠ ${r.liveError}` : r.latencyMs ? `${r.latencyMs}ms` : ""}</td>
                <td className="muted">{r.issues.join(" / ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
