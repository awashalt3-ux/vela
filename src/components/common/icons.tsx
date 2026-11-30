import type { Priority, Status } from "@/lib/types";
import { PRIORITY_META, cn } from "@/lib/utils";

export function PriorityIcon({
  priority,
  className,
}: {
  priority: Priority;
  className?: string;
}) {
  if (priority === "urgent") {
    return (
      <span
        className={cn(
          "inline-flex size-3.5 shrink-0 items-center justify-center rounded-[3.5px] bg-danger text-danger-foreground",
          className,
        )}
        title="Urgente"
      >
        <svg width="8" height="9" viewBox="0 0 8 9" fill="none">
          <path
            d="M4 0.9v4.2"
            stroke="white"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <circle cx="4" cy="7.8" r="0.95" fill="white" />
        </svg>
      </span>
    );
  }

  const activeBars =
    priority === "high" ? 3 : priority === "medium" ? 2 : priority === "low" ? 1 : 0;
  const color = PRIORITY_META[priority].color;

  return (
    <span
      className={cn("inline-flex size-3.5 shrink-0 items-end justify-center gap-[1.5px] pb-[1.5px]", className)}
      title={PRIORITY_META[priority].label}
    >
      {[0, 1, 2].map((bar) => {
        const heights = [4, 7, 10];
        const active = activeBars > 0 && bar < activeBars;
        const outlineOnly = priority === "none";
        return (
          <span
            key={bar}
            className="w-[2px] rounded-[1px]"
            style={{
              height: heights[bar],
              backgroundColor: outlineOnly
                ? "transparent"
                : active
                  ? color
                  : `${color}26`,
              boxShadow: outlineOnly ? "inset 0 0 0 1px var(--border-strong)" : undefined,
            }}
          />
        );
      })}
    </span>
  );
}

export function StatusIcon({
  status,
  className,
  size = 14,
}: {
  status?: Pick<Status, "category" | "color" | "name">;
  className?: string;
  size?: number;
}) {
  if (!status) return null;
  const color = status.color;

  if (status.category === "completed") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 14 14"
        fill="none"
        className={cn("shrink-0", className)}
        aria-label={status.name}
      >
        <circle cx="7" cy="7" r="6" fill={color} />
        <path
          d="m4.2 7.2 1.9 1.9 3.8-4"
          stroke="white"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (status.category === "cancelled") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 14 14"
        fill="none"
        className={cn("shrink-0", className)}
        aria-label={status.name}
      >
        <circle cx="7" cy="7" r="6" fill="var(--danger)" />
        <path
          d="m4.8 4.8 4.4 4.4M9.2 4.8 4.8 9.2"
          stroke="white"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (status.category === "started") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 14 14"
        fill="none"
        className={cn("shrink-0", className)}
        aria-label={status.name}
      >
        <circle cx="7" cy="7" r="5.4" stroke={color} strokeOpacity="0.28" strokeWidth="1.6" />
        <path
          d="M7 1.6a5.4 5.4 0 0 1 5.4 5.4"
          stroke={color}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (status.category === "backlog") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 14 14"
        fill="none"
        className={cn("shrink-0", className)}
        aria-label={status.name}
      >
        <circle
          cx="7"
          cy="7"
          r="5.3"
          stroke={color}
          strokeWidth="1.5"
          strokeDasharray="2.1 2.1"
        />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 14 14"
      fill="none"
      className={cn("shrink-0", className)}
      aria-label={status.name}
    >
      <circle cx="7" cy="7" r="5.4" stroke={color} strokeWidth="1.6" />
    </svg>
  );
}
