import { Icon } from "@/components/ui/Icon";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

/** 없는 주소: 기본 영어 404 대신 4개 언어 안내 + 홈·도우미 링크 */
export default async function NotFound() {
  const t = await getTranslations("common.notFound");
  return (
    <section className="card mx-auto mt-8 max-w-lg p-6 text-center">
      <Icon name="tree" className="mx-auto h-10 w-10 text-brand-600" />
      <h1 className="mt-2 text-xl font-bold text-ink-900">{t("title")}</h1>
      <p className="muted mt-1 text-sm">{t("body")}</p>
      <div className="mt-4 flex justify-center gap-2">
        <Link href="/" className="btn-primary rounded-xl px-4 py-2.5 text-sm">
          {t("home")}
        </Link>
        <Link href="/chat" className="chip px-4 py-2.5 text-sm">
          {t("ask")}
        </Link>
      </div>
    </section>
  );
}
