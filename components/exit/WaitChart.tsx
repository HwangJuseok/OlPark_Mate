"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

// 검증된 팔레트 (dataviz validate_palette: light 모드 전 항목 PASS) — p50 네이비, p90 오렌지
export const SERIES = { p50: "var(--brand-500)", p90: "var(--warn)" };

export function WaitChart({ minutes, p50, p90, highlight }: { minutes: number[]; p50: number[]; p90: number[]; highlight?: number }) {
  const t = useTranslations("exit");
  const tc = useTranslations("common");
  const [table, setTable] = useState(false);
  const data = minutes.map((m, i) => ({ m, p50: p50[i], p90: p90[i] })).filter((d) => d.m >= 10);
  const last = data.at(-1);
  return (
    <div>
      <div className="mb-1 flex flex-wrap items-center gap-3 text-xs">
        <span className="flex items-center gap-1">
          <i className="inline-block h-0.5 w-4" style={{ background: SERIES.p50 }} /> {t("p50")}
        </span>
        <span className="flex items-center gap-1">
          <i className="inline-block h-0.5 w-4 border-t-2 border-dashed" style={{ borderColor: SERIES.p90 }} /> {t("p90")}
        </span>
        <button type="button" onClick={() => setTable(!table)} className="ml-auto text-ink-600 underline" aria-pressed={table}>
          {t("table")}
        </button>
      </div>
      {table ? (
        <table className="w-full text-center text-xs">
          <thead>
            <tr className="muted">
              <th className="py-1">{t("minute")}</th>
              <th>{t("p50")}</th>
              <th>{t("p90")}</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.m} className={`border-t border-[var(--line)] ${d.m === highlight ? "font-bold" : ""}`}>
                <td className="py-1">{d.m}</td>
                <td>{d.p50}</td>
                <td>{d.p90}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="h-56 w-full" role="img" aria-label={t("chartTitle")}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 12, right: 12, bottom: 16, left: -8 }}>
              <CartesianGrid stroke="var(--line)" strokeOpacity={0.25} vertical={false} />
              <XAxis dataKey="m" tick={{ fontSize: 11, fill: "var(--muted)" }} tickLine={false} axisLine={{ stroke: "var(--line)" }} unit="′" label={{ value: t("axisX"), position: "insideBottom", offset: -10, fontSize: 11, fill: "var(--muted)" }} />
              <YAxis tick={{ fontSize: 11, fill: "var(--muted)" }} tickLine={false} axisLine={false} allowDecimals={false} label={{ value: t("axisY"), angle: -90, position: "insideLeft", offset: 14, fontSize: 11, fill: "var(--muted)" }} />
              <Tooltip
                formatter={(v, name) => [tc("minutes", { n: String(v) }), name === "p50" ? t("p50") : t("p90")]}
                labelFormatter={(m) => t("minutesAfter", { n: String(m) })}
                contentStyle={{ fontSize: 12, borderRadius: 8, background: "var(--card)", border: "1px solid var(--line)", color: "var(--fg)" }}
              />
              {highlight !== undefined && <ReferenceLine x={highlight} stroke="var(--line)" strokeDasharray="3 3" label={{ value: t("exitArrive"), position: "insideTopRight", fontSize: 10, fill: "var(--muted)" }} />}
              <Line type="monotone" dataKey="p90" stroke={SERIES.p90} strokeWidth={2} strokeDasharray="5 4" dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
              <Line type="monotone" dataKey="p50" stroke={SERIES.p50} strokeWidth={2} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
      {last && <p className="sr-only">{`${t("p50")} ${data.map((d) => `${d.m}:${d.p50}`).join(", ")}`}</p>}
    </div>
  );
}
