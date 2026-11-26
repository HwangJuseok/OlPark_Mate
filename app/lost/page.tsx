import { getTranslations } from "next-intl/server";
import { PageTitle } from "@/components/ui/PageTitle";

export default async function Page() {
  const t = await getTranslations("lost");
  return <PageTitle title={t("title")} />;
}
