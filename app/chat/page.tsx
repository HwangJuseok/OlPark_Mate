import { getTranslations } from "next-intl/server";
import { ChatClient } from "@/components/chat/ChatClient";
import { PageTitle } from "@/components/ui/PageTitle";

export default async function ChatPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const t = await getTranslations("chat");
  const { q } = await searchParams;
  return (
    <>
      <PageTitle title={t("title")} />
      <ChatClient initialQuery={q} />
    </>
  );
}
