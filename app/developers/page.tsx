import { getLocale, getTranslations } from "next-intl/server";
import { headers } from "next/headers";
import { Card } from "@/components/ui/Card";
import { PageTitle } from "@/components/ui/PageTitle";
import { datasetStatuses } from "@/lib/data/status";
import { toolJsonSchemas } from "@/lib/tools";

export const dynamic = "force-dynamic";

const MODE_CLS: Record<string, string> = {
  live: "bg-green-50 text-ok",
  file: "bg-navy-50 text-navy-700",
  fixture: "bg-orange-50 text-orange-600",
  none: "bg-red-50 text-bad",
};

function Code({ children }: { children: string }) {
  return <pre tabIndex={0} className="mt-1 overflow-x-auto rounded-lg bg-navy-950 p-3 text-[12px] leading-relaxed text-navy-50">{children}</pre>;
}

export default async function DevelopersPage() {
  const t = await getTranslations("developers");
  const tc = await getTranslations("common");
  const lang = await getLocale();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const endpoint = `${proto}://${host}/api/mcp`;
  const [statuses, tools] = await Promise.all([datasetStatuses(), Promise.resolve(toolJsonSchemas())]);
  const kspo = statuses.filter((s) => s.info.tier !== "X");
  const connected = kspo.filter((s) => s.mode !== "none").length;

  return (
    <>
      <PageTitle title={t("title")} intro={t("intro")} />
      <div className="space-y-3">
        <Card title={t("endpoint")} icon="code">
          <Code>{endpoint}</Code>
          <p className="muted mt-1 text-xs">Streamable HTTP · stateless · JSON response · read-only tools · CORS *</p>
        </Card>

        <Card title={t("setup")} icon="info">
          <p className="text-sm font-semibold">Claude Code</p>
          <Code>{`claude mcp add --transport http olpark ${endpoint}`}</Code>
          <p className="mt-3 text-sm font-semibold">Claude Desktop (claude_desktop_config.json)</p>
          <Code>{JSON.stringify({ mcpServers: { olpark: { command: "npx", args: ["-y", "mcp-remote", endpoint] } } }, null, 2)}</Code>
          <p className="mt-3 text-sm font-semibold">ChatGPT · 기타 MCP 클라이언트</p>
          <p className="muted text-xs">{lang === "ko" ? "커넥터(원격 MCP 서버) 추가 화면에 위 URL을 입력하세요. 인증 없음." : "Add the URL above as a remote MCP server (no auth)."}</p>
          <p className="mt-3 text-sm font-semibold">REST</p>
          <Code>{`curl "${proto}://${host}/api/tools/get_parking_status?lang=en"\ncurl "${proto}://${host}/api/tools/_list"`}</Code>
        </Card>

        <Card title={`${t("tools")} (${tools.length})`} icon="grid">
          <ul className="divide-y divide-[var(--line)]">
            {tools.map((tool) => {
              const props = Object.keys((tool.input_schema as { properties?: Record<string, unknown> }).properties ?? {});
              return (
                <li key={tool.name} className="py-2">
                  <p className="font-mono text-sm font-semibold text-navy-800">
                    {tool.name}({props.join(", ")})
                  </p>
                  <p className="muted text-xs leading-relaxed">{tool.description}</p>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card title={t("datasets")} icon="database">
          <p className="mb-2 text-sm font-semibold text-orange-600">{t("count", { n: connected })}</p>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="table">
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead className="muted">
                <tr>
                  <th className="py-1">tier</th>
                  <th>dataset</th>
                  <th>{tc("source")}</th>
                  <th>status</th>
                  <th>n</th>
                </tr>
              </thead>
              <tbody>
                {statuses.map((s) => (
                  <tr key={s.info.key} className="border-t border-[var(--line)] align-top">
                    <td className="py-1.5 font-bold">{s.info.tier}</td>
                    <td>
                      <a href={s.info.url} target="_blank" rel="noreferrer" className="underline">
                        {lang === "ko" ? s.info.nameKo : s.info.nameEn}
                      </a>
                      <span className="muted block font-mono text-[10px]">{s.info.key}</span>
                    </td>
                    <td className="muted">{s.info.provider}</td>
                    <td>
                      <span className={`chip ${MODE_CLS[s.mode]}`} title={s.note}>
                        {s.mode === "none" ? "—" : tc(`status.${s.mode}`)}
                      </span>
                    </td>
                    <td>{s.count ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </>
  );
}
