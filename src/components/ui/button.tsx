"use client";

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex shrink-0 select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-medium transition-[background-color,border-color,color,box-shadow,opacity] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:ring-offset-1 ring-offset-background disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-inverse text-inverse-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_1px_2px_rgb(var(--shadow-rgb)/0.18)] hover:bg-inverse-hover",
        primary:
          "bg-primary text-primary-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_1px_2px_rgba(70,70,190,0.22)] hover:bg-primary-hover",
        secondary:
          "border border-border-strong bg-card text-foreground shadow-[0_1px_1px_rgb(var(--shadow-rgb)/0.03)] hover:border-border-hover hover:bg-surface",
        ghost:
          "text-muted-foreground hover:bg-surface-hover hover:text-foreground",
        subtle: "bg-muted text-foreground hover:bg-surface-strong",
        danger:
          "bg-danger text-danger-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-danger/90",
        "danger-ghost":
          "text-danger hover:bg-danger-soft focus-visible:ring-danger/25",
        link: "h-auto rounded-none px-0 text-primary underline-offset-4 hover:underline",
      },
      size: {
        xs: "h-7 px-2 text-[12px] [&_svg]:size-3.5",
        sm: "h-8 px-2.5 text-[12.5px] [&_svg]:size-3.5",
        default: "h-8.5 px-3 text-[13px] [&_svg]:size-4",
        lg: "h-10 px-4 text-[13.5px] [&_svg]:size-4",
        icon: "size-8 [&_svg]:size-4",
        "icon-sm": "size-7 rounded-md [&_svg]:size-3.5",
        "icon-lg": "size-9 [&_svg]:size-4",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
