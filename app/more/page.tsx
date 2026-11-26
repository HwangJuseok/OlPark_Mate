import { getTranslations } from "next-intl/server";
import { PageTitle } from "@/components/ui/PageTitle";

export default async function Page() {
  const t = await getTranslations("more");
  return <PageTitle title={t("title")} />;
}
