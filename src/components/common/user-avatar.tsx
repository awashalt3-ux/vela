import type { Member } from "@/lib/types";
import { avatarGradient, cn, getInitials } from "@/lib/utils";

export function UserAvatar({
  member,
  size = 24,
  className,
  ring = false,
  presence,
}: {
  member?: Pick<Member, "name" | "avatarColor" | "status"> | null;
  size?: number;
  className?: string;
  ring?: boolean;
  presence?: "online" | "away" | null;
}) {
  if (!member) {
    return (
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-full border border-dashed border-border-strong bg-surface text-subtle",
          className,
        )}
        style={{ width: size, height: size, fontSize: Math.max(8, size * 0.38) }}
        aria-label="Non assigné"
      >
        <svg
          width={size * 0.48}
          height={size * 0.48}
          viewBox="0 0 16 16"
          fill="none"
        >
          <circle cx="8" cy="5.5" r="2.4" stroke="currentColor" strokeWidth="1.4" />
          <path
            d="M3.5 13.2c.45-2.3 2.2-3.5 4.5-3.5s4.05 1.2 4.5 3.5"
            stroke="currentColor"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      </span>
    );
  }

  const invited = member.status === "invited";

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-white",
        ring && "avatar-ring",
        invited && "opacity-70 saturate-[0.35]",
        className,
      )}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(8, size * 0.375),
        letterSpacing: "0.01em",
        background: invited ? "var(--subtle)" : avatarGradient(member.avatarColor),
        boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.12)",
      }}
      title={member.name}
      aria-label={member.name}
    >
      {getInitials(member.name)}
      {presence ? (
        <span
          className={cn(
            "absolute -bottom-0.5 -right-0.5 rounded-full border-2 border-card",
            presence === "online" ? "bg-success" : "bg-warning",
          )}
          style={{ width: Math.max(7, size * 0.32), height: Math.max(7, size * 0.32) }}
        />
      ) : null}
    </span>
  );
}

export function AvatarStack({
  members,
  max = 4,
  size = 23,
  className,
}: {
  members: Array<Pick<Member, "id" | "name" | "avatarColor" | "status">>;
  max?: number;
  size?: number;
  className?: string;
}) {
  const visible = members.slice(0, max);
  const extra = members.length - visible.length;

  return (
    <div className={cn("flex items-center", className)}>
      {visible.map((member, index) => (
        <UserAvatar
          key={member.id}
          member={member}
          size={size}
          ring
          className={index === 0 ? "" : "-ml-1.5"}
        />
      ))}
      {extra > 0 ? (
        <span
          className="-ml-1.5 inline-flex items-center justify-center rounded-full bg-surface-strong font-medium text-muted-foreground ring-2 ring-card"
          style={{ width: size, height: size, fontSize: size * 0.38 }}
        >
          +{extra}
        </span>
      ) : null}
    </div>
  );
}
