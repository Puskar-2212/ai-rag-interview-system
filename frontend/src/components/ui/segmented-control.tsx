import * as RadioGroup from "@radix-ui/react-radio-group";

import { cn } from "../../lib/cn";

export interface SegmentedOption {
  value: string;
  label: string;
  description?: string;
}

export interface SegmentedControlProps {
  value: string;
  options: SegmentedOption[];
  onValueChange: (value: string) => void;
  "aria-label": string;
  className?: string;
  disabled?: boolean;
}

export function SegmentedControl({
  value,
  options,
  onValueChange,
  className,
  ...props
}: SegmentedControlProps) {
  return (
    <RadioGroup.Root
      value={value}
      onValueChange={onValueChange}
      className={cn("grid gap-2", className)}
      {...props}
    >
      {options.map((option) => (
        <RadioGroup.Item
          key={option.value}
          value={option.value}
          className="flex min-h-9 items-start gap-3 rounded-card border border-border bg-bg px-3 py-2 text-left data-[state=checked]:border-accent data-[state=checked]:bg-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] disabled:opacity-50"
        >
          <span className="mt-1 grid size-4 place-items-center rounded-pill border border-border-strong data-[state=checked]:border-accent">
            <RadioGroup.Indicator className="size-2 rounded-pill bg-accent" />
          </span>
          <span className="grid gap-1">
            <span className="text-small font-medium text-text">{option.label}</span>
            {option.description ? (
              <span className="text-caption text-text-muted">{option.description}</span>
            ) : null}
          </span>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
