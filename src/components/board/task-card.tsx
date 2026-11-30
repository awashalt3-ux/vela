"use client";

import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  CalendarDays,
  Check,
  Copy,
  Flag,
  Link2,
  MessageSquare,
  MoreHorizontal,
  Paperclip,
  Trash2,
  UserRound,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import type { Task } from "@/lib/types";
import {
  cn,
  formatDueDate,
  isOverdue,
  PRIORITIES,
  PRIORITY_META,
} from "@/lib/utils";
import { useWorkspace, useWorkspaceUI } from "@/components/workspace-provider";
import { useDeleteTask, useUpdateTask } from "@/lib/data/queries";
import { PriorityIcon } from "@/components/common/icons";
import { LabelPill } from "@/components/common/label-pill";
import { UserAvatar } from "@/components/common/user-avatar";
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
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function TaskCard({ task }: { task: Task }) {
  const { snapshot, workspace, memberById, projectById, labelById, currentUser, can } =
    useWorkspace();
  const { openTask } = useWorkspaceUI();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const canWrite = can("task:write");
  const canDelete = can("task:delete");

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    data: { type: "task", statusId: task.statusId },
    disabled: !canWrite,
  });

  const assignee = memberById(task.assigneeId);
  const project = projectById(task.projectId);
  const taskLabels = task.labelIds
    .map((id) => labelById(id))
    .filter(Boolean);
  const commentCount = snapshot.comments.filter(
    (comment) => comment.taskId === task.id,
  ).length;
  const attachmentCount = snapshot.attachments.filter(
    (attachment) => attachment.taskId === task.id,
  ).length;
  const overdue = isOverdue(task);

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 20 : undefined,
  };

  function copyIdentifier() {
    void navigator.clipboard.writeText(task.identifier).then(() => {
      toast.success(`${task.identifier} copié`);
    });
  }

  function copyLink() {
    const url = project
      ? `${window.location.origin}/w/${workspace.slug}/p/${project.slug}#${task.identifier}`
      : window.location.href;
    void navigator.clipboard.writeText(url).then(() => {
      toast.success("Lien de la tâche copié");
    });
  }

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div
          ref={setNodeRef}
          style={style}
          {...attributes}
          {...listeners}
          onClick={() => {
            if (!isDragging) openTask(task.id);
          }}
          className={cn(
            "group relative rounded-[10px] border border-border bg-card px-2.5 py-2.5 shadow-card outline-none transition-[box-shadow,border-color,opacity] duration-150",
            "hover:border-border-strong hover:shadow-card-hover",
            canWrite && "cursor-grab active:cursor-grabbing",
            isDragging && "opacity-35",
            "focus-visible:ring-2 focus-visible:ring-ring/30",
          )}
        >
          <div className="flex items-center gap-1.5">
            <PriorityIcon priority={task.priority} />
            <span className="text-[10px] font-medium tracking-[0.01em] text-subtle">
              {task.identifier}
            </span>
            <div className="ml-auto flex items-center gap-1">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={(event) => event.stopPropagation()}
                    className="flex size-5 items-center justify-center rounded text-subtle opacity-0 transition hover:bg-surface-hover hover:text-foreground group-hover:opacity-100 data-[state=open]:opacity-100"
                    aria-label="Actions de la tâche"
                  >
                    <MoreHorizontal className="size-3.5" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="w-[216px]"
                  onClick={(event) => event.stopPropagation()}
                >
                  <DropdownMenuLabel>{task.identifier}</DropdownMenuLabel>
                  <DropdownMenuItem onSelect={() => openTask(task.id)}>
                    <UserRound />
                    Ouvrir la tâche
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={copyIdentifier}>
                    <Copy />
                    Copier l'identifiant
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={copyLink}>
                    <Link2 />
                    Copier le lien
                  </DropdownMenuItem>
                  {canWrite ? (
                    <>
                      <DropdownMenuSeparator />
                      {task.assigneeId ? (
                        <DropdownMenuItem
                          onSelect={() =>
                            updateTask.mutate({
                              taskId: task.id,
                              assigneeId: null,
                            })
                          }
                        >
                          <UserPlus />
                          Retirer l'assignation
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem
                          onSelect={() => {
                            updateTask.mutate({
                              taskId: task.id,
                              assigneeId: currentUser.id,
                            });
                            toast.success("Tâche assignée à vous");
                          }}
                        >
                          <UserPlus />
                          M'assigner la tâche
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuSub>
                        <DropdownMenuSubTrigger>
                          <Flag />
                          Priorité
                        </DropdownMenuSubTrigger>
                        <DropdownMenuSubContent>
                          {PRIORITIES.map((priority) => (
                            <DropdownMenuItem
                              key={priority}
                              onSelect={() =>
                                updateTask.mutate({
                                  taskId: task.id,
                                  priority,
                                })
                              }
                            >
                              <PriorityIcon priority={priority} />
                              <span className="flex-1">
                                {PRIORITY_META[priority].label}
                              </span>
                              {priority === task.priority ? (
                                <Check className="ml-auto size-3.5 text-primary" />
                              ) : null}
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuSubContent>
                      </DropdownMenuSub>
                    </>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          <p
            className={cn(
              "mt-1.5 line-clamp-2 text-[12.5px] font-[480] leading-[1.42] tracking-[-0.005em] text-foreground",
              task.completedAt && "text-muted-foreground",
            )}
          >
            {task.title}
          </p>

          {taskLabels.length ? (
            <div className="mt-2 flex flex-wrap gap-1 overflow-hidden">
              {taskLabels.slice(0, 2).map((label) => (
                <LabelPill key={label!.id} label={label!} size="sm" />
              ))}
              {taskLabels.length > 2 ? (
                <span className="inline-flex h-[19px] items-center rounded-full border border-border px-1.5 text-[9.5px] font-medium text-subtle">
                  +{taskLabels.length - 2}
                </span>
              ) : null}
            </div>
          ) : null}

          <div className="mt-2.5 flex min-h-[19px] items-center gap-2.5">
            {task.dueDate ? (
              <span
                className={cn(
                  "flex items-center gap-1 text-[10px] font-medium",
                  overdue ? "text-danger" : "text-subtle",
                )}
              >
                <CalendarDays className="size-3" strokeWidth={1.9} />
                {formatDueDate(task.dueDate)}
              </span>
            ) : null}
            {commentCount > 0 ? (
              <span className="flex items-center gap-1 text-[10px] text-subtle">
                <MessageSquare className="size-3" strokeWidth={1.9} />
                {commentCount}
              </span>
            ) : null}
            {attachmentCount > 0 ? (
              <span className="flex items-center gap-1 text-[10px] text-subtle">
                <Paperclip className="size-3" strokeWidth={1.9} />
                {attachmentCount}
              </span>
            ) : null}
            <span className="ml-auto">
              {assignee ? (
                <UserAvatar member={assignee} size={20} />
              ) : canWrite ? (
                <span className="flex size-[20px] items-center justify-center rounded-full border border-dashed border-border-strong text-subtle">
                  <UserRound className="size-2.5" />
                </span>
              ) : null}
            </span>
          </div>
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent className="w-[216px]">
        <ContextMenuLabel>{task.identifier}</ContextMenuLabel>
        <ContextMenuItem onSelect={() => openTask(task.id)}>
          <UserRound />
          Ouvrir la tâche
        </ContextMenuItem>
        <ContextMenuItem onSelect={copyIdentifier}>
          <Copy />
          Copier l'identifiant
        </ContextMenuItem>
        <ContextMenuItem onSelect={copyLink}>
          <Link2 />
          Copier le lien
        </ContextMenuItem>
        {canWrite ? (
          <>
            <ContextMenuSeparator />
            <ContextMenuItem
              onSelect={() =>
                updateTask.mutate({
                  taskId: task.id,
                  priority: "urgent",
                })
              }
            >
              <PriorityIcon priority="urgent" />
              Marquer comme urgente
            </ContextMenuItem>
            <ContextMenuItem
              onSelect={() =>
                updateTask.mutate({
                  taskId: task.id,
                  assigneeId: currentUser.id,
                })
              }
            >
              <UserPlus />
              M'assigner la tâche
            </ContextMenuItem>
          </>
        ) : null}
        {canDelete ? (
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
    </ContextMenu>
  );
}

export function TaskDragPreview({ task }: { task: Task }) {
  const { memberById, labelById } = useWorkspace();
  const assignee = memberById(task.assigneeId);
  const labels = task.labelIds
    .map((id) => labelById(id))
    .filter(Boolean)
    .slice(0, 2);

  return (
    <div className="w-[288px] rotate-[1.3deg] rounded-[10px] border border-border bg-card px-2.5 py-2.5 shadow-drag">
      <div className="flex items-center gap-1.5">
        <PriorityIcon priority={task.priority} />
        <span className="text-[10px] font-medium text-subtle">
          {task.identifier}
        </span>
        {assignee ? (
          <span className="ml-auto flex items-center gap-1.5">
            <UserAvatar member={assignee} size={20} />
          </span>
        ) : null}
      </div>
      <p className="mt-1.5 line-clamp-2 text-[12.5px] font-[480] leading-[1.42] text-foreground">
        {task.title}
      </p>
      {labels.length ? (
        <div className="mt-2 flex gap-1">
          {labels.map((label) => (
            <LabelPill key={label!.id} label={label!} size="sm" />
          ))}
        </div>
      ) : null}
      <div className="mt-2.5 flex items-center gap-2.5 text-[10px] text-subtle">
        {task.dueDate ? (
          <span className="flex items-center gap-1">
            <CalendarDays className="size-3" />
            {formatDueDate(task.dueDate)}
          </span>
        ) : null}
        <span className="ml-auto text-[9.5px]">Déposez pour déplacer</span>
      </div>
    </div>
  );
}
