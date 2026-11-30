"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AtSign,
  Bell,
  BellOff,
  CalendarClock,
  CheckCheck,
  ChevronRight,
  MessageSquare,
  MoveRight,
  UserPlus,
} from "lucide-react";
import { cn, formatRelativeTime, truncate } from "@/lib/utils";
import type { NotificationItem, NotificationType } from "@/lib/types";
import { useWorkspace, useWorkspaceUI } from "@/components/workspace-provider";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationsRead,
} from "@/lib/data/queries";
import { UserAvatar } from "@/components/common/user-avatar";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const TYPE_ICONS: Record<NotificationType, typeof Bell> = {
  assignment: UserPlus,
  comment: MessageSquare,
  mention: AtSign,
  status: MoveRight,
  due: CalendarClock,
  system: Bell,
};

const TYPE_COLORS: Record<NotificationType, string> = {
  assignment: "#5b5bd6",
  comment: "#3b82f6",
  mention: "#8b5cf6",
  status: "#d97706",
  due: "#e5534b",
  system: "#6b6e77",
};

export function NotificationsPopover() {
  const { snapshot, workspace, memberById } = useWorkspace();
  const { openTask } = useWorkspaceUI();
  const router = useRouter();
  const markRead = useMarkNotificationsRead();
  const markAll = useMarkAllNotificationsRead();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const notifications = snapshot.notifications;
  const unread = notifications.filter((notification) => !notification.readAt);
  const visible = useMemo(
    () => (filter === "unread" ? unread : notifications),
    [filter, notifications, unread],
  );

  function handleClick(notification: NotificationItem) {
    if (!notification.readAt) {
      markRead.mutate([notification.id]);
    }
    setOpen(false);
    if (notification.taskId) {
      openTask(notification.taskId);
    } else {
      router.push(`/w/${workspace.slug}/inbox`);
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <button
              className="relative flex size-8 items-center justify-center rounded-lg text-muted-foreground outline-none transition hover:bg-surface-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
              aria-label={`Notifications${
                unread.length ? `, ${unread.length} non lues` : ""
              }`}
            >
              <Bell className="size-4" strokeWidth={1.8} />
              {unread.length ? (
                <span className="absolute right-[6px] top-[6px] size-[6px] rounded-full bg-danger ring-2 ring-card" />
              ) : null}
            </button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>Notifications</TooltipContent>
      </Tooltip>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[388px] overflow-hidden p-0"
      >
        <div className="flex items-center justify-between px-3.5 pb-2 pt-3">
          <div className="flex items-center gap-2">
            <h3 className="text-[13px] font-semibold tracking-[-0.01em]">
              Notifications
            </h3>
            {unread.length ? (
              <span className="inline-flex h-[17px] items-center rounded-full bg-primary-soft px-1.5 text-[9.5px] font-semibold text-primary">
                {unread.length} non lues
              </span>
            ) : null}
          </div>
          {unread.length ? (
            <button
              onClick={() => markAll.mutate()}
              className="flex items-center gap-1 text-[10.5px] font-medium text-subtle transition hover:text-foreground"
            >
              <CheckCheck className="size-3" />
              Tout lire
            </button>
          ) : null}
        </div>

        <div className="flex items-center gap-1 px-3.5 pb-2.5">
          {(
            [
              { value: "all", label: `Toutes · ${notifications.length}` },
              { value: "unread", label: `Non lues · ${unread.length}` },
            ] as const
          ).map((item) => (
            <button
              key={item.value}
              onClick={() => setFilter(item.value)}
              className={cn(
                "h-[23px] rounded-md px-2 text-[10.5px] font-medium transition",
                filter === item.value
                  ? "bg-accent text-foreground"
                  : "text-subtle hover:text-foreground",
              )}
            >
              {item.label}
            </button>
          ))}
          <span className="ml-auto flex items-center gap-1 text-[9.5px] text-subtle">
            <span className="live-dot size-1.5 rounded-full bg-success" />
            local
          </span>
        </div>

        <div className="max-h-[382px] overflow-y-auto border-t border-border">
          {visible.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <div className="flex size-10 items-center justify-center rounded-xl border border-border bg-surface">
                <BellOff className="size-4 text-subtle" strokeWidth={1.6} />
              </div>
              <p className="mt-3 text-[12.5px] font-medium">
                Vous êtes à jour
              </p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">
                Les nouvelles assignations et mentions apparaîtront ici.
              </p>
            </div>
          ) : (
            visible.map((notification) => {
              const actor = memberById(notification.actorId);
              const Icon = TYPE_ICONS[notification.type];
              return (
                <button
                  key={notification.id}
                  onClick={() => handleClick(notification)}
                  className={cn(
                    "group flex w-full items-start gap-2.5 border-b border-border/70 px-3.5 py-2.5 text-left transition last:border-b-0 hover:bg-surface/80",
                    !notification.readAt &&
                      "bg-primary-soft/40 hover:bg-primary-soft/60",
                  )}
                >
                  <div className="relative mt-0.5 shrink-0">
                    <UserAvatar member={actor} size={28} />
                    <span
                      className="absolute -bottom-1 -right-1 flex size-[15px] items-center justify-center rounded-full bg-card"
                      style={{ color: TYPE_COLORS[notification.type] }}
                    >
                      <span
                        className="flex size-[13px] items-center justify-center rounded-full"
                        style={{
                          backgroundColor: `${TYPE_COLORS[notification.type]}18`,
                        }}
                      >
                        <Icon className="size-[8px]" strokeWidth={2.2} />
                      </span>
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-[11.8px] font-medium leading-[1.45] text-foreground">
                      {notification.title}
                    </p>
                    {notification.body ? (
                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-[1.45] text-muted-foreground">
                        {truncate(notification.body, 120)}
                      </p>
                    ) : null}
                    <span className="mt-1 block text-[10px] text-subtle">
                      {formatRelativeTime(notification.createdAt)}
                    </span>
                  </div>
                  {!notification.readAt ? (
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                  ) : null}
                </button>
              );
            })
          )}
        </div>

        <div className="border-t border-border bg-surface/60 p-1.5">
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-between text-[11.5px]"
            onClick={() => {
              setOpen(false);
              router.push(`/w/${workspace.slug}/inbox`);
            }}
          >
            Voir toutes les notifications
            <ChevronRight className="size-3.5" />
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
