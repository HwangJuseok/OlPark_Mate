import { getLocale, getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { Suspense } from "react";
import { Card } from "@/components/ui/Card";
import { PageTitle } from "@/components/ui/PageTitle";
import { datasetStatuses } from "@/lib/data/status";
import { toolJsonSchemas } from "@/lib/tools";
import { navMeta } from "@/lib/meta";
import { providerLabel } from "@/lib/data/sourceLabel";
import type { Lang } from "@/lib/tools/types";

export const generateMetadata = navMeta("developers");

export const dynamic = "force-dynamic";

const MODE_CLS: Record<string, string> = {
  live: "bg-[var(--ok-bg)] text-ok",
  file: "bg-ink-50 text-ink-700",
  fixture: "bg-brand-50 text-brand-600",
  none: "bg-[var(--bad-bg)] text-bad",
};

function Code({ children }: { children: string }) {
  return (
    <pre
      tabIndex={0}
      className="mt-1 overflow-x-auto code-block rounded-lg p-3 text-xs leading-relaxed"
    >
      {children}
    </pre>
  );
}

export default async function DevelopersPage() {
  const t = await getTranslations("developers");
  const lang = await getLocale();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto =
    h.get("x-forwarded-proto") ??
    (host.startsWith("localhost") ? "http" : "https");
  const endpoint = `${proto}://${host}/api/mcp`;
  const tools = toolJsonSchemas();

  return (
    <>
      <PageTitle title={t("title")} intro={t("intro")} />
      <div className="space-y-3">
        <Card title={t("endpoint")} icon="code">
          <Code>{endpoint}</Code>
          <p className="muted mt-1 text-xs">
            Streamable HTTP · stateless · JSON response · read-only tools · CORS
            *
          </p>
        </Card>

        <Card title={t("setup")} icon="info">
          <p className="text-sm font-semibold">Claude Code</p>
          <Code>{`claude mcp add --transport http olpark ${endpoint}`}</Code>
          <p className="mt-3 text-sm font-semibold">
            Claude Desktop (claude_desktop_config.json)
          </p>
          <Code>
            {JSON.stringify(
              {
                mcpServers: {
                  olpark: {
                    command: "npx",
                    args: ["-y", "mcp-remote", endpoint],
                  },
                },
              },
              null,
              2,
            )}
          </Code>
          <p className="mt-3 text-sm font-semibold">{t("otherClients")}</p>
          <p className="muted text-xs">
            {lang === "ko"
              ? "커넥터(원격 MCP 서버) 추가 화면에 위 URL을 입력하세요. 인증 없음."
              : "Add the URL above as a remote MCP server (no auth)."}
          </p>
          <p className="mt-3 text-sm font-semibold">REST</p>
          <Code>{`curl "${proto}://${host}/api/tools/get_parking_status?lang=en"\ncurl "${proto}://${host}/api/tools/_list"`}</Code>
        </Card>

        <Card title={`${t("tools")} (${tools.length})`} icon="grid">
          <ul className="divide-y divide-[var(--line)]">
            {tools.map((tool) => {
              const props = Object.keys(
                (tool.input_schema as { properties?: Record<string, unknown> })
                  .properties ?? {},
              );
              return (
                <li key={tool.name} className="py-2">
                  <p className="font-mono text-sm font-semibold text-ink-800">
                    {tool.name}({props.join(", ")})
                  </p>
                  <p className="muted max-w-prose text-xs leading-relaxed">
                    {tool.description}
                  </p>
                </li>
              );
            })}
          </ul>
        </Card>

        {/* 데이터 상태는 실제 호출 확인(최대 약 8초)을 기다리므로 따로 늦게 그린다 — 위 안내는 바로 보이고, 이 자리엔 '확인 중' */}
        <Suspense fallback={<StatusPending />}>
          <DatasetStatusCard />
        </Suspense>
      </div>
    </>
  );
}

/** 실제 확인을 기다리는 동안 보여 줄 자리 */
async function StatusPending() {
  const t = await getTranslations("developers");
  return (
    <Card title={t("datasets")} icon="database">
      <div
        role="status"
        className="flex items-center gap-3 rounded-xl bg-ink-50 px-4 py-3"
      >
        <span
          className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-brand-500 border-t-transparent"
          aria-hidden
        />
        <span className="text-sm text-ink-800">
          <b>{t("checking")}</b>{" "}
          <span className="muted">{t("checkingNote")}</span>
        </span>
      </div>
    </Card>
  );
}

/** 데이터셋별 연결 상태 — 요청 시점에 실제로 확인한 결과(실시간 / 저장본 / 예시) */
async function DatasetStatusCard() {
  const t = await getTranslations("developers");
  const tc = await getTranslations("common");
  const lang = await getLocale();
  const statuses = await datasetStatuses();
  const kspo = statuses.filter((s) => s.info.tier !== "X");
  const connected = kspo.filter((s) => s.mode !== "none").length;
  return (
    <Card title={t("datasets")} icon="database">
      <p className="mb-2 text-sm font-semibold text-brand-600">
        {t("count", { n: connected })}
      </p>
      <div
        className="overflow-x-auto"
        tabIndex={0}
        role="region"
        aria-label="table"
      >
        <p className="muted mb-2 text-xs">{t("tierLegend")}</p>
        <table className="w-full min-w-[520px] text-left text-xs">
          <thead className="muted">
            <tr>
              <th scope="col" className="py-1 pr-2">{t("colTier")}</th>
              <th scope="col" className="pr-2">{t("colDataset")}</th>
              <th scope="col" className="pr-2">{tc("source")}</th>
              <th scope="col" className="pr-2">{t("colStatus")}</th>
              <th scope="col">{t("colCount")}</th>
            </tr>
          </thead>
          <tbody>
            {statuses.map((s) => (
              <tr
                key={s.info.key}
                className="border-t border-[var(--line)] align-top"
              >
                <td className="py-1.5 font-bold">{s.info.tier}</td>
                <td>
                  <a
                    href={s.info.url}
                    target="_blank"
                    rel="noreferrer"
                    className="-my-1.5 inline-block py-1.5 underline"
                  >
                    {/* 한국어: 포털 등록 제목 그대로. 다른 언어: 번역 이름(등록 제목은 아래 작은 글씨로) */}
                    {lang === "ko" ? s.info.nameKo : ((lang === "ja" ? s.info.nameJa : lang === "zh" ? s.info.nameZh : undefined) ?? s.info.nameEn)}
                  </a>
                  {lang !== "ko" && (
                    <span lang="ko" className="muted block text-2xs">
                      {s.info.nameKo}
                    </span>
                  )}
                  {(s.info.desc || s.info.detail) && (
                    <span className="muted block text-2xs leading-snug">
                      {lang === "ko"
                        ? (s.info.desc?.ko ?? s.info.detail?.ko)
                        : (s.info.desc?.en ?? s.info.detail?.[lang as "en" | "ja" | "zh"])}
                    </span>
                  )}
                  <span className="muted block font-mono text-2xs">
                    {s.info.key}
                  </span>
                </td>
                <td className="muted">{providerLabel(s.info.provider, lang as Lang)}</td>
                <td>
                  <span className={`chip ${MODE_CLS[s.mode]}`} title={s.note}>
                    {s.mode === "none" ? "—" : tc(`status.${s.mode}`)}
                  </span>
                </td>
                <td>
                  {s.info.countNote ? (
                    <span className="text-2xs leading-snug">{s.info.countNote[lang as Lang]}</span>
                  ) : (
                    (s.count?.toLocaleString() ?? "")
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
