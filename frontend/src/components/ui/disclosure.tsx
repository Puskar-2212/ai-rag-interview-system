import type React from "react";
import * as Collapsible from "@radix-ui/react-collapsible";
import { ChevronDown } from "lucide-react";

import { cn } from "../../lib/cn";

export interface DisclosureProps {
  label: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function Disclosure({ label, children, className, open, onOpenChange }: DisclosureProps) {
  return (
    <Collapsible.Root className={cn("grid gap-2", className)} open={open} onOpenChange={onOpenChange}>
      <Collapsible.Trigger className="group flex w-fit items-center gap-2 rounded-control text-small text-text-muted hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]">
        {label}
        <ChevronDown size={16} strokeWidth={1.5} className="transition-transform duration-180 group-data-[state=open]:rotate-180" aria-hidden="true" />
      </Collapsible.Trigger>
      <Collapsible.Content className="overflow-hidden data-[state=open]:animate-[disclosure-in_180ms_ease-out]">
        {children}
      </Collapsible.Content>
    </Collapsible.Root>
  );
}
