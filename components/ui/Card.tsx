import { Icon, type IconName } from "./Icon";

export function Card({
  title,
  icon,
  children,
  className = "",
  action,
}: {
  title?: string;
  icon?: IconName;
  children: React.ReactNode;
  className?: string;
  action?: React.ReactNode;
}) {
  return (
    <section className={`card min-w-0 p-4 ${className}`}>
      {title && (
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-navy-800">
            {icon && <Icon name={icon} className="h-4 w-4 text-orange-500" />}
            {title}
          </h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
