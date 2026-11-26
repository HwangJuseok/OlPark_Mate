import { getTranslations } from "next-intl/server";
import { PageTitle } from "@/components/ui/PageTitle";

export default async function Home() {
  const t = await getTranslations("home");
  return <PageTitle title={t("greeting")} />;
}
