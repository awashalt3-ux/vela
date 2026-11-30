import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
  compact = false,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center",
        compact ? "px-5 py-8" : "px-6 py-16",
        className,
      )}
    >
      <div
        className={cn(
          "relative flex items-center justify-center rounded-2xl border border-border bg-card shadow-card",
          compact ? "size-10" : "size-12",
        )}
      >
        <div className="absolute inset-0 rounded-2xl bg-gradient-to-b from-card to-surface" />
        <Icon
          className={cn(
            "relative text-subtle",
            compact ? "size-4.5" : "size-5",
          )}
          strokeWidth={1.6}
        />
      </div>
      <h3
        className={cn(
          "font-medium tracking-[-0.005em] text-foreground",
          compact ? "mt-3 text-[12.5px]" : "mt-4 text-[13.5px]",
        )}
      >
        {title}
      </h3>
      {description ? (
        <p
          className={cn(
            "mx-auto max-w-[340px] leading-relaxed text-muted-foreground",
            compact ? "mt-1 text-[11.5px]" : "mt-1.5 text-[12.5px]",
          )}
        >
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
