import * as React from "react";
import { cn } from "@/lib/utils";

function Kbd({ className, ...props }: React.HTMLAttributes<HTMLElement>) {
  return (
    <kbd
      className={cn(
        "inline-flex h-[19px] min-w-[19px] select-none items-center justify-center rounded-[5px] border border-border bg-card px-1 text-[10px] font-medium leading-none text-muted-foreground shadow-[0_1px_0_rgb(var(--shadow-rgb)/0.05)]",
        className,
      )}
      {...props}
    />
  );
}

export { Kbd };
