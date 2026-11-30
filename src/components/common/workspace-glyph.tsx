import { cn } from "@/lib/utils";

export function WorkspaceGlyph({
  name,
  color,
  size = 26,
  className,
}: {
  name: string;
  color: string;
  size?: number;
  className?: string;
}) {
  const letter = name.trim().charAt(0).toUpperCase() || "V";
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-[7px] font-semibold text-white",
        className,
      )}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(10, size * 0.44),
        letterSpacing: "-0.02em",
        background: `linear-gradient(145deg, ${color} 0%, ${color}d6 100%)`,
        boxShadow:
          "inset 0 0 0 1px rgba(255,255,255,0.18), 0 1px 2px rgb(var(--shadow-rgb)/0.12)",
      }}
      aria-hidden="true"
    >
      {letter}
    </span>
  );
}
