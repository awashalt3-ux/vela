"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  CircleDotDashed,
  Clock3,
  FolderKanban,
  ListTodo,
  Plus,
  Sparkles,
  Users,
} from "lucide-react";
import type { Activity } from "@/lib/types";
import {
  cn,
  formatDate,
  formatDueDate,
  formatRelativeTime,
  getGreeting,
  isDueThisWeek,
  isOverdue,
  PRIORITY_ORDER,
} from "@/lib/utils";
import { useWorkspace, useWorkspaceUI } from "@/components/workspace-provider";
import { ProjectIcon } from "@/components/common/project-icon";
import { UserAvatar } from "@/components/common/user-avatar";
import { StatusIcon, PriorityIcon } from "@/components/common/icons";
import { EmptyState } from "@/components/common/empty-state";
import { ProjectContextMenu } from "@/components/projects/project-context-menu";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

export function OverviewPage() {
  const {
    workspace,
    snapshot,
    currentUser,
    activeProjects,
    activeMembers,
    tasks,
    statuses,
    memberById,
    projectById,
    can,
  } = useWorkspace();
  const { openTask, openCreateTask, openCreateProject } = useWorkspaceUI();
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
  }, []);

  const completedStatusIds = new Set(
    statuses
      .filter((status) => status.category === "completed")
      .map((status) => status.id),
  );
  const openTasks = tasks.filter(
    (task) => !completedStatusIds.has(task.statusId),
  );
  const inProgress = tasks.filter(
    (task) =>
      statuses.find((status) => status.id === task.statusId)?.category ===
      "started",
  );
  const dueThisWeek = openTasks.filter((task) => isDueThisWeek(task));
  const overdue = openTasks.filter((task) => isOverdue(task));
  const completedCount = tasks.length - openTasks.length;
  const completion = tasks.length
    ? Math.round((completedCount / tasks.length) * 100)
    : 0;
  const urgentCount = openTasks.filter(
    (task) => task.priority === "urgent",
  ).length;

  const upcoming = openTasks
    .filter((task) => task.dueDate)
    .sort(
      (a, b) =>
        new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime(),
    )
    .slice(0, 5);

  const recentActivities = snapshot.activities.slice(0, 6);

  const teamLoad = activeMembers
    .map((member) => ({
      member,
      count: openTasks.filter((task) => task.assigneeId === member.id).length,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
  const maxLoad = Math.max(1, ...teamLoad.map((item) => item.count));

  const greeting = now ? getGreeting(now) : "Bonjour";
  const dateLabel = now
    ? format(now, "EEEE d MMMM", { locale: fr })
    : "aujourd'hui";
  const formattedDate =
    dateLabel.charAt(0).toUpperCase() + dateLabel.slice(1);

  function openNewTask() {
    if (activeProjects[0]) {
      openCreateTask({ projectId: activeProjects[0].id });
    } else {
      openCreateProject();
    }
  }

  return (
    <div className="h-[calc(100svh-48px)] overflow-y-auto">
      <div className="mx-auto max-w-[1200px] px-4 pb-16 pt-6 md:px-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[10.5px] text-subtle">
              <span className="flex items-center gap-1.5">
                <span className="live-dot size-1.5 rounded-full bg-success" />
                {activeMembers.length} membres actifs
              </span>
              <span className="text-subtle">·</span>
              <span>{formattedDate}</span>
            </div>
            <h1 className="mt-2 text-[24px] font-semibold tracking-[-0.03em] text-foreground">
              {greeting}, {currentUser.name.split(" ")[0]}
            </h1>
            <p className="mt-1 text-[12.5px] text-muted-foreground">
              Voici ce qui avance chez{" "}
              <span className="font-medium text-foreground/80">
                {workspace.name}
              </span>{" "}
              aujourd'hui.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {can("project:create") ? (
              <Button variant="secondary" size="sm" onClick={openCreateProject}>
                <FolderKanban className="size-3.5" />
                Nouveau projet
              </Button>
            ) : null}
            {can("task:write") ? (
              <Button size="sm" onClick={openNewTask}>
                <Plus className="size-3.5" />
                Nouvelle tâche
              </Button>
            ) : null}
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Tâches ouvertes"
            value={String(openTasks.length)}
            icon={ListTodo}
            tint="var(--primary)"
            tintBg="var(--primary-soft)"
            footnote={
              urgentCount
                ? `dont ${urgentCount} urgente${urgentCount > 1 ? "s" : ""}`
                : "Aucune urgence en cours"
            }
            footnoteColor={urgentCount ? "text-danger-text" : "text-subtle"}
          />
          <StatCard
            label="En cours"
            value={String(inProgress.length)}
            icon={CircleDotDashed}
            tint="var(--warning-text)"
            tintBg="var(--warning-soft)"
            footnote={`sur ${openTasks.length} tâches ouvertes`}
          />
          <StatCard
            label="Cette semaine"
            value={String(dueThisWeek.length)}
            icon={CalendarClock}
            tint="var(--primary)"
            tintBg="var(--primary-soft)"
            footnote={
              overdue.length
                ? `${overdue.length} en retard`
                : "Tout est dans les temps"
            }
            footnoteColor={overdue.length ? "text-danger-text" : "text-success-text"}
          />
          <StatCard
            label="Complétion"
            value={`${completion}%`}
            icon={CheckCircle2}
            tint="var(--success)"
            tintBg="var(--success-soft)"
            footnote={`${completedCount} sur ${tasks.length} tâches terminées`}
          >
            <Progress
              value={completion}
              className="mt-3 h-1 bg-muted"
              indicatorClassName="bg-success"
            />
          </StatCard>
        </div>

        <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
          <section className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div className="flex items-center gap-2">
                <FolderKanban className="size-3.5 text-subtle" strokeWidth={1.8} />
                <h2 className="text-[12px] font-semibold tracking-[-0.005em]">
                  Vos projets
                </h2>
                <span className="text-[10px] text-subtle">
                  {activeProjects.length}
                </span>
              </div>
              {can("project:create") ? (
                <button
                  onClick={openCreateProject}
                  className="flex h-6 items-center gap-1 rounded px-1.5 text-[10.5px] font-medium text-subtle transition hover:bg-surface-hover hover:text-foreground"
                >
                  <Plus className="size-3" />
                  Nouveau
                </button>
              ) : null}
            </div>
            {activeProjects.length === 0 ? (
              <EmptyState
                compact
                icon={FolderKanban}
                title="Aucun projet"
                description="Créez votre premier projet pour organiser vos tâches."
                action={
                  <Button size="sm" onClick={openCreateProject}>
                    <Plus className="size-3.5" />
                    Créer un projet
                  </Button>
                }
              />
            ) : (
              <div className="divide-y divide-border/80">
                {activeProjects.map((project) => {
                  const projectTasks = tasks.filter(
                    (task) => task.projectId === project.id,
                  );
                  const done = projectTasks.filter((task) =>
                    completedStatusIds.has(task.statusId),
                  ).length;
                  const progress = projectTasks.length
                    ? Math.round((done / projectTasks.length) * 100)
                    : 0;
                  const assignees = Array.from(
                    new Set(
                      projectTasks
                        .map((task) => task.assigneeId)
                        .filter((id): id is string => Boolean(id)),
                    ),
                  )
                    .slice(0, 3)
                    .map((id) => memberById(id))
                    .filter(Boolean);
                  return (
                    <ProjectContextMenu key={project.id} project={project}>
                      <Link
                        href={`/w/${workspace.slug}/p/${project.slug}`}
                        className="group flex items-center gap-3 px-4 py-3 transition hover:bg-surface"
                      >
                        <ProjectIcon project={project} size={30} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-[12px] font-medium text-foreground">
                              {project.name}
                            </span>
                            <span className="ml-auto text-[10px] tabular-nums text-subtle">
                              {progress}%
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center gap-2">
                            <Progress
                              value={progress}
                              className="h-1 max-w-[220px]"
                              indicatorClassName="bg-success"
                            />
                            <span className="hidden text-[9.5px] text-subtle sm:inline">
                              {done}/{projectTasks.length}
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center gap-2 text-[9.5px] text-subtle">
                            <span className="flex -space-x-1">
                              {assignees.map((member) => (
                                <UserAvatar
                                  key={member!.id}
                                  member={member}
                                  size={14}
                                  ring
                                />
                              ))}
                              {assignees.length === 0 ? (
                                <span>Pas encore de contributeur</span>
                              ) : null}
                            </span>
                            {project.targetDate ? (
                              <span className="ml-1 flex items-center gap-1">
                                <CalendarDays className="size-2.5" />
                                {formatDate(project.targetDate, "d MMM")}
                              </span>
                            ) : null}
                          </div>
                        </div>
                        <ChevronRight className="size-3.5 shrink-0 text-subtle opacity-0 transition group-hover:opacity-100" />
                      </Link>
                    </ProjectContextMenu>
                  );
                })}
              </div>
            )}
          </section>

          <section className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div className="flex items-center gap-2">
                <Sparkles className="size-3.5 text-subtle" strokeWidth={1.8} />
                <h2 className="text-[12px] font-semibold">Activité récente</h2>
              </div>
              <Link
                href={`/w/${workspace.slug}/inbox`}
                className="text-[10.5px] font-medium text-subtle transition hover:text-foreground"
              >
                Tout voir
              </Link>
            </div>
            <div className="px-4 py-3">
              {recentActivities.length ? (
                <div className="relative flex flex-col gap-0.5">
                  <div className="absolute bottom-3 left-[13px] top-3 w-px bg-border" />
                  {recentActivities.map((activity) => (
                    <ActivityLine
                      key={activity.id}
                      activity={activity}
                      onOpenTask={openTask}
                    />
                  ))}
                </div>
              ) : (
                <p className="py-8 text-center text-[11.5px] text-subtle">
                  L'activité de l'équipe apparaîtra ici.
                </p>
              )}
            </div>
          </section>
        </div>

        <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
          <section className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div className="flex items-center gap-2">
                <CalendarClock className="size-3.5 text-subtle" strokeWidth={1.8} />
                <h2 className="text-[12px] font-semibold">Échéances à venir</h2>
              </div>
              <Link
                href={`/w/${workspace.slug}/my-tasks`}
                className="text-[10.5px] font-medium text-subtle transition hover:text-foreground"
              >
                Mes tâches
              </Link>
            </div>
            {upcoming.length ? (
              <div className="divide-y divide-border/70">
                {upcoming.map((task) => {
                  const project = projectById(task.projectId);
                  const assignee = memberById(task.assigneeId);
                  const late = isOverdue(task);
                  return (
                    <button
                      key={task.id}
                      onClick={() => openTask(task.id)}
                      className="group flex w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-surface"
                    >
                      <div
                        className={cn(
                          "flex w-[38px] shrink-0 flex-col items-center justify-center rounded-md border py-1",
                          late
                            ? "border-danger/20 bg-danger-soft/50"
                            : "border-border bg-surface/60",
                        )}
                      >
                        <span
                          className={cn(
                            "text-[9px] font-medium uppercase tracking-wider",
                            late ? "text-danger" : "text-subtle",
                          )}
                        >
                          {format(new Date(task.dueDate!), "MMM", { locale: fr })}
                        </span>
                        <span
                          className={cn(
                            "text-[13px] font-semibold leading-none tabular-nums",
                            late ? "text-danger" : "text-foreground",
                          )}
                        >
                          {format(new Date(task.dueDate!), "d")}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[11.8px] font-medium text-foreground/90">
                          {task.title}
                        </p>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[9.5px] text-subtle">
                          <PriorityIcon priority={task.priority} />
                          {project ? (
                            <>
                              <ProjectIcon
                                project={project}
                                size={11}
                                className="rounded-[2px]"
                              />
                              <span className="truncate">{project.name}</span>
                            </>
                          ) : null}
                          <span className="text-subtle/40">·</span>
                          <span className={late ? "text-danger" : undefined}>
                            {late ? "En retard" : formatDueDate(task.dueDate)}
                          </span>
                        </div>
                      </div>
                      {assignee ? <UserAvatar member={assignee} size={20} /> : null}
                      <ChevronRight className="size-3.5 text-subtle opacity-0 transition group-hover:opacity-100" />
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="py-10 text-center text-[11.5px] text-subtle">
                Aucune échéance planifiée.
              </p>
            )}
          </section>

          <section className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div className="flex items-center gap-2">
                <Users className="size-3.5 text-subtle" strokeWidth={1.8} />
                <h2 className="text-[12px] font-semibold">Charge de l'équipe</h2>
              </div>
              <span className="text-[10px] text-subtle">
                {activeMembers.length} membres
              </span>
            </div>
            <div className="flex flex-col gap-3 px-4 py-4">
              {teamLoad.map(({ member, count }) => (
                <div key={member.id} className="flex items-center gap-2.5">
                  <UserAvatar member={member} size={24} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[11.5px] font-medium">
                        {member.name}
                        {member.id === currentUser.id ? (
                          <span className="ml-1 text-[9.5px] font-normal text-subtle">
                            (vous)
                          </span>
                        ) : null}
                      </span>
                      <span className="text-[9.5px] tabular-nums text-subtle">
                        {count} tâche{count > 1 ? "s" : ""}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-accent">
                      <div
                        className="h-full rounded-full bg-primary/70"
                        style={{
                          width: `${Math.max(4, (count / maxLoad) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="border-t border-border bg-surface/40 px-4 py-2">
              <Link
                href={`/w/${workspace.slug}/settings?tab=members`}
                className="flex items-center justify-between text-[10.5px] font-medium text-subtle transition hover:text-foreground"
              >
                Gérer les membres
                <ArrowUpRight className="size-3" />
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  tint,
  tintBg,
  footnote,
  footnoteColor,
  children,
}: {
  label: string;
  value: string;
  icon: typeof ListTodo;
  tint: string;
  tintBg: string;
  footnote: string;
  footnoteColor?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-card">
      <div className="flex items-center justify-between">
        <span className="text-[10.5px] font-medium text-muted-foreground">
          {label}
        </span>
        <span
          className="flex size-6 items-center justify-center rounded-md"
          style={{ backgroundColor: tintBg, color: tint }}
        >
          <Icon className="size-3.5" strokeWidth={1.9} />
        </span>
      </div>
      <div className="mt-2 text-[26px] font-semibold leading-none tracking-[-0.035em] tabular-nums text-foreground">
        {value}
      </div>
      {children}
      <p
        className={cn(
          "mt-2 text-[10px] text-subtle",
          footnoteColor,
          children && "mt-2.5",
        )}
      >
        {footnote}
      </p>
    </div>
  );
}

function ActivityLine({
  activity,
  onOpenTask,
}: {
  activity: Activity;
  onOpenTask: (id: string) => void;
}) {
  const { memberById, projectById } = useWorkspace();
  const actor = memberById(activity.actorId);
  const project = activity.projectId
    ? projectById(activity.projectId)
    : undefined;

  const text = (() => {
    switch (activity.action) {
      case "created":
        return activity.field === "projet"
          ? "a créé un projet"
          : "a créé une tâche";
      case "moved":
        return `a déplacé une tâche vers ${activity.toValue ?? "un autre statut"}`;
      case "completed":
        return "a terminé une tâche";
      case "assigned":
        return `a assigné une tâche à ${activity.toValue ?? "un membre"}`;
      case "priority_changed":
        return `a passé une priorité en ${activity.toValue ?? "—"}`;
      case "due_changed":
        return "a ajusté une échéance";
      case "commented":
        return "a commenté une tâche";
      case "attached":
        return "a joint un fichier";
      case "renamed":
        return "a renommé une tâche";
      case "described":
        return "a détaillé une tâche";
      default:
        return "a mis à jour le travail";
    }
  })();

  return (
    <button
      onClick={() => activity.taskId && onOpenTask(activity.taskId)}
      disabled={!activity.taskId}
      className={cn(
        "group relative z-10 flex items-start gap-2.5 rounded-lg px-1 py-1.5 text-left transition",
        activity.taskId && "hover:bg-surface/80",
      )}
    >
      <span className="mt-0.5 rounded-full ring-2 ring-card">
        <UserAvatar member={actor} size={24} />
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="text-[11px] leading-[1.45] text-muted-foreground">
          <span className="font-medium text-foreground/90">
            {actor?.name ?? "Un membre"}
          </span>{" "}
          {text}
        </p>
        <div className="mt-0.5 flex items-center gap-1.5 text-[9.5px] text-subtle">
          {project ? <span className="truncate">{project.name}</span> : null}
          {project ? <span className="text-subtle/40">·</span> : null}
          <span>{formatRelativeTime(activity.createdAt)}</span>
        </div>
      </div>
      {activity.taskId ? (
        <ArrowRight className="mt-1 size-3 shrink-0 text-subtle opacity-0 transition group-hover:opacity-100" />
      ) : null}
    </button>
  );
}
