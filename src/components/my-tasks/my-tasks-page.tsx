"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CalendarCheck2,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  Inbox,
  ListChecks,
  MessageSquare,
  Plus,
} from "lucide-react";
import type { Task } from "@/lib/types";
import {
  cn,
  filterTasks,
  formatDate,
  formatDueDate,
  hasActiveFilters,
  isDueThisWeek,
  isDueToday,
  isOverdue,
  PRIORITY_META,
  sortByPosition,
  EMPTY_FILTERS,
} from "@/lib/utils";
import { useWorkspace, useWorkspaceUI } from "@/components/workspace-provider";
import { useUpdateTask } from "@/lib/data/queries";
import { PriorityIcon, StatusIcon } from "@/components/common/icons";
import { ProjectIcon } from "@/components/common/project-icon";
import { LabelPill } from "@/components/common/label-pill";
import { EmptyState } from "@/components/common/empty-state";
import { UserAvatar } from "@/components/common/user-avatar";
import { Button } from "@/components/ui/button";
import {
  FilterButton,
  SearchInput,
} from "@/components/tasks/filter-bar";

type Scope = "open" | "completed";

export function MyTasksPage() {
  const {
    workspace,
    tasks,
    statuses,
    currentUser,
    projectById,
    labelById,
    memberById,
    snapshot,
    can,
  } = useWorkspace();
  const { openTask, openCreateTask } = useWorkspaceUI();
  const updateTask = useUpdateTask();
  const [scope, setScope] = useState<Scope>("open");
  const [filters, setFilters] = useState(EMPTY_FILTERS);

  const completedIds = new Set(
    statuses
      .filter((status) => status.category === "completed")
      .map((status) => status.id),
  );
  const mine = tasks.filter((task) => task.assigneeId === currentUser.id);
  const openMine = mine.filter((task) => !completedIds.has(task.statusId));
  const completedMine = mine.filter((task) => completedIds.has(task.statusId));

  const scoped = filterTasks(scope === "open" ? openMine : completedMine, filters);

  const buckets = [
    {
      id: "overdue",
      label: "En retard",
      icon: CalendarClock,
      color: "#e5534b",
      tasks: scoped.filter((task) => isOverdue(task)),
    },
    {
      id: "today",
      label: "Aujourd'hui",
      icon: CalendarCheck2,
      color: "#d97706",
      tasks: scoped.filter((task) => isDueToday(task)),
    },
    {
      id: "week",
      label: "Cette semaine",
      icon: CalendarClock,
      color: "#0e7490",
      tasks: scoped.filter(
        (task) => isDueThisWeek(task) && !isDueToday(task),
      ),
    },
    {
      id: "later",
      label: "Plus tard",
      icon: CalendarClock,
      color: "#6b6e77",
      tasks: scoped.filter(
        (task) =>
          task.dueDate &&
          !isOverdue(task) &&
          !isDueThisWeek(task) &&
          !isDueToday(task),
      ),
    },
    {
      id: "none",
      label: "Sans échéance",
      icon: Circle,
      color: "#8f919a",
      tasks: scoped.filter((task) => !task.dueDate),
    },
  ].filter((bucket) => bucket.tasks.length > 0);

  const completedStatusId = statuses.find(
    (status) => status.category === "completed",
  )?.id;
  const todoStatusId =
    statuses.find((status) => status.category === "unstarted")?.id ??
    statuses[0]?.id;

  function toggleComplete(task: Task) {
    if (!can("task:write")) return;
    if (completedIds.has(task.statusId)) {
      if (todoStatusId) {
        updateTask.mutate({ taskId: task.id, statusId: todoStatusId });
      }
    } else if (completedStatusId) {
      updateTask.mutate({ taskId: task.id, statusId: completedStatusId });
    }
  }

  return (
    <div className="h-[calc(100svh-48px)] overflow-y-auto">
      <div className="mx-auto max-w-[1040px] px-4 pb-20 pt-6 md:px-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-semibold tracking-[-0.028em]">
              Mes tâches
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[12px] text-muted-foreground">
              {openMine.length} tâche{openMine.length > 1 ? "s" : ""} ouverte
              {openMine.length > 1 ? "s" : ""}
              {openMine.filter(isOverdue).length ? (
                <>
                  <span className="text-subtle">·</span>
                  <span className="font-medium text-danger">
                    {openMine.filter(isOverdue).length} en retard
                  </span>
                </>
              ) : null}
              <span className="text-subtle">·</span>
              <span>{completedMine.length} terminée{completedMine.length > 1 ? "s" : ""}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <UserAvatar member={currentUser} size={26} />
            <Button
              size="sm"
              onClick={() => openCreateTask()}
              disabled={!can("task:write")}
            >
              <Plus className="size-3.5" />
              Nouvelle tâche
            </Button>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <div className="flex h-[29px] items-center rounded-lg border border-border bg-card p-0.5">
            {(
              [
                { value: "open", label: "Ouvertes", count: openMine.length },
                {
                  value: "completed",
                  label: "Terminées",
                  count: completedMine.length,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.value}
                onClick={() => setScope(tab.value)}
                className={cn(
                  "flex h-[24px] items-center gap-1.5 rounded-md px-2.5 text-[11px] font-medium transition",
                  scope === tab.value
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
          <div className="ml-auto flex items-center gap-1.5">
            <SearchInput filters={filters} onChange={setFilters} />
            <FilterButton filters={filters} onChange={setFilters} />
          </div>
        </div>

        {scoped.length === 0 ? (
          <div className="mt-10 flex justify-center">
            <EmptyState
              icon={scope === "open" ? ListChecks : CheckCircle2}
              title={
                hasActiveFilters(filters)
                  ? "Aucune tâche ne correspond"
                  : scope === "open"
                    ? "Rien ne vous est assigné"
                    : "Aucune tâche terminée"
              }
              description={
                hasActiveFilters(filters)
                  ? "Ajustez vos filtres ou effacez la recherche pour retrouver vos tâches."
                  : scope === "open"
                    ? "Prenez une tâche dans un projet ou créez-en une pour commencer votre journée."
                    : "Les tâches terminées apparaîtront ici au fil de votre progression."
              }
              action={
                scope === "open" && can("task:write") ? (
                  <Button size="sm" onClick={() => openCreateTask()}>
                    <Plus className="size-3.5" />
                    Créer une tâche
                  </Button>
                ) : null
              }
            />
          </div>
        ) : (
          <div className="mt-5 flex flex-col gap-5">
            {buckets.map((bucket) => {
              const Icon = bucket.icon;
              return (
                <section key={bucket.id}>
                  <div className="mb-1.5 flex items-center gap-2 px-1">
                    <Icon
                      className="size-3.5"
                      style={{ color: bucket.color }}
                      strokeWidth={1.9}
                    />
                    <h2 className="text-[11.5px] font-semibold text-foreground/90">
                      {bucket.label}
                    </h2>
                    <span className="text-[10px] text-subtle">
                      {bucket.tasks.length}
                    </span>
                  </div>
                  <div className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
                    {bucket.tasks.map((task) => {
                      const project = projectById(task.projectId);
                      const status = statuses.find(
                        (item) => item.id === task.statusId,
                      );
                      const labels = task.labelIds
                        .map((id) => labelById(id))
                        .filter(Boolean);
                      const comments = snapshot.comments.filter(
                        (comment) => comment.taskId === task.id,
                      ).length;
                      const isCompleted = completedIds.has(task.statusId);
                      return (
                        <div
                          key={task.id}
                          onClick={() => openTask(task.id)}
                          className="group flex cursor-pointer items-center gap-3 border-b border-border/70 px-3.5 py-2.5 transition-colors last:border-b-0 hover:bg-surface"
                        >
                          <button
                            onClick={(event) => {
                              event.stopPropagation();
                              toggleComplete(task);
                            }}
                            className="flex size-5 shrink-0 items-center justify-center rounded-full text-subtle transition hover:bg-surface-hover"
                            aria-label={
                              isCompleted
                                ? "Rouvrir la tâche"
                                : "Marquer comme terminée"
                            }
                          >
                            {isCompleted ? (
                              <CheckCircle2 className="size-4 text-success" />
                            ) : (
                              <Circle className="size-4" strokeWidth={1.6} />
                            )}
                          </button>
                          <PriorityIcon priority={task.priority} />
                          <span className="hidden w-[102px] shrink-0 items-center gap-1.5 text-[10px] text-subtle sm:flex">
                            {project ? (
                              <>
                                <ProjectIcon
                                  project={project}
                                  size={13}
                                  className="rounded-[3px]"
                                />
                                <span className="truncate">{project.name}</span>
                              </>
                            ) : null}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-[12px] font-[450] text-foreground">
                            {task.title}
                          </span>
                          <div className="hidden items-center gap-1 lg:flex">
                            {labels.slice(0, 2).map((label) => (
                              <LabelPill
                                key={label!.id}
                                label={label!}
                                size="sm"
                              />
                            ))}
                          </div>
                          <span className="hidden items-center gap-1 text-[9.5px] text-subtle md:flex">
                            {comments ? (
                              <>
                                <MessageSquare className="size-3" />
                                {comments}
                              </>
                            ) : null}
                          </span>
                          <span className="hidden text-[9.5px] text-subtle lg:inline">
                            {PRIORITY_META[task.priority].label}
                          </span>
                          {isCompleted ? (
                            <span className="flex items-center gap-1 text-[9.5px] text-success">
                              <Check className="size-3" />
                              {task.completedAt
                                ? formatDate(task.completedAt, "d MMM")
                                : "Terminée"}
                            </span>
                          ) : (
                            <span
                              className={cn(
                                "w-[76px] text-right text-[9.5px]",
                                isOverdue(task)
                                  ? "font-medium text-danger"
                                  : "text-subtle",
                              )}
                            >
                              {task.dueDate ? formatDueDate(task.dueDate) : "—"}
                            </span>
                          )}
                          <ChevronRight className="size-3.5 shrink-0 text-subtle opacity-0 transition group-hover:opacity-100" />
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
