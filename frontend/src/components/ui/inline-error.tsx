import { AlertCircle } from "lucide-react";

import { Button } from "./button";

export interface InlineErrorProps {
  message: string;
  onRetry?: () => void;
}

export function InlineError({ message, onRetry }: InlineErrorProps) {
  return (
    <div role="alert" className="flex items-center justify-between gap-4 rounded-card border border-danger/40 bg-bg p-4 text-small text-danger">
      <span className="flex items-center gap-2">
        <AlertCircle size={16} strokeWidth={1.5} aria-hidden="true" />
        {message}
      </span>
      {onRetry ? (
        <Button variant="ghost" size="compact" className="text-danger" onClick={onRetry}>
          Retry
        </Button>
      ) : null}
    </div>
  );
}
