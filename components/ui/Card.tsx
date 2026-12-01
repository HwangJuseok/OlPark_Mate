import { Icon, type IconName } from "./Icon";

/** 카드: 테두리 없는 흰 면 + 굵은 제목. 아이콘은 제목 앞에 하나만 */
export function Card({
  title,
  icon,
  children,
  className = "",
  action,
  id,
}: {
  id?: string;
  title?: string;
  icon?: IconName;
  children: React.ReactNode;
  className?: string;
  action?: React.ReactNode;
}) {
  return (
    <section id={id} className={`card min-w-0 scroll-mt-20 p-5 lg:p-6 ${className}`}>
      {title && (
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-ink-900">
            {icon && <Icon name={icon} className="h-6 w-6 text-brand-600" />}
            {title}
          </h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
