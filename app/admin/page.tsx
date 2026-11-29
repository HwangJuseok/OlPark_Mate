import { createHash, timingSafeEqual } from "node:crypto";
import { getLocale, getTranslations } from "next-intl/server";
import { cookies, headers } from "next/headers";
import { isLocked, recordFailure, recordSuccess } from "@/lib/auth/loginLimit";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  MonthlyBars,
  OccupancyChart,
  PostEventChart,
} from "@/components/admin/AdminCharts";
import { Card } from "@/components/ui/Card";
import { PageTitle } from "@/components/ui/PageTitle";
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
            <form action={login} className="flex gap-2">
              <label htmlFor="pw" className="sr-only">
                {t("password")}
              </label>
              <input
                id="pw"
                name="password"
                type="password"
                placeholder={t("password")}
                className="min-w-0 flex-1 rounded-lg border border-[var(--line)] px-3 py-2"
                autoComplete="current-password"
              />
              <button className="btn-primary rounded-lg px-4">
                {t("login")}
              </button>
            </form>
          )}
          {sp.e && <p className="mt-2 text-sm text-bad">{t(sp.e === "2" ? "locked" : "wrong")}</p>}
        </Card>
      </>
    );
  }

  const model = await loadExitModel();
  const date =
    sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : todayKST();
  // 겹침 권고 규칙: 운영자가 이 화면에서 정한다(비우면 기본값 예시 — docs/ops-rules.md)
  const num = (v: string | undefined, lo: number, hi: number) => {
    const n = v === undefined || v === "" ? NaN : Number(v);
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : undefined;
  };
  const ruleOpts = { overflowLeadMin: num(sp.lead, 0, 360), extraStaffPerVenue: num(sp.staff, 0, 20) };
  const [fc, ops, inout, quality, mp, lk] = await Promise.all([
    opsForecast(date, lang, ruleOpts),
    adapters.operations.load(),
    adapters.inout.load(),
    getDataQualityReport.run({ lang }),
    adapters.monthlyParking.load(),
    adapters.linked.load(),
  ]);
  const f = fc.data;
  const q = quality.data as Awaited<
    ReturnType<typeof getDataQualityReport.run>
  >["data"] & {
    rows: {
      key: string;
      tier: string;
      name: string;
      mode: string;
      count: number | null;
      modified?: string;
      lagDays: number | null;
      stale: boolean;
      liveError?: string;
      latencyMs?: number;
      issues: string[];
    }[];
    missingExit: {
      records: number;
      excludedMissingExit: number;
      share: number;
      basis: string;
    } | null;
  };
  const mpRows = (
    mp.items as { year: number; month: number; place: string; cars: number }[]
  ).filter((r) => r.place.includes("올림픽"));
  const parkMonths = mpRows.map((r) => ({
    x: `${String(r.year).slice(2)}.${String(r.month).padStart(2, "0")}`,
    v: r.cars,
  }));
  const lkRows = (
    lk.items as {
      hour: number;
      parked: number | null;
      date: string;
      suspect?: boolean;
    }[]
  ).filter((r) => !r.suspect);
  const hourly = Array.from({ length: 24 }, (_, h) => {
    const v = lkRows
      .filter((r) => r.hour === h && r.parked !== null)
      .map((r) => r.parked!);
    return {
      x: `${h}`,
      v: v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : 0,
    };
  });
  const months = ops.items
    .filter((o) => o.site === "올림픽공원" && o.visitors)
    .slice(-24)
    .map((o) => ({
      x: `${String(o.year).slice(2)}.${String(o.month).padStart(2, "0")}`,
      v: o.visitors!,
    }));
  const days = inout.items as InoutDay[];
  const wdNames =
    lang === "ko"
      ? ["일", "월", "화", "수", "목", "금", "토"]
      : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const byWd = wdNames.map((x, i) => {
    const ds = days.filter((d) => weekday(d.date) === i);
    return {
      x,
      v: ds.length
        ? Math.round(ds.reduce((s, d) => s + d.exits, 0) / ds.length)
        : 0,
    };
  });
  const examples = (model?.postEvents ?? []).map((p) => p.date);
  const MODE: Record<string, string> = {
    live: "text-ok",
    file: "text-ink-700",
    fixture: "text-brand-600",
    none: "text-bad",
  };

  return (
    <>
      <div className="flex items-center justify-between">
        <PageTitle title={t("title")} />
        <form action={logout}>
          <button className="text-xs underline">{t("logout")}</button>
        </form>
      </div>
      <div className="space-y-3">
        {/* 1. 행사일 수요 예보 */}
        <Card title={t("forecast")} icon="parking">
          <form className="mb-2 flex flex-wrap items-center gap-2 text-sm">
            <label htmlFor="d" className="text-xs font-semibold">
              {t("dateLabel")}
            </label>
            <input
              id="d"
              type="date"
              name="date"
              defaultValue={date}
              className="rounded-lg border border-[var(--line)] px-2 py-1"
            />
            <label htmlFor="lead" className="text-xs">
              {{ ko: "임시주차장 개방(시작 전 분)", en: "Overflow lot opens (min before start)", ja: "臨時駐車場開放(開演前・分)", zh: "临时停车场开放(开演前分钟)" }[lang]}
            </label>
            <input
              id="lead"
              type="number"
              name="lead"
              min={0}
              max={360}
              step={10}
              defaultValue={ruleOpts.overflowLeadMin ?? OPS_RULE_DEFAULT.overflowLeadMin}
              className="w-20 rounded-lg border border-[var(--line)] px-2 py-1"
            />
            <label htmlFor="staff" className="text-xs">
              {{ ko: "겹친 공연장당 안내 인력(명)", en: "Staff per extra venue", ja: "重複会場ごとの案内(名)", zh: "每个重叠场馆引导人员" }[lang]}
            </label>
            <input
              id="staff"
              type="number"
              name="staff"
              min={0}
              max={20}
              defaultValue={ruleOpts.extraStaffPerVenue ?? OPS_RULE_DEFAULT.extraStaffPerVenue}
              className="w-16 rounded-lg border border-[var(--line)] px-2 py-1"
            />
            <button className="btn-primary rounded-lg px-3 py-1">OK</button>
          </form>
          {examples.length > 0 && (
            <p className="mb-2 text-xs">
              {t("examples")}:{" "}
              {examples.map((d) => (
                <Link
                  key={d}
                  href={`/admin?date=${d}`}
                  className="mr-2 text-brand-600 underline"
                >
                  {d}
                </Link>
              ))}
            </p>
          )}
          <p className="text-sm">
            {f.events.length
              ? f.events
                  .map((e) => e.title)
                  .join(" / ")
                  .slice(0, 140)
              : t("noEvent")}{" "}
            · <b>{f.scale}</b> · {f.dayType}
          </p>
          <OpsAlerts f={f} lang={lang} />
          <p className="mt-2 text-xs font-semibold">
            {{ ko: "[점유 모델 기준] 같은 규모·요일 행사일의 시간대별 점유 곡선 — 공연 겹침은 따로 반영하지 않아요", en: "[Occupancy model] hourly occupancy curve of similar event days — does not account for overlapping shows", ja: "[占有モデル基準] 同規模・曜日の時間帯別占有曲線(公演の重複は反映しない)", zh: "[占用模型] 同规模·星期活动日的分时占用曲线(不考虑演出重叠)" }[lang]}
          </p>
          <div className="my-2 grid grid-cols-2 gap-2 text-center">
            <div className="rounded-xl bg-ink-50 p-2">
              <p className="muted text-xs">{t("fullAt")}</p>
              <p className="text-xl font-bold">{f.fullAt ?? "—"}</p>
            </div>
            <div className="rounded-xl bg-brand-50 p-2">
              <p className="muted text-xs">{t("overflow")}</p>
              <p className="text-xl font-bold text-brand-600">
                {f.overflowAt ?? { ko: "불필요", en: "Not needed", ja: "不要", zh: "不需要" }[lang]}
              </p>
            </div>
          </div>
          <p className="text-xs font-semibold">{t("occupancy")}</p>
          <OccupancyChart
            occ={f.occupancy}
            cap={f.capacityEst}
            label={t("occupancy")}
          />
          <p className="mt-2 text-xs font-semibold">{t("staffing")}</p>
          <ul className="text-sm">
            {f.staffing.length ? (
              f.staffing.map((s, i) => (
                <li key={i}>
                  • {s.from}~{s.to} · {s.staff}
                  {lang === "ko" ? "명" : " staff"} · {s.reason}
                </li>
              ))
            ) : (
              <li className="muted">—</li>
            )}
          </ul>
          <p className="mt-2 text-xs font-semibold">{t("zones")}</p>
          <div className="grid grid-cols-3 gap-1 text-xs sm:grid-cols-4">
            {f.zones.map((z) => (
              <div
                key={z.zone}
                className={`rounded-lg border p-1.5 ${z.near ? "border-brand-500" : "border-[var(--line)]"}`}
              >
                <b>{z.zone}</b>{" "}
                {z.near && (
                  <span className="text-brand-600">· {t("nearVenue")}</span>
                )}
                <div className="muted">
                  {z.fullFromHour !== null
                    ? t("hourFrom", { h: z.fullFromHour })
                    : t("neverFull")}
                </div>
              </div>
            ))}
          </div>
          <SourceBadge sources={fc.sources} />
          {f.basis === "synthetic" && (
            <p className="mt-2 rounded-lg bg-brand-50 px-2 py-1 text-xs text-brand-600">
              시연용 합성 데이터 기반 · synthetic demo data
            </p>
          )}
        </Card>

        {/* 2. 운영현황 추이 */}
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

        {/* 3. 사후 리포트 */}
        {model && (
          <Card title={t("postReport")} icon="car">
            <p className="muted mb-2 text-xs">
              {model.validation.holdout} · MAE{" "}
              {model.validation.maeExitsPer10min} (baseline{" "}
              {model.validation.baselineMae}) · clear-time MAE{" "}
              {model.validation.maeClearMin}′
            </p>
            <div className="space-y-4">
              {model.postEvents.map((p) => (
                <div key={p.date}>
                  <p className="text-sm font-semibold">
                    {p.date} · {p.title.slice(0, 60)}
                  </p>
                  <p className="muted text-xs">
                    {t("end", { t: p.estEnd })} ({p.endMethod}) · {p.scale} ·{" "}
                    {t("mae", { n: p.mae })}
                  </p>
                  <PostEventChart
                    actual={p.actual}
                    predicted={p.predicted}
                    labels={{ actual: t("actual"), predicted: t("predicted") }}
                  />
                </div>
              ))}
            </div>
            <SourceBadge sources={modelSources(model)} />
          </Card>
        )}

        {/* 4. 데이터 품질 리포트 */}
        <Card title={t("quality")} icon="database">
          <p className="mb-2 text-sm">{quality.summary}</p>
          {q.missingExit && (
            <p className="mb-2 text-xs">
              {t("missingExit", {
                n: q.missingExit.excludedMissingExit.toLocaleString(),
                p: q.missingExit.share,
              })}
            </p>
          )}
          <div
            className="overflow-x-auto"
            tabIndex={0}
            role="region"
            aria-label="table"
          >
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
                  <tr
                    key={r.key}
                    className="border-t border-[var(--line)] align-top"
                  >
                    <td className="py-1">
                      {r.tier} · {r.name}
                    </td>
                    <td className={`font-semibold ${MODE[r.mode] ?? ""}`}>
                      {r.mode}
                    </td>
                    <td>{r.count ?? ""}</td>
                    <td className={r.stale ? "font-semibold text-bad" : ""}>
                      {r.lagDays ?? ""}
                      {r.stale ? ` (${t("stale")})` : ""}
                    </td>
                    <td className="muted">
                      {r.liveError
                        ? `⚠ ${r.liveError}`
                        : r.latencyMs
                          ? `${r.latencyMs}ms`
                          : ""}
                    </td>
                    <td className="muted">{r.issues.join(" / ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* 5. 개발자 · MCP — 더보기 메뉴에서 옮겨 옴. 페이지(/developers)는 외부 개발자용 안내라 비밀번호 없이 열림 */}
        <Card title={tn("developers")} icon="code">
          <p className="text-sm text-ink-800">{t("devDesc")}</p>
          <Link
            href="/developers"
            className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 underline-offset-2 hover:underline"
          >
            {t("devOpen")} ›
          </Link>
        </Card>
      </div>
    </>
  );
}
