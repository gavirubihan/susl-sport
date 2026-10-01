import { type ReactNode, isValidElement } from "react";
import Icon, { type IconName } from "../icons/Icon";
import Button from "./Button";

export type EmptyStateAction = {
  label: string;
  onClick: () => void;
};

export type EmptyStateProps = {
  icon?: IconName | ReactNode;
  title: string;
  description: string;
  action?: ReactNode | EmptyStateAction;
  className?: string;
};

export default function EmptyState({
  icon = "search",
  title,
  description,
  action,
  className = "",
}: EmptyStateProps) {
  const renderAction = () => {
    if (!action) return null;
    if (typeof action === "object" && "label" in action && typeof action.label === "string") {
      return (
        <Button variant="ghost" onClick={action.onClick}>
          {action.label}
        </Button>
      );
    }
    return action as ReactNode;
  };

  return (
    <div
      className={`flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 p-8 text-center dark:border-slate-800 dark:bg-slate-900/40 ${className}`}
    >
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-primary-50 text-primary-700 dark:bg-primary-950/60 dark:text-primary-300">
        {typeof icon === "string" ? <Icon name={icon as IconName} size={28} /> : icon}
      </div>
      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">{description}</p>
      {action && <div className="mt-4">{renderAction()}</div>}
    </div>
  );
}

export { EmptyState };
