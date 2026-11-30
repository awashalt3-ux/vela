"use client";

import { useState } from "react";
import {
  Copy,
  Link2,
  MessageSquare,
  MoreHorizontal,
  Plus,
  Trash2,
  UserPlus,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import type { Status, Task } from "@/lib/types";
import {
  cn,
  formatDueDate,
  isOverdue,
  sortByPosition,
} from "@/lib/utils";
import { useWorkspace, useWorkspaceUI } from "@/components/workspace-provider";
import { useDeleteTask, useUpdateTask } from "@/lib/data/queries";
import { PriorityIcon, StatusIcon } from "@/components/common/icons";
import { LabelPill } from "@/components/common/label-pill";
import { UserAvatar } from "@/components/common/user-avatar";
import { EmptyState } from "@/components/common/empty-state";
import { Button } from "@/components/ui/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function ListView({
  projectId,
  tasks,
  hasAnyTasks,
}: {
  projectId: string;
  tasks: Task[];
  hasAnyTasks: boolean;
}) {
  const { statuses, can } = useWorkspace();
  const { openTask, openCreateTask } = useWorkspaceUI();

  if (!tasks.length) {
    return (
      <div className="flex h-full items-center justify-center">
        <EmptyState
          icon={MessageSquare}
          title={hasAnyTasks ? "Aucune tâche ne correspond" : "Aucune tâche pour l'instant"}
          description={
            hasAnyTasks
              ? "Essayez d'ajuster votre recherche ou de retirer un filtre."
              : "Créez votre première tâche pour lancer le projet et suivre son avancement."
          }
          action={
            can("task:write") && !hasAnyTasks ? (
              <Button
                size="sm"
                onClick={() => openCreateTask({ projectId })}
              >
                <Plus className="size-3.5" />
                Nouvelle tâche
              </Button>
            ) : null
          }
        />
      </div>
    );
  }

  const groups = statuses
    .map((status) => ({
      status,
      tasks: sortByPosition(tasks.filter((task) => task.statusId === status.id)),
    }))
    .filter((group) => group.tasks.length > 0);

  return (
    <div className="h-full overflow-y-auto">
      <div className="sticky top-0 z-10 grid h-8 grid-cols-[16px_58px_minmax(0,1fr)_78px_20px] items-center gap-3 border-b border-border bg-card/95 px-4 text-[9.5px] font-medium uppercase tracking-[0.07em] text-subtle backdrop-blur md:grid-cols-[16px_68px_minmax(0,1fr)_140px_28px_84px_44px_24px] md:px-6">
        <span />
        <span>ID</span>
        <span>Tâche</span>
        <span className="hidden md:block">Libellés</span>
        <span className="hidden md:block">Assigné</span>
        <span>Échéance</span>
        <span className="hidden md:block">Comm.</span>
        <span />
      </div>

      {groups.map((group) => (
        <section key={group.status.id}>
          <div className="flex h-9 items-center gap-2 border-b border-border/80 bg-surface px-4 md:px-6">
            <StatusIcon status={group.status} />
            <h2 className="text-[11.5px] font-semibold text-foreground/90">
              {group.status.name}
            </h2>
            <span className="text-[10px] tabular-nums text-subtle">
              {group.tasks.length}
            </span>
            {can("task:write") ? (
              <button
                onClick={() =>
                  openCreateTask({
                    projectId,
                    statusId: group.status.id,
                  })
                }
                className="ml-auto flex size-5 items-center justify-center rounded text-subtle transition hover:bg-surface-hover hover:text-foreground"
                aria-label={`Ajouter dans ${group.status.name}`}
              >
                <Plus className="size-3.5" />
              </button>
            ) : null}
          </div>

          {group.tasks.map((task) => (
            <TaskListRow
              key={task.id}
              task={task}
              status={group.status}
              onOpen={() => openTask(task.id)}
            />
          ))}
        </section>
      ))}

      <div className="h-24" />
    </div>
  );
}

function TaskListRow({
  task,
  status,
  onOpen,
}: {
  task: Task;
  status: Status;
  onOpen: () => void;
}) {
  const {
    workspace,
    memberById,
    projectById,
    labelById,
    snapshot,
    can,
    currentUser,
  } = useWorkspace();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const labels = task.labelIds.map((id) => labelById(id)).filter(Boolean);
  const assignee = memberById(task.assigneeId);
  const project = projectById(task.projectId);
  const commentCount = snapshot.comments.filter(
    (comment) => comment.taskId === task.id,
  ).length;
  const overdue = isOverdue(task);

  return (
    <>
      <ContextMenu>
        <ContextMenuTrigger asChild>
          <div
            onClick={onOpen}
            className="group grid h-10 cursor-pointer grid-cols-[16px_58px_minmax(0,1fr)_78px_20px] items-center gap-3 border-b border-border/70 px-4 transition-colors hover:bg-surface md:grid-cols-[16px_68px_minmax(0,1fr)_140px_28px_84px_44px_24px] md:px-6"
          >
      <PriorityIcon priority={task.priority} />
      <span className="truncate font-mono text-[10px] font-medium text-subtle">
        {task.identifier}
      </span>
      <div className="flex min-w-0 items-center gap-2">
        <span
          className={cn(
            "truncate text-[12px] font-[450] text-foreground",
            task.completedAt && "text-muted-foreground",
          )}
        >
          {task.title}
        </span>
      </div>
      <div className="hidden min-w-0 items-center gap-1 overflow-hidden md:flex">
        {labels.slice(0, 2).map((label) => (
          <LabelPill key={label!.id} label={label!} size="sm" />
        ))}
        {labels.length > 2 ? (
          <span className="text-[9.5px] text-subtle">+{labels.length - 2}</span>
        ) : null}
      </div>
      <div className="hidden md:block">
        <UserAvatar member={assignee} size={20} />
      </div>
      <span
        className={cn(
          "truncate text-[10.5px]",
          overdue ? "font-medium text-danger" : "text-muted-foreground",
        )}
      >
        {task.dueDate ? formatDueDate(task.dueDate) : "—"}
      </span>
      <span className="hidden items-center gap-1 text-[10px] text-subtle md:flex">
        {commentCount ? (
          <>
            <MessageSquare className="size-3" strokeWidth={1.9} />
            {commentCount}
          </>
        ) : null}
      </span>
      <div className="flex justify-end">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              onClick={(event) => event.stopPropagation()}
              className="flex size-6 items-center justify-center rounded text-subtle opacity-0 transition hover:bg-surface-hover hover:text-foreground group-hover:opacity-100 data-[state=open]:opacity-100"
              aria-label="Actions de la tâche"
            >
              <MoreHorizontal className="size-3.5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-[212px]"
            onClick={(event) => event.stopPropagation()}
          >
            <DropdownMenuLabel>{task.identifier}</DropdownMenuLabel>
            <DropdownMenuItem onSelect={onOpen}>
              <UserRound />
              Ouvrir la tâche
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() =>
                void navigator.clipboard.writeText(task.identifier).then(() =>
                  toast.success(`${task.identifier} copié`),
                )
              }
            >
              <Copy />
              Copier l'identifiant
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() =>
                void navigator.clipboard
                  .writeText(
                    project
                      ? `${window.location.origin}/w/${workspace.slug}/p/${project.slug}#${task.identifier}`
                      : window.location.href,
                  )
                  .then(() => toast.success("Lien copié"))
              }
            >
              <Link2 />
              Copier le lien
            </DropdownMenuItem>
            {can("task:write") ? (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onSelect={() =>
                    updateTask.mutate({
                      taskId: task.id,
                      assigneeId: currentUser.id,
                    })
                  }
                >
                  <UserPlus />
                  M'assigner la tâche
                </DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <span className="sr-only">{status.name}</span>
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent className="w-[220px]">
          <ContextMenuLabel>{task.identifier}</ContextMenuLabel>
          <ContextMenuItem onSelect={onOpen}>
            <UserRound />
            Ouvrir la tâche
          </ContextMenuItem>
          {can("task:write") ? (
            <ContextMenuItem
              onSelect={() =>
                updateTask.mutate({
                  taskId: task.id,
                  assigneeId: currentUser.id,
                })
              }
            >
              <UserPlus />
              M&apos;assigner la tâche
            </ContextMenuItem>
          ) : null}
          {can("task:delete") ? (
            <>
              <ContextMenuSeparator />
              <ContextMenuItem
                destructive
                onSelect={() => setDeleteOpen(true)}
              >
                <Trash2 />
                Supprimer la tâche
              </ContextMenuItem>
            </>
          ) : null}
        </ContextMenuContent>
      </ContextMenu>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer cette tâche ?</AlertDialogTitle>
            <AlertDialogDescription>
              « {task.title} » et ses commentaires seront définitivement
              supprimés.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              className="bg-danger text-danger-foreground hover:bg-danger/90"
              disabled={deleteTask.isPending}
              onClick={() =>
                deleteTask.mutate(task.id, {
                  onSuccess: () =>
                    toast.success(`${task.identifier} supprimé`),
                })
              }
            >
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
