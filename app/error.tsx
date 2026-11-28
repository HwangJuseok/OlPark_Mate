"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect } from "react";

/** 화면을 그리다 예외가 나면 하얀 화면 대신 다시 시도 버튼을 보여 준다(데이터는 저장본·샘플로 폴백하므로 대부분 다시 시도로 풀린다) */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("common");
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <section
      role="alert"
      className="card mx-auto mt-8 max-w-lg p-6 text-center"
    >
      <h1 className="text-xl font-bold text-ink-900">{t("error")}</h1>
      {error.digest && (
        <p className="muted mt-1 font-mono text-[11px]">#{error.digest}</p>
      )}
      <div className="mt-4 flex justify-center gap-2">
        <button
          type="button"
          onClick={reset}
          className="btn-primary rounded-xl px-4 py-2.5 text-sm"
        >
          {t("retry")}
        </button>
        <Link href="/" className="chip px-4 py-2.5 text-sm">
          {t("notFound.home")}
        </Link>
      </div>
    </section>
  );
}
