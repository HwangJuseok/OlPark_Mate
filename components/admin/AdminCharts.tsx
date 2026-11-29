"use client";

import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

// 검증된 2색(light, 전 항목 PASS) — 1계열은 네이비, 비교 계열은 오렌지
const C1 = "var(--brand-500)";
const C2 = "var(--warn)";
const AX = { fontSize: 11, fill: "var(--muted)" };

function Legend({ items }: { items: { label: string; color: string; dashed?: boolean }[] }) {
  if (items.length < 2) return null;
  return (
    <div className="mb-1 flex gap-3 text-xs">
      {items.map((i) => (
        <span key={i.label} className="flex items-center gap-1">
          <i className={`inline-block w-4 ${i.dashed ? "border-t-2 border-dashed" : "h-0.5"}`} style={{ background: i.dashed ? undefined : i.color, borderColor: i.color }} />
          {i.label}
        </span>
      ))}
    </div>
  );
}

export function OccupancyChart({ occ, cap, label }: { occ: number[]; cap: number; label: string }) {
  const data = occ.map((v, h) => ({ h, v }));
  return (
    <div className="h-48" role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 8, left: -8, bottom: 0 }}>
          <CartesianGrid stroke="var(--line)" strokeOpacity={0.25} vertical={false} />
          <XAxis dataKey="h" tick={AX} tickLine={false} unit="h" interval={2} />
          <YAxis tick={AX} tickLine={false} axisLine={false} />
          <Tooltip formatter={(v) => [`${Number(v).toLocaleString()}`, label]} labelFormatter={(h) => `${h}:00`} contentStyle={{ fontSize: 12, borderRadius: 8, background: "var(--card)", border: "1px solid var(--line)", color: "var(--fg)" }} />
          <ReferenceLine y={cap} stroke="var(--bad)" strokeDasharray="4 3" label={{ value: `max≈${cap.toLocaleString()}`, fontSize: 10, fill: "var(--muted)", position: "insideTopLeft" }} />
          <Line dataKey="v" stroke={C1} strokeWidth={2} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MonthlyBars({ data, label }: { data: { x: string; v: number }[]; label: string }) {
  return (
    <div className="h-44" role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -4, bottom: 0 }} barCategoryGap={2}>
          <CartesianGrid stroke="var(--line)" strokeOpacity={0.25} vertical={false} />
          <XAxis dataKey="x" tick={AX} tickLine={false} interval="preserveStartEnd" />
          <YAxis tick={AX} tickLine={false} axisLine={false} tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)} />
          <Tooltip formatter={(v) => [Number(v).toLocaleString(), label]} contentStyle={{ fontSize: 12, borderRadius: 8, background: "var(--card)", border: "1px solid var(--line)", color: "var(--fg)" }} cursor={{ fill: "rgba(139,149,161,0.15)" }} />
          <Bar dataKey="v" fill={C1} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PostEventChart({ actual, predicted, labels }: { actual: number[]; predicted: number[]; labels: { actual: string; predicted: string } }) {
  const data = actual.map((a, k) => ({ m: k * 10, a, p: predicted[k] }));
  return (
    <div>
      <Legend items={[{ label: labels.actual, color: C1 }, { label: labels.predicted, color: C2, dashed: true }]} />
      <div className="h-40" role="img" aria-label={`${labels.actual} vs ${labels.predicted}`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 6, right: 8, left: -12, bottom: 0 }}>
            <CartesianGrid stroke="var(--line)" strokeOpacity={0.25} vertical={false} />
            <XAxis dataKey="m" tick={AX} tickLine={false} unit="′" />
            <YAxis tick={AX} tickLine={false} axisLine={false} />
            <Tooltip formatter={(v, n) => [v, n === "a" ? labels.actual : labels.predicted]} labelFormatter={(m) => `+${m}′`} contentStyle={{ fontSize: 12, borderRadius: 8, background: "var(--card)", border: "1px solid var(--line)", color: "var(--fg)" }} />
            <Line dataKey="a" stroke={C1} strokeWidth={2} dot={{ r: 2 }} isAnimationActive={false} />
            <Line dataKey="p" stroke={C2} strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
