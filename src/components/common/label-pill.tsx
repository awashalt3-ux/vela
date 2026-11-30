import type { Label } from "@/lib/types";
import { cn } from "@/lib/utils";

export function LabelPill({
  label,
  className,
  size = "default",
}: {
  label: Pick<Label, "name" | "color">;
  className?: string;
  size?: "sm" | "default";
}) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-full border font-medium",
        size === "sm"
          ? "h-[19px] px-1.5 text-[10px]"
          : "h-[21px] px-2 text-[10.5px]",
        className,
      )}
      style={{
        backgroundColor: `${label.color}12`,
        borderColor: `${label.color}2e`,
        color: "var(--foreground)",
      }}
    >
      <span
        className="size-[5px] shrink-0 rounded-full"
        style={{ backgroundColor: label.color }}
      />
      <span className="truncate">{label.name}</span>
    </span>
  );
}

export function LabelDot({
  color,
  className,
}: {
  color: string;
  className?: string;
}) {
  return (
    <span
      className={cn("inline-block size-[7px] shrink-0 rounded-full", className)}
      style={{ backgroundColor: color }}
    />
  );
}
