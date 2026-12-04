import type { ReactNode } from "react";

export interface PageHeaderProps {
  title: string;
  action?: ReactNode;
}

export function PageHeader({ title, action }: PageHeaderProps) {
  return (
    <header className="mb-8 flex min-h-10 items-center justify-between gap-4">
      <h1 className="text-page font-semibold">{title}</h1>
      {action}
    </header>
  );
}
