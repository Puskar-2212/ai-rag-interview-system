import type React from "react";
import { cn } from "../../lib/cn";

export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  message: string;
  action?: React.ReactNode;
}

export function EmptyState({ message, action, className, ...props }: EmptyStateProps) {
  return (
    <div className={cn("grid justify-items-center gap-4 py-12 text-center", className)} {...props}>
      <p className="text-small text-text-muted">{message}</p>
      {action}
    </div>
  );
}
