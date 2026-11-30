"use client";

import { useState } from "react";
import { isToday, isYesterday } from "date-fns";
import {
  AtSign,
  Bell,
  BellOff,
  CalendarClock,
  Check,
  CheckCheck,
  ChevronRight,
  Inbox,
  MessageSquare,
  MoveRight,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import type { NotificationItem, NotificationType } from "@/lib/types";
import { cn, formatRelativeTime } from "@/lib/utils";
import { useWorkspace, useWorkspaceUI } from "@/components/workspace-provider";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationsRead,
} from "@/lib/data/queries";
import { EmptyState } from "@/components/common/empty-state";
import { UserAvatar } from "@/components/common/user-avatar";
import { Button } from "@/components/ui/button";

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

export function InboxPage() {
  const { snapshot, workspace, memberById, projectById } = useWorkspace();
  const { openTask } = useWorkspaceUI();
  const markAll = useMarkAllNotificationsRead();
  const markRead = useMarkNotificationsRead();
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const notifications = snapshot.notifications;
  const unread = notifications.filter((item) => !item.readAt);
  const visible = filter === "unread" ? unread : notifications;

  const groups = [
    {
      id: "today",
      label: "Aujourd'hui",
      items: visible.filter((item) => isToday(new Date(item.createdAt))),
    },
    {
      id: "yesterday",
      label: "Hier",
      items: visible.filter((item) => isYesterday(new Date(item.createdAt))),
    },
    {
      id: "earlier",
      label: "Plus tôt",
      items: visible.filter((item) => {
        const date = new Date(item.createdAt);
        return !isToday(date) && !isYesterday(date);
      }),
    },
  ].filter((group) => group.items.length > 0);

  function handleOpen(notification: NotificationItem) {
    if (!notification.readAt) {
      markRead.mutate([notification.id]);
    }
    if (notification.taskId) {
      openTask(notification.taskId);
    }
  }

  return (
    <div className="h-[calc(100svh-48px)] overflow-y-auto">
      <div className="mx-auto max-w-[860px] px-4 pb-20 pt-6 md:px-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[22px] font-semibold tracking-[-0.028em]">
                Boîte de réception
              </h1>
              {unread.length ? (
                <span className="inline-flex h-[20px] items-center rounded-full bg-primary-soft px-2 text-[10px] font-semibold text-primary">
                  {unread.length} non lue{unread.length > 1 ? "s" : ""}
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-[12px] text-muted-foreground">
              Mentions, assignations et mises à jour de votre équipe, en temps
              réel.
            </p>
          </div>
          {unread.length ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                markAll.mutate(undefined, {
                  onSuccess: () => toast.success("Boîte de réception à jour"),
                })
              }
            >
              <CheckCheck className="size-3.5" />
              Tout marquer comme lu
            </Button>
          ) : null}
        </div>

        <div className="mt-5 flex items-center gap-2">
          <div className="flex h-[29px] items-center rounded-lg border border-border bg-card p-0.5">
            {(
              [
                { value: "all", label: "Toutes", count: notifications.length },
                { value: "unread", label: "Non lues", count: unread.length },
              ] as const
            ).map((tab) => (
              <button
                key={tab.value}
                onClick={() => setFilter(tab.value)}
                className={cn(
                  "flex h-[24px] items-center gap-1.5 rounded-md px-2.5 text-[11px] font-medium transition",
                  filter === tab.value
                    ? "bg-accent text-foreground"
                    : "text-subtle hover:text-foreground",
                )}
              >
                {tab.label}
                <span className="text-[9.5px] tabular-nums opacity-70">
                  {tab.count}
                </span>
              </button>
            ))}
          </div>
          <span className="ml-auto flex items-center gap-1.5 text-[10px] text-subtle">
            <span className="live-dot size-1.5 rounded-full bg-success" />
            Synchronisation en temps réel
          </span>
        </div>

        {visible.length === 0 ? (
          <div className="mt-12 flex justify-center">
            <EmptyState
              icon={filter === "unread" ? BellOff : Inbox}
              title={
                filter === "unread"
                  ? "Aucune notification non lue"
                  : "Votre boîte de réception est vide"
              }
              description={
                filter === "unread"
                  ? "Vous êtes à jour. Les nouvelles mentions et assignations s'afficheront ici."
                  : "Les activités de votre équipe et les notifications qui vous concernent apparaîtront ici."
              }
            />
          </div>
        ) : (
          <div className="mt-5 flex flex-col gap-5">
            {groups.map((group) => (
              <section key={group.id}>
                <h2 className="mb-1.5 px-1 text-[10.5px] font-medium uppercase tracking-[0.07em] text-subtle">
                  {group.label}
                </h2>
                <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
                  {group.items.map((notification) => {
                    const actor = memberById(notification.actorId);
                    const project = notification.projectId
                      ? projectById(notification.projectId)
                      : undefined;
                    const Icon = TYPE_ICONS[notification.type];
                    const isUnread = !notification.readAt;
                    return (
                      <div
                        key={notification.id}
                        onClick={() => handleOpen(notification)}
                        className={cn(
                          "group flex cursor-pointer items-start gap-3 border-b border-border/70 px-4 py-3 transition-colors last:border-b-0 hover:bg-surface",
                          isUnread && "bg-primary-soft/40 hover:bg-primary-soft/50",
                        )}
                      >
                        <div className="relative mt-0.5 shrink-0">
                          <UserAvatar member={actor} size={30} />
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
                          <p className="text-[12px] font-medium leading-[1.45] text-foreground">
                            {notification.title}
                          </p>
                          {notification.body ? (
                            <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-muted-foreground">
                              {notification.body}
                            </p>
                          ) : null}
                          <div className="mt-1 flex items-center gap-2 text-[9.5px] text-subtle">
                            {project ? (
                              <>
                                <span>{project.name}</span>
                                <span className="text-subtle/40">·</span>
                              </>
                            ) : null}
                            <span>{formatRelativeTime(notification.createdAt)}</span>
                          </div>
                        </div>
                        {isUnread ? (
                          <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                        ) : null}
                        <button
                          onClick={(event) => {
                            event.stopPropagation();
                            markRead.mutate([notification.id]);
                          }}
                          className={cn(
                            "mt-1 flex size-6 shrink-0 items-center justify-center rounded text-subtle transition hover:bg-surface-hover hover:text-foreground",
                            isUnread
                              ? "opacity-0 group-hover:opacity-100"
                              : "invisible",
                          )}
                          aria-label="Marquer comme lu"
                        >
                          <Check className="size-3.5" />
                        </button>
                        <ChevronRight className="mt-1.5 size-3.5 shrink-0 text-subtle opacity-0 transition group-hover:opacity-100" />
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}

        <div className="mt-8 flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 shadow-card">
          <div className="flex size-8 items-center justify-center rounded-lg bg-muted">
            <Inbox className="size-4 text-subtle" strokeWidth={1.8} />
          </div>
          <div className="min-w-0">
            <p className="text-[11.5px] font-medium">Notifications en temps réel</p>
            <p className="text-[10.5px] text-subtle">
              {snapshot.workspace.plan === "Business"
                ? "Votre espace bénéficie des notifications instantanées et de l'historique complet."
                : "Passez au plan Business pour des notifications instantanées sur tous vos appareils."}
            </p>
          </div>
          <span className="ml-auto rounded-full bg-success-soft px-2 py-0.5 text-[9.5px] font-medium text-success-text">
            ACTIF
          </span>
        </div>
      </div>
    </div>
  );
}
