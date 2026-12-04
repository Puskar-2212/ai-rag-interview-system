import type React from "react";
import { forwardRef } from "react";
import { X } from "lucide-react";

import { Button } from "./button";
import { Tooltip, TooltipContent, TooltipTrigger } from "./tooltip";

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  icon: React.ReactNode;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ label, icon, ...props }, ref) => (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          ref={ref}
          variant="ghost"
          size="compact"
          aria-label={label}
          className="w-8 px-0"
          {...props}
        >
          {icon}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  ),
);
IconButton.displayName = "IconButton";

export function CloseIconButton(props: Omit<IconButtonProps, "icon" | "label">) {
  return <IconButton icon={<X size={16} strokeWidth={1.5} />} label="Close" {...props} />;
}
