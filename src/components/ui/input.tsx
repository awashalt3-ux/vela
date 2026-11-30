"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      className={cn(
        "flex h-8.5 w-full min-w-0 rounded-lg border border-border-strong bg-card px-2.5 text-[13px] text-foreground shadow-[0_1px_1px_rgb(var(--shadow-rgb)/0.02)] outline-none transition-[border-color,box-shadow] placeholder:text-subtle file:mr-2 file:border-0 file:bg-transparent file:text-[12px] file:font-medium disabled:cursor-not-allowed disabled:opacity-50",
        "hover:border-border-hover focus-visible:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring/20",
        className,
      )}
      ref={ref}
      {...props}
    />
  ),
);
Input.displayName = "Input";

export { Input };
