import { LoaderCircle } from "lucide-react";

export interface SpinnerProps {
  label?: string;
  className?: string;
}

export function Spinner({ label = "Loading", className }: SpinnerProps) {
  return (
    <span className={`inline-flex items-center gap-2 text-small text-text-muted ${className ?? ""}`}>
      <LoaderCircle size={16} strokeWidth={1.5} className="animate-spin" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
