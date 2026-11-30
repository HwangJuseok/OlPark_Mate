import { isRealDate } from "@/lib/tools/args";
import { getLocale, getTranslations } from "next-intl/server";
import { ExitClient, type EventOption } from "@/components/exit/ExitClient";
import { Card } from "@/components/ui/Card";
import { PageTitle } from "@/components/ui/PageTitle";
import { loadExitModel } from "@/lib/model/load";
import { VENUE_MAP } from "@/lib/data/venues";
import { listEvents } from "@/lib/tools/events";
import type { Lang } from "@/lib/tools/types";
import { addDays, todayKST } from "@/lib/time";
import { navMeta } from "@/lib/meta";

export const generateMetadata = navMeta("exit");

export const dynamic = "force-dynamic";

export default async function ExitPage({
  searchParams,
}: {
  searchParams: Promise<{ venue?: string; date?: string; event?: string }>;
}) {
  const sp = await searchParams;
  const t = await getTranslations("exit");
  const lang = (await getLocale()) as Lang;
  const today = todayKST();
  const [{ data }, model] = await Promise.all([
    listEvents("2025-01-01", addDays(today, 60), lang),
    loadExitModel(),
  ]);
  // '내 공연' 카드에서 ?event= 로 오면 그 공연을 골라 둔다(목록 80건 밖이어도 넣는다)
  const picked = sp.event
    ? data.events.find((e) => e.id === sp.event)
    : undefined;
  const options: EventOption[] = [
    ...(picked ? [picked] : []),
    ...[...data.events].reverse().filter((e) => e.id !== picked?.id),
  ]
    .slice(0, 80)
    .map((e) => ({
      id: e.id,
      title: e.title,
      date: e.startDate,
      venue: e.venue,
      schedule: e.schedule,
      runtimeMin: e.runtimeMin,
    }));

  // 모델 파일(보호 목록 — 바꾸지 않는다)의 설명 문구를 화면에 낼 때(F-15): 영어 값(small·medium·large)은 화면 언어의 규모 이름으로,
  // 파일 경로(data/raw/…, lib/data/…)는 데이터 이름·설명으로 바꿔 보여 준다. 경로는 docs 에만 둔다
  const showText = (v: string) =>
    v
      .replace(/data\/raw\/inout2025\.csv/g, t("dataInout2025"))
      .replace(/lib\/data\/venues\.ts/g, t("dataVenueTable"))
      .replace(/\b(small|medium|large)\b/g, (m) => t(`scaleLabel.${m}`));

  return (
    <>
      <PageTitle title={t("title")} intro={t("intro")} />
      <ExitClient
        methodSlot={
          model ? (
            <Card title={t("method")}>
              <details open>
                <summary className="cursor-pointer text-sm font-semibold">
                  {model.basis === "real"
                    ? t("basisReal", {
                        n: model.inputs.records.toLocaleString(),
                      })
                    : t("basisSynthetic")}
                </summary>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed">
                  <li>
                    {t("inputsLine", {
                      n: model.inputs.records.toLocaleString(),
                      ex: model.inputs.excludedMissingExit.toLocaleString(),
                    })}{" "}
                    · {showText(model.inputs.source)}
                  </li>
                  <li>{t("capacity", { n: model.capacityPerMin })}</li>
                  <li>
                    {t("validation", {
                      mae: model.validation.maeExitsPer10min,
                      base: model.validation.baselineMae,
                    })}{" "}
                    · {model.validation.holdout}
                  </li>
                  <li>
                    {t("assumptions")}:{" "}
                    {Object.entries(model.assumptions)
                      .map(([k, v]) => `${k} ${showText(String(v))}`)
                      .join(" · ")}
                  </li>
                  <li>
                    wait(t) = (N·(1−e<sup>−t/τ</sup>) − S(t)) / capacity —{" "}
                    {t("formulaLegend")}
                  </li>
                </ul>
              </details>
            </Card>
          ) : null
        }
        events={options}
        today={today}
        initialEventId={picked?.id}
        initialVenue={
          sp.venue && VENUE_MAP[sp.venue] ? sp.venue : picked?.venue
        }
        initialDate={
          isRealDate(sp.date ?? "") ? sp.date : undefined // 없는 날짜(2026-13-45)는 오늘로
        }
      />
    </>
  );
}
