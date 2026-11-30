"use client";

import { useMemo, useState } from "react";
import {
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from "date-fns";
import { fr } from "date-fns/locale";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
} from "lucide-react";
import type { Task } from "@/lib/types";
import { cn, formatDueDate, isOverdue, PRIORITY_ORDER } from "@/lib/utils";
import { useWorkspace, useWorkspaceUI } from "@/components/workspace-provider";
import { PriorityIcon } from "@/components/common/icons";
import { UserAvatar } from "@/components/common/user-avatar";
import { EmptyState } from "@/components/common/empty-state";

const WEEKDAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function dayKey(date: Date) {
  return format(date, "yyyy-MM-dd");
}

export function CalendarView({
  projectId,
  tasks,
}: {
  projectId: string;
  tasks: Task[];
}) {
  const { projectById, can } = useWorkspace();
  const { openTask, openCreateTask } = useWorkspaceUI();
  const [mode, setMode] = useState<"month" | "week">("month");
  const [anchor, setAnchor] = useState(() => new Date());

  const tasksByDay = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const task of tasks) {
      if (!task.dueDate) continue;
      const key = dayKey(new Date(task.dueDate));
      map.set(key, [...(map.get(key) ?? []), task]);
    }
    for (const [key, list] of map) {
      map.set(
        key,
        [...list].sort(
          (a, b) =>
            PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] ||
            a.title.localeCompare(b.title),
        ),
      );
    }
    return map;
  }, [tasks]);

  const withoutDue = tasks.filter((task) => !task.dueDate).length;

  function navigate(direction: -1 | 1) {
    setAnchor((previous) =>
      mode === "month"
        ? direction === 1
          ? addMonths(previous, 1)
          : subMonths(previous, 1)
        : direction === 1
          ? addWeeks(previous, 1)
          : subWeeks(previous, 1),
    );
  }

  const title =
    mode === "month"
      ? capitalize(format(anchor, "MMMM yyyy", { locale: fr }))
      : `Semaine du ${format(
          startOfWeek(anchor, { weekStartsOn: 1 }),
          "d MMM",
          { locale: fr },
        )} au ${format(endOfWeek(anchor, { weekStartsOn: 1 }), "d MMM yyyy", {
          locale: fr,
        })}`;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2 md:px-6">
        <div className="flex items-baseline gap-2.5">
          <h2 className="text-[13px] font-semibold tracking-[-0.01em]">
            {title}
          </h2>
          <span className="text-[10.5px] text-subtle">
            {tasks.length} tâche{tasks.length > 1 ? "s" : ""}
            {withoutDue ? ` · ${withoutDue} sans échéance` : ""}
          </span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <div className="flex h-7 items-center rounded-md border border-border bg-card">
            <button
              onClick={() => navigate(-1)}
              className="flex size-7 items-center justify-center rounded-l-md text-muted-foreground transition hover:bg-surface-hover hover:text-foreground"
              aria-label="Période précédente"
            >
              <ChevronLeft className="size-3.5" />
            </button>
            <button
              onClick={() => setAnchor(new Date())}
              className="h-7 border-x border-border px-2 text-[10.5px] font-medium text-muted-foreground transition hover:bg-surface-hover hover:text-foreground"
            >
              Aujourd'hui
            </button>
            <button
              onClick={() => navigate(1)}
              className="flex size-7 items-center justify-center rounded-r-md text-muted-foreground transition hover:bg-surface-hover hover:text-foreground"
              aria-label="Période suivante"
            >
              <ChevronRight className="size-3.5" />
            </button>
          </div>
          <div className="flex h-7 items-center rounded-md border border-border bg-surface-hover p-0.5">
            {(
              [
                { value: "month", label: "Mois" },
                { value: "week", label: "Semaine" },
              ] as const
            ).map((item) => (
              <button
                key={item.value}
                onClick={() => setMode(item.value)}
                className={cn(
                  "h-6 rounded px-2 text-[10.5px] font-medium transition",
                  mode === item.value
                    ? "bg-card text-foreground shadow-[0_1px_2px_rgb(var(--shadow-rgb)/0.08)]"
                    : "text-subtle hover:text-foreground",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-auto">
        {mode === "month" ? (
          <MonthGrid
            anchor={anchor}
            tasksByDay={tasksByDay}
            projectId={projectId}
            onCreate={(date) => {
              if (!can("task:write")) return;
              openCreateTask({ projectId, dueDate: date.toISOString() });
            }}
            onOpenTask={(task) => openTask(task.id)}
            onShowMore={(date) => {
              setAnchor(date);
              setMode("week");
            }}
          />
        ) : (
          <WeekGrid
            anchor={anchor}
            tasksByDay={tasksByDay}
            projectId={projectId}
            onCreate={(date) => {
              if (!can("task:write")) return;
              openCreateTask({ projectId, dueDate: date.toISOString() });
            }}
            onOpenTask={(task) => openTask(task.id)}
          />
        )}
      </div>
    </div>
  );
}

function MonthGrid({
  anchor,
  tasksByDay,
  projectId,
  onCreate,
  onOpenTask,
  onShowMore,
}: {
  anchor: Date;
  tasksByDay: Map<string, Task[]>;
  projectId: string;
  onCreate: (date: Date) => void;
  onOpenTask: (task: Task) => void;
  onShowMore: (date: Date) => void;
}) {
  const { projectById, can } = useWorkspace();
  const start = startOfWeek(startOfMonth(anchor), { weekStartsOn: 1 });
  const end = endOfWeek(endOfMonth(anchor), { weekStartsOn: 1 });
  const days: Date[] = [];
  let cursor = start;
  while (cursor <= end) {
    days.push(cursor);
    cursor = new Date(cursor.getTime() + 24 * 60 * 60 * 1000);
  }
  const weeks = Math.ceil(days.length / 7);

  return (
    <div className="min-w-[680px]">
      <div className="grid grid-cols-7 border-b border-border bg-surface">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="px-2 py-1.5 text-center text-[9.5px] font-medium uppercase tracking-[0.07em] text-subtle"
          >
            {day}
          </div>
        ))}
      </div>
      <div
        className="grid grid-cols-7"
        style={{ gridTemplateRows: `repeat(${weeks}, minmax(108px, 1fr))` }}
      >
        {days.map((day) => {
          const dayTasks = tasksByDay.get(dayKey(day)) ?? [];
          const inMonth = isSameMonth(day, anchor);
          const today = isToday(day);
          const visible = dayTasks.slice(0, 3);
          const remaining = dayTasks.length - visible.length;

          return (
            <div
              key={day.toISOString()}
              className={cn(
                "group relative min-h-[108px] border-b border-r border-border/80 p-1.5 transition-colors last:border-r-0 hover:bg-surface",
                !inMonth && "bg-surface/70",
              )}
            >
              <div className="flex h-6 items-center justify-between">
                <span
                  className={cn(
                    "flex size-[21px] items-center justify-center rounded-full text-[10.5px] font-medium tabular-nums",
                    today
                      ? "bg-inverse font-semibold text-inverse-foreground"
                      : inMonth
                        ? "text-muted-foreground"
                        : "text-subtle",
                  )}
                >
                  {format(day, "d")}
                </span>
                {can("task:write") ? (
                  <button
                    onClick={() => onCreate(day)}
                    className="flex size-[18px] items-center justify-center rounded text-subtle opacity-0 transition hover:bg-surface-hover hover:text-foreground group-hover:opacity-100"
                    aria-label={`Créer une tâche le ${format(day, "d MMMM", {
                      locale: fr,
                    })}`}
                  >
                    <Plus className="size-3" />
                  </button>
                ) : null}
              </div>

              <div className="mt-1 flex flex-col gap-[3px]">
                {visible.map((task) => {
                  const project = projectById(task.projectId);
                  const color = project?.color ?? "var(--primary)";
                  return (
                    <button
                      key={task.id}
                      onClick={() => onOpenTask(task)}
                      className={cn(
                        "flex h-[19px] w-full items-center gap-1 truncate rounded-[4px] border px-1 text-left text-[9.5px] font-medium text-foreground/80 transition hover:brightness-[0.97]",
                        task.completedAt && "text-muted-foreground line-through",
                        isOverdue(task) && "ring-1 ring-danger/25",
                      )}
                      style={{
                        backgroundColor: `${color}0f`,
                        borderColor: `${color}22`,
                      }}
                      title={task.title}
                    >
                      <span
                        className="size-[4px] shrink-0 rounded-full"
                        style={{ backgroundColor: color }}
                      />
                      <span className="truncate">{task.title}</span>
                    </button>
                  );
                })}
                {remaining > 0 ? (
                  <button
                    onClick={() => onShowMore(day)}
                    className="h-[17px] pl-1 text-left text-[9.5px] font-medium text-subtle transition hover:text-foreground"
                  >
                    +{remaining} autre{remaining > 1 ? "s" : ""}
                  </button>
                ) : null}
              </div>

              {!inMonth ? (
                <span className="pointer-events-none absolute inset-0 bg-card/30" />
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function WeekGrid({
  anchor,
  tasksByDay,
  projectId,
  onCreate,
  onOpenTask,
}: {
  anchor: Date;
  tasksByDay: Map<string, Task[]>;
  projectId: string;
  onCreate: (date: Date) => void;
  onOpenTask: (task: Task) => void;
}) {
  const { projectById, memberById, can } = useWorkspace();
  const start = startOfWeek(anchor, { weekStartsOn: 1 });
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });

  return (
    <div className="min-w-[760px]">
      <div className="grid grid-cols-7 border-b border-border bg-surface">
        {days.map((day, index) => (
          <div
            key={day.toISOString()}
            className={cn(
              "flex items-center justify-center gap-2 border-r border-border/70 px-2 py-2 last:border-r-0",
              isToday(day) && "bg-primary-soft/40",
            )}
          >
            <span className="text-[9.5px] font-medium uppercase tracking-[0.07em] text-subtle">
              {WEEKDAYS[index]}
            </span>
            <span
              className={cn(
                "flex size-[22px] items-center justify-center rounded-full text-[11px] font-medium tabular-nums",
                isToday(day)
                  ? "bg-inverse text-inverse-foreground"
                  : "text-muted-foreground",
              )}
            >
              {format(day, "d")}
            </span>
          </div>
        ))}
      </div>

      <div className="grid min-h-[calc(100svh-190px)] grid-cols-7">
        {days.map((day) => {
          const dayTasks = tasksByDay.get(dayKey(day)) ?? [];
          return (
            <div
              key={day.toISOString()}
              className={cn(
                "flex min-h-[420px] flex-col border-r border-border/70 p-1.5 last:border-r-0",
                isToday(day) && "bg-primary-soft/15",
              )}
            >
              <div className="flex flex-col gap-1.5">
                {dayTasks.map((task) => {
                  const project = projectById(task.projectId);
                  const assignee = memberById(task.assigneeId);
                  const color = project?.color ?? "var(--primary)";
                  return (
                    <button
                      key={task.id}
                      onClick={() => onOpenTask(task)}
                      className="group/task relative overflow-hidden rounded-md border border-border bg-card px-2 py-1.5 text-left shadow-card transition hover:border-border-strong hover:shadow-card-hover"
                    >
                      <span
                        className="absolute inset-y-0 left-0 w-[2.5px]"
                        style={{ backgroundColor: color }}
                      />
                      <div className="flex items-center gap-1 pl-1">
                        <PriorityIcon priority={task.priority} />
                        <span className="text-[8.5px] font-medium text-subtle">
                          {task.identifier}
                        </span>
                        {assignee ? (
                          <span className="ml-auto">
                            <UserAvatar member={assignee} size={15} />
                          </span>
                        ) : null}
                      </div>
                      <p
                        className={cn(
                          "mt-1 pl-1 text-[10.5px] font-medium leading-[1.35] text-foreground",
                          task.completedAt && "text-muted-foreground line-through",
                        )}
                      >
                        {task.title}
                      </p>
                      {task.dueDate ? (
                        <span className="mt-1 block pl-1 text-[9px] text-subtle">
                          {formatDueDate(task.dueDate)}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {can("task:write") ? (
                <button
                  onClick={() => onCreate(day)}
                  className="mt-1.5 flex h-7 items-center justify-center gap-1 rounded-md border border-dashed border-transparent text-[10px] text-subtle opacity-0 transition hover:border-border-strong hover:bg-card hover:text-foreground group-hover:opacity-100"
                >
                  <Plus className="size-3" />
                  Ajouter
                </button>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
