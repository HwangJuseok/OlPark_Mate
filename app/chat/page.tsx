import { getTranslations } from "next-intl/server";
import { ChatClient } from "@/components/chat/ChatClient";
import { navMeta } from "@/lib/meta";

export const generateMetadata = navMeta("chat");

export default async function ChatPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const t = await getTranslations("chat");
  const { q } = await searchParams;
  return (
    <div className="pt-1">
      <ChatClient initialQuery={q} title={t("title")} />
    </div>
  );
}
