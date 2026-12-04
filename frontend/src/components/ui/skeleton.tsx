import type React from "react";
import { cn } from "../../lib/cn";

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {}

export function Skeleton({ className, ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn("animate-[skeleton-fade_1.2s_ease-in-out_infinite_alternate] rounded-control bg-bg-muted", className)}
      {...props}
    />
  );
}
