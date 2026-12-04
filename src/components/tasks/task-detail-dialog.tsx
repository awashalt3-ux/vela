"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  AtSign,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  ExternalLink,
  File as FileIcon,
  FileArchive,
  FileImage,
  FileText,
  FileVideo,
  Flag,
  History,
  Link2,
  ListChecks,
  Loader2,
  Lock,
  MessageSquare,
  MoreHorizontal,
  MoveRight,
  Paperclip,
  Pencil,
  Plus,
  Send,
  Trash2,
  Upload,
  UserPlus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type {
  Activity,
  Attachment,
  Comment,
  ID,
  Priority,
  Status,
  Task,
} from "@/lib/types";
import {
  useWorkspace,
  useWorkspaceUI,
} from "@/components/workspace-provider";
import {
  useAddAttachment,
  useAddComment,
  useCreateTask,
  useDeleteAttachment,
  useDeleteComment,
  useDeleteTask,
  useTaskThreadsQuery,
  useUpdateTask,
} from "@/lib/data/queries";
import {
  PRIORITIES,
  PRIORITY_META,
  cn,
  dateInputToISO,
  formatBytes,
  formatDate,
  formatDateInput,
  formatDueDate,
  formatRelativeTime,
  isOverdue,
  toDate,
} from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { PriorityIcon, StatusIcon } from "@/components/common/icons";
import { ProjectIcon } from "@/components/common/project-icon";
import { UserAvatar } from "@/components/common/user-avatar";
import { LabelPill } from "@/components/common/label-pill";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";

export function TaskDetailDialog() {
  const {
    snapshot,
    workspace,
    currentUser,
    activeMembers,
    statuses,
    labels,
    memberById,
    projectById,
    labelById,
    subtasksFor,
  } = useWorkspace();
  const { openTaskId, closeTask, openTask } = useWorkspaceUI();

  const task = snapshot.tasks.find((item) => item.id === openTaskId);
  const project = projectById(task?.projectId);
  const status = statuses.find((item) => item.id === task?.statusId);
  const assignee = task?.assigneeId ? memberById(task.assigneeId) : undefined;
  const creator = task ? memberById(task.createdById) : undefined;

  const threads = useTaskThreadsQuery(task?.id ?? null);
  const comments = task ? (threads.data?.comments ?? []) : [];
  const attachments = task ? (threads.data?.attachments ?? []) : [];
  const subtasks = task ? subtasksFor(task.id) : [];
  const doneSubtasks = subtasks.filter((item) => item.completedAt).length;
  const completedStatusId = statuses.find(
    (item) => item.category === "completed",
  )?.id;
  const openStatusId =
    statuses.find((item) => item.category === "unstarted")?.id ??
    statuses[0]?.id;
  const activities = task
    ? snapshot.activities
        .filter((activity) => activity.taskId === task.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    : [];

  const updateTask = useUpdateTask();
  const createTask = useCreateTask();
  const deleteTask = useDeleteTask();
  const addComment = useAddComment();
  const deleteComment = useDeleteComment();
  const addAttachment = useAddAttachment();
  const deleteAttachment = useDeleteAttachment();

  const [title, setTitle] = useState(task?.title ?? "");
  const [editingDescription, setEditingDescription] = useState(false);
  const [draftDescription, setDraftDescription] = useState("");
  const [commentBody, setCommentBody] = useState("");
  const [subtaskTitle, setSubtaskTitle] = useState("");
  const [tab, setTab] = useState<"comments" | "activity">("comments");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [titleFocused, setTitleFocused] = useState(false);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTitle(task?.title ?? "");
    setEditingDescription(false);
    setCommentBody("");
    setTab("comments");
    setDeleteOpen(false);
    scrollRef.current?.scrollTo({ top: 0 });
  }, [task?.id, task?.title]);

  useLayoutEffect(() => {
    const element = titleRef.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${element.scrollHeight}px`;
  }, [title, openTaskId]);

  if (!task || !project) return null;

  // Copie locale pour que le type reste défini à l'intérieur des fermetures.
  const activeTask = task;

  function patch(patchValue: Parameters<typeof updateTask.mutate>[0]) {
    // L'horodatage n'est ajouté que pour la tâche affichée : les sous-tâches
    // modifiées depuis ce panneau ne portent pas la version du parent.
    updateTask.mutate(
      patchValue.taskId === activeTask.id
        ? { ...patchValue, expectedUpdatedAt: activeTask.updatedAt }
        : patchValue,
    );
  }

  function saveTitle() {
    if (!task) return;
    const nextTitle = title.trim();
    if (!nextTitle) {
      setTitle(task.title);
      return;
    }
    if (nextTitle !== task.title) {
      patch({ taskId: task.id, title: nextTitle });
    }
  }

  function saveDescription() {
    if (!task) return;
    if (draftDescription.trim() !== task.description) {
      patch({ taskId: task.id, description: draftDescription.trim() });
    }
    setEditingDescription(false);
  }

  function submitComment() {
    if (!task || !commentBody.trim() || addComment.isPending) return;
    addComment.mutate(
      { taskId: task.id, body: commentBody },
      { onSuccess: () => setCommentBody("") },
    );
  }

  function toggleSubtask(subtask: Task, done: boolean) {
    const target = done ? completedStatusId : openStatusId;
    if (!target) return;
    patch({ taskId: subtask.id, statusId: target });
  }

  async function addSubtask(event: React.FormEvent) {
    event.preventDefault();
    const title = subtaskTitle.trim();
    if (!task || !title || !openStatusId) return;
    try {
      await createTask.mutateAsync({
        projectId: task.projectId,
        parentId: task.id,
        title,
        statusId: openStatusId,
        priority: "none",
      });
      setSubtaskTitle("");
    } catch {
      // Erreur signalée globalement.
    }
  }

  function handleFile(file?: File | null) {
    if (!task || !file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Fichier trop volumineux", {
        description: "La taille maximale est de 10 Mo.",
      });
      return;
    }
    addAttachment.mutate(
      { taskId: task.id, file },
      {
        onSuccess: () => toast.success("Fichier ajouté"),
      },
    );
  }

  async function duplicateTask() {
    if (!task) return;
    try {
      const copy = await createTask.mutateAsync({
        projectId: task.projectId,
        title: `${task.title} (copie)`,
        description: task.description,
        statusId: task.statusId,
        priority: task.priority,
        assigneeId: currentUser.id,
        dueDate: task.dueDate,
        labelIds: task.labelIds,
      });
      toast.success(`${copy.identifier} créée`);
      openTask(copy.id);
    } catch {
      // Handled globally.
    }
  }

  const linkedComments = comments;

  return (
    <>
      <Dialog open={Boolean(openTaskId)} onOpenChange={(open) => !open && closeTask()}>
        <DialogContent
          showClose={false}
          overlayClassName="bg-overlay"
          className="flex h-[94svh] max-h-none w-[calc(100%-1rem)] max-w-[1040px] flex-col overflow-hidden p-0 lg:h-[86svh] lg:max-h-[860px]"
          onOpenAutoFocus={(event) => event.preventDefault()}
        >
          <DialogTitle className="sr-only">
            {task.identifier} · {task.title}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Détails, propriétés, commentaires et historique de la tâche.
          </DialogDescription>

          <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-border px-4">
            <div className="flex min-w-0 items-center gap-1.5 text-[11px]">
              <ProjectIcon
                project={project}
                size={16}
                className="rounded-[4px]"
              />
              <Link
                href={`/w/${workspace.slug}/p/${project.slug}`}
                onClick={closeTask}
                className="max-w-[180px] truncate text-[11.5px] font-medium text-muted-foreground transition hover:text-foreground"
              >
                {project.name}
              </Link>
              <span className="text-subtle">/</span>
              <span className="font-mono text-[10.5px] font-medium tracking-[-0.01em] text-subtle">
                {task.identifier}
              </span>
            </div>
            <div className="flex items-center gap-0.5">
              <button
                onClick={() => {
                  void navigator.clipboard
                    .writeText(window.location.href)
                    .then(() => toast.success("Lien copié"));
                }}
                className="flex size-7 items-center justify-center rounded-md text-subtle transition hover:bg-surface-hover hover:text-foreground"
                aria-label="Copier le lien"
              >
                <Link2 className="size-3.5" />
              </button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    className="flex size-7 items-center justify-center rounded-md text-subtle transition hover:bg-surface-hover hover:text-foreground"
                    aria-label="Plus d'actions"
                  >
                    <MoreHorizontal className="size-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-[210px]">
                  <DropdownMenuLabel>Actions</DropdownMenuLabel>
                  <DropdownMenuItem
                    onSelect={() => {
                      void navigator.clipboard
                        .writeText(window.location.href)
                        .then(() => toast.success("Lien copié"));
                    }}
                  >
                    <Copy />
                    Copier le lien
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => void duplicateTask()}
                  >
                    <Copy />
                    Dupliquer la tâche
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => {
                      closeTask();
                      window.location.assign(
                        `/w/${workspace.slug}/p/${project.slug}`,
                      );
                    }}
                  >
                    <ExternalLink />
                    Ouvrir le projet
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    destructive
                    onSelect={() => setDeleteOpen(true)}
                  >
                    <Trash2 />
                    Supprimer la tâche
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <span className="mx-1 h-4 w-px bg-border" />
              <button
                onClick={closeTask}
                className="flex size-7 items-center justify-center rounded-md text-subtle transition hover:bg-surface-hover hover:text-foreground"
                aria-label="Fermer"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>

          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
            <div
              ref={scrollRef}
              className="min-w-0 flex-1 px-6 py-6 lg:overflow-y-auto lg:px-8"
            >
              <div className="mx-auto max-w-[650px]">
                <textarea
                  ref={titleRef}
                  rows={1}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  onFocus={() => setTitleFocused(true)}
                  onBlur={() => {
                    setTitleFocused(false);
                    saveTitle();
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      event.currentTarget.blur();
                    }
                    if (event.key === "Escape") {
                      setTitle(task.title);
                      event.currentTarget.blur();
                    }
                  }}
                  className={cn(
                    "w-full resize-none overflow-hidden border-0 bg-transparent text-[21px] font-semibold leading-[1.35] tracking-[-0.022em] text-foreground outline-none",
                    "rounded-md transition-colors focus:bg-surface/60",
                  )}
                  aria-label="Titre de la tâche"
                />

                <div className="mt-4">
                  {editingDescription ? (
                    <div>
                      <textarea
                        autoFocus
                        value={draftDescription}
                        onChange={(event) =>
                          setDraftDescription(event.target.value)
                        }
                        placeholder="Décrivez le contexte, les étapes, les critères d'acceptation… Markdown pris en charge."
                        className="min-h-[150px] w-full resize-y rounded-lg border border-border-strong bg-card px-3 py-2.5 text-[13px] leading-relaxed outline-none focus-visible:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring/20"
                        onKeyDown={(event) => {
                          if (
                            (event.metaKey || event.ctrlKey) &&
                            event.key === "Enter"
                          ) {
                            event.preventDefault();
                            saveDescription();
                          }
                          if (event.key === "Escape") {
                            setEditingDescription(false);
                          }
                        }}
                      />
                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-[10.5px] text-subtle">
                          Markdown pris en charge · ⌘ + Entrée pour enregistrer
                        </span>
                        <div className="flex gap-2">
                          <Button
                            size="xs"
                            variant="secondary"
                            onClick={() => setEditingDescription(false)}
                          >
                            Annuler
                          </Button>
                          <Button size="xs" onClick={saveDescription}>
                            Enregistrer
                          </Button>
                        </div>
                      </div>
                    </div>
                  ) : task.description ? (
                    <div className="group relative">
                      <div className="prose-task">
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm]}
                          components={{
                            a: ({ ...props }) => (
                              <a
                                {...props}
                                target="_blank"
                                rel="noreferrer noopener"
                              />
                            ),
                          }}
                        >
                          {task.description}
                        </ReactMarkdown>
                      </div>
                      <button
                        onClick={() => {
                          setDraftDescription(task.description);
                          setEditingDescription(true);
                        }}
                        className="absolute -right-1 -top-1 flex size-7 items-center justify-center rounded-md bg-card/90 text-subtle opacity-0 shadow-card transition group-hover:opacity-100 hover:text-foreground"
                        aria-label="Modifier la description"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        setDraftDescription("");
                        setEditingDescription(true);
                      }}
                      className="w-full rounded-lg border border-dashed border-border-strong px-3 py-3 text-left text-[12.5px] text-subtle transition hover:border-border-hover hover:bg-surface/60 hover:text-muted-foreground"
                    >
                      Ajouter une description…
                    </button>
                  )}
                </div>

                <div className="mt-7">
                  <div className="flex items-center justify-between">
                    <h3 className="flex items-center gap-1.5 text-[12px] font-semibold text-foreground">
                      <Paperclip className="size-3.5 text-subtle" strokeWidth={1.9} />
                      Pièces jointes
                      {attachments.length ? (
                        <span className="font-normal text-subtle">
                          {attachments.length}
                        </span>
                      ) : null}
                    </h3>
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-muted-foreground transition hover:bg-surface-hover hover:text-foreground"
                    >
                      {addAttachment.isPending ? (
                        <Loader2 className="size-3 animate-spin" />
                      ) : (
                        <Upload className="size-3" />
                      )}
                      Ajouter
                    </button>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    onChange={(event) => {
                      handleFile(event.target.files?.[0]);
                      event.target.value = "";
                    }}
                  />

                  <div
                    onDragOver={(event) => {
                      event.preventDefault();
                      setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={(event) => {
                      event.preventDefault();
                      setDragging(false);
                      handleFile(event.dataTransfer.files?.[0]);
                    }}
                    className={cn(
                      "mt-2 rounded-lg transition",
                      dragging &&
                        "bg-primary-soft/50 ring-2 ring-primary/25 ring-offset-2 ring-offset-card",
                    )}
                  >
                    {attachments.length === 0 ? (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className={cn(
                          "flex w-full items-center gap-2 rounded-lg border border-dashed border-border-strong px-3 py-3 text-left text-[11.5px] text-subtle transition",
                          "hover:border-border-hover hover:bg-surface/60",
                        )}
                      >
                        <Paperclip className="size-3.5" />
                        Glissez un fichier ici ou cliquez pour joindre un document.
                      </button>
                    ) : (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {attachments.map((attachment) => (
                          <AttachmentCard
                            key={attachment.id}
                            attachment={attachment}
                            onDelete={() =>
                              deleteAttachment.mutate(attachment.id, {
                                onSuccess: () =>
                                  toast.success("Pièce jointe supprimée"),
                              })
                            }
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-7">
                  <div className="flex items-center gap-1.5">
                    <h3 className="flex items-center gap-1.5 text-[12px] font-semibold text-foreground">
                      <ListChecks className="size-3.5 text-subtle" strokeWidth={1.9} />
                      Sous-tâches
                      {subtasks.length ? (
                        <span className="font-normal tabular-nums text-subtle">
                          {doneSubtasks}/{subtasks.length}
                        </span>
                      ) : null}
                    </h3>
                  </div>

                  <div className="mt-2 flex flex-col">
                    {subtasks.map((subtask) => (
                      <div
                        key={subtask.id}
                        className="group flex items-center gap-2 rounded-md px-1 py-1.5 transition hover:bg-surface/70"
                      >
                        <Checkbox
                          checked={Boolean(subtask.completedAt)}
                          onCheckedChange={(checked) =>
                            toggleSubtask(subtask, checked === true)
                          }
                          aria-label={`Terminer ${subtask.title}`}
                        />
                        <button
                          onClick={() => openTask(subtask.id)}
                          className={cn(
                            "min-w-0 flex-1 truncate text-left text-[12px]",
                            subtask.completedAt
                              ? "text-muted-foreground line-through"
                              : "text-foreground",
                          )}
                        >
                          {subtask.title}
                        </button>
                        <span className="shrink-0 font-mono text-[9.5px] text-subtle">
                          {subtask.identifier}
                        </span>
                      </div>
                    ))}

                    {task.parentId ? null : (
                      <form
                        onSubmit={addSubtask}
                        className="mt-1 flex items-center gap-2 px-1"
                      >
                        <Plus className="size-3 shrink-0 text-subtle" />
                        <input
                          value={subtaskTitle}
                          onChange={(event) => setSubtaskTitle(event.target.value)}
                          placeholder="Ajouter une sous-tâche…"
                          className="h-7 min-w-0 flex-1 rounded border border-transparent bg-transparent px-1 text-[12px] outline-none transition hover:border-border focus-visible:border-primary/50 focus-visible:bg-card"
                        />
                      </form>
                    )}
                  </div>
                </div>

                <div className="mt-7 border-b border-border">
                  <div className="flex items-center gap-5">
                    <button
                      onClick={() => setTab("comments")}
                      className={cn(
                        "relative flex items-center gap-1.5 pb-2.5 text-[12px] font-medium transition",
                        tab === "comments"
                          ? "text-foreground"
                          : "text-subtle hover:text-foreground",
                      )}
                    >
                      <MessageSquare className="size-3.5" />
                      Commentaires
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-0.5 text-[9.5px] leading-none tabular-nums",
                          tab === "comments"
                            ? "bg-surface-strong text-foreground"
                            : "bg-transparent text-subtle",
                        )}
                      >
                        {comments.length}
                      </span>
                      {tab === "comments" ? (
                        <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-foreground" />
                      ) : null}
                    </button>
                    <button
                      onClick={() => setTab("activity")}
                      className={cn(
                        "relative flex items-center gap-1.5 pb-2.5 text-[12px] font-medium transition",
                        tab === "activity"
                          ? "text-foreground"
                          : "text-subtle hover:text-foreground",
                      )}
                    >
                      <History className="size-3.5" />
                      Activité
                      {activities.length ? (
                        <span className="text-[9.5px] text-subtle">
                          {activities.length}
                        </span>
                      ) : null}
                      {tab === "activity" ? (
                        <span className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-foreground" />
                      ) : null}
                    </button>
                  </div>
                </div>

                {tab === "comments" ? (
                  <div className="mt-4">
                    {linkedComments.length ? (
                      <div className="flex flex-col gap-4">
                        {linkedComments.map((comment) => (
                          <CommentRow
                            key={comment.id}
                            comment={comment}
                            onDelete={() =>
                              deleteComment.mutate(comment.id, {
                                onSuccess: () =>
                                  toast.success("Commentaire supprimé"),
                              })
                            }
                          />
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-lg border border-dashed border-border bg-surface/50 px-4 py-6 text-center">
                        <p className="text-[12px] font-medium text-muted-foreground">
                          Aucun commentaire pour le moment
                        </p>
                        <p className="mt-1 text-[11px] text-subtle">
                          Partagez un point d'avancement ou mentionnez un
                          collègue avec @.
                        </p>
                      </div>
                    )}

                    <div className="mt-4 flex gap-2.5">
                      <UserAvatar member={currentUser} size={25} className="mt-0.5" />
                      <div className="min-w-0 flex-1 rounded-lg border border-border-strong bg-card transition focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-ring/15">
                        <textarea
                          value={commentBody}
                          onChange={(event) =>
                            setCommentBody(event.target.value)
                          }
                          onKeyDown={(event) => {
                            if (
                              (event.metaKey || event.ctrlKey) &&
                              event.key === "Enter"
                            ) {
                              event.preventDefault();
                              submitComment();
                            }
                          }}
                          rows={2}
                          placeholder="Écrire un commentaire… Utilisez @ pour mentionner."
                          className="min-h-[54px] w-full resize-none border-0 bg-transparent px-3 py-2 text-[12.5px] leading-relaxed outline-none placeholder:text-subtle"
                        />
                        <div className="flex items-center justify-between border-t border-border/70 px-2.5 py-1.5">
                          <div className="flex items-center gap-2 text-[10px] text-subtle">
                            <span className="flex items-center gap-1">
                              <AtSign className="size-3" />
                              mentionner
                            </span>
                            <span className="text-subtle/40">·</span>
                            <span>⌘ + Entrée</span>
                          </div>
                          <Button
                            size="xs"
                            onClick={submitComment}
                            disabled={
                              !commentBody.trim() || addComment.isPending
                            }
                          >
                            {addComment.isPending ? (
                              <Loader2 className="size-3 animate-spin" />
                            ) : (
                              <Send className="size-3" />
                            )}
                            Commenter
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4">
                    {activities.length ? (
                      <div className="relative ml-1 flex flex-col">
                        <div className="absolute bottom-2 left-[13px] top-2 w-px bg-border" />
                        {activities.map((activity) => (
                          <ActivityRow
                            key={activity.id}
                            activity={activity}
                            actorName={
                              memberById(activity.actorId)?.name ?? "Un membre"
                            }
                            actor={
                              memberById(activity.actorId) ?? undefined
                            }
                          />
                        ))}
                      </div>
                    ) : (
                      <p className="py-6 text-center text-[12px] text-subtle">
                        Aucune activité enregistrée.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>

            <aside className="w-full shrink-0 border-t border-border bg-surface px-4 py-5 lg:w-[278px] lg:overflow-y-auto lg:border-l lg:border-t-0">
              <div className="mb-3 flex items-center justify-between px-1">
                <h3 className="text-[10.5px] font-medium uppercase tracking-[0.07em] text-subtle">
                  Propriétés
                </h3>
              </div>

              <div className="flex flex-col gap-0.5">
                <PropertyRow label="Statut">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button className={propertyButtonClass}>
                        <StatusIcon status={status} />
                        <span className="truncate">
                          {status?.name ?? "Sans statut"}
                        </span>
                        <ChevronDown className="ml-auto size-3 text-subtle opacity-0 transition group-hover:opacity-100" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-[210px]">
                      <DropdownMenuLabel>Statut</DropdownMenuLabel>
                      {statuses.map((item) => (
                        <DropdownMenuItem
                          key={item.id}
                          onSelect={() =>
                            patch({ taskId: task.id, statusId: item.id })
                          }
                        >
                          <StatusIcon status={item} />
                          <span className="flex-1">{item.name}</span>
                          {item.id === task.statusId ? (
                            <Check className="ml-auto size-3.5 text-primary" />
                          ) : null}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </PropertyRow>

                <PropertyRow label="Assigné">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button className={propertyButtonClass}>
                        <UserAvatar member={assignee} size={18} />
                        <span className="truncate">
                          {assignee?.name ?? "Non assigné"}
                        </span>
                        <ChevronDown className="ml-auto size-3 text-subtle opacity-0 transition group-hover:opacity-100" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-[220px]">
                      <DropdownMenuLabel>Assigner à</DropdownMenuLabel>
                      <DropdownMenuItem
                        onSelect={() =>
                          patch({ taskId: task.id, assigneeId: null })
                        }
                      >
                        <span className="flex size-[18px] items-center justify-center rounded-full border border-dashed border-border-strong">
                          <UserPlus className="size-2.5 text-subtle" />
                        </span>
                        <span className="flex-1">Non assigné</span>
                        {!task.assigneeId ? (
                          <Check className="ml-auto size-3.5 text-primary" />
                        ) : null}
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      {activeMembers.map((member) => (
                        <DropdownMenuItem
                          key={member.id}
                          onSelect={() =>
                            patch({
                              taskId: task.id,
                              assigneeId: member.id,
                            })
                          }
                        >
                          <UserAvatar member={member} size={20} />
                          <span className="flex-1 truncate">
                            {member.name}
                          </span>
                          {member.id === task.assigneeId ? (
                            <Check className="ml-auto size-3.5 text-primary" />
                          ) : null}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </PropertyRow>

                <PropertyRow label="Priorité">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button className={propertyButtonClass}>
                        <PriorityIcon priority={task.priority} />
                        <span className="truncate">
                          {PRIORITY_META[task.priority].label}
                        </span>
                        <ChevronDown className="ml-auto size-3 text-subtle opacity-0 transition group-hover:opacity-100" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" className="w-[190px]">
                      <DropdownMenuLabel>Priorité</DropdownMenuLabel>
                      {PRIORITIES.map((priority) => (
                        <DropdownMenuItem
                          key={priority}
                          onSelect={() =>
                            patch({
                              taskId: task.id,
                              priority: priority as Priority,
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
                    </DropdownMenuContent>
                  </DropdownMenu>
                </PropertyRow>

                <PropertyRow label="Échéance">
                  <DueDateProperty
                    taskId={task.id}
                    dueDate={task.dueDate}
                    onPatch={(value) =>
                      patch({ taskId: task.id, dueDate: value })
                    }
                  />
                </PropertyRow>

                <PropertyRow label="Libellés">
                  <LabelProperty
                    taskLabelIds={task.labelIds}
                    onToggle={(labelId) => {
                      const next = task.labelIds.includes(labelId)
                        ? task.labelIds.filter((id) => id !== labelId)
                        : [...task.labelIds, labelId];
                      patch({ taskId: task.id, labelIds: next });
                    }}
                  />
                </PropertyRow>

                <PropertyRow label="Projet">
                  <Link
                    href={`/w/${workspace.slug}/p/${project.slug}`}
                    onClick={closeTask}
                    className={propertyValueClass}
                  >
                    <ProjectIcon
                      project={project}
                      size={16}
                      className="rounded-[4px]"
                    />
                    <span className="truncate">{project.name}</span>
                  </Link>
                </PropertyRow>

                <PropertyRow label="Créée par">
                  <span className={propertyValueClass}>
                    <UserAvatar member={creator} size={18} />
                    <span className="truncate">{creator?.name ?? "—"}</span>
                  </span>
                </PropertyRow>

                <PropertyRow label="Créée le">
                  <span className={propertyValueClass}>
                    <CalendarDays className="size-3.5 text-subtle" />
                    {formatDate(task.createdAt, "d MMM yyyy 'à' HH:mm")}
                  </span>
                </PropertyRow>

                <PropertyRow label="Mise à jour">
                  <span className={propertyValueClass}>
                    <History className="size-3.5 text-subtle" />
                    {formatRelativeTime(task.updatedAt)}
                  </span>
                </PropertyRow>
              </div>

              <div className="mt-5 border-t border-border pt-3">
                <p className="px-1 text-[10px] leading-relaxed text-subtle">
                  Identifiant&nbsp;
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {task.identifier}
                  </span>
                  {" · "}
                  {workspace.name}
                </p>
              </div>
            </aside>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer cette tâche ?</AlertDialogTitle>
            <AlertDialogDescription>
              « {task.title} » et tous ses commentaires et fichiers seront
              définitivement supprimés. Cette action est irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                deleteTask.mutate(task.id, {
                  onSuccess: () => {
                    closeTask();
                    toast.success("Tâche supprimée");
                  },
                });
              }}
            >
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

const propertyButtonClass =
  "group -ml-1 flex min-h-7 w-full items-center gap-1.5 rounded-md px-1.5 py-0.5 text-left text-[11.5px] text-foreground/90 outline-none transition hover:bg-surface-strong focus-visible:ring-2 focus-visible:ring-ring/25";

const propertyValueClass =
  "-ml-1 flex min-h-7 w-full items-center gap-1.5 rounded-md px-1.5 py-0.5 text-left text-[11.5px] text-foreground/90";

function PropertyRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-[70px] shrink-0 pl-1 text-[10.5px] text-subtle">
        {label}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

function DueDateProperty({
  taskId,
  dueDate,
  onPatch,
}: {
  taskId: ID;
  dueDate?: string | null;
  onPatch: (value: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const overdue = dueDate ? isOverdue({ dueDate, completedAt: null }) : false;
  const display = dueDate ? formatDueDate(dueDate) : "Aucune échéance";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button className={propertyButtonClass}>
          <CalendarDays
            className={cn("size-3.5", overdue ? "text-danger" : "text-subtle")}
          />
          <span className={cn("truncate", overdue && "text-danger")}>
            {display}
          </span>
          <ChevronDown className="ml-auto size-3 text-subtle opacity-0 transition group-hover:opacity-100" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[240px] p-3" align="start">
        <div className="text-[10.5px] font-medium text-subtle">Échéance</div>
        <Input
          type="date"
          className="mt-1.5 h-8 text-[12px]"
          value={formatDateInput(dueDate)}
          onChange={(event) => {
            const value = event.target.value;
            onPatch(value ? dateInputToISO(value) : null);
          }}
        />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[
            { label: "Aujourd'hui", offset: 0 },
            { label: "Demain", offset: 1 },
            { label: "Dans 7 jours", offset: 7 },
          ].map((item) => (
            <button
              key={item.label}
              onClick={() => {
                const date = new Date();
                date.setDate(date.getDate() + item.offset);
                date.setHours(12, 0, 0, 0);
                onPatch(date.toISOString());
              }}
              className="h-[24px] rounded-md border border-border bg-card px-2 text-[10.5px] font-medium text-muted-foreground transition hover:border-border-strong hover:text-foreground"
            >
              {item.label}
            </button>
          ))}
          {dueDate ? (
            <button
              onClick={() => onPatch(null)}
              className="h-[24px] rounded-md px-2 text-[10.5px] font-medium text-subtle transition hover:bg-danger-soft hover:text-danger"
            >
              Effacer
            </button>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function LabelProperty({
  taskLabelIds,
  onToggle,
}: {
  taskLabelIds: string[];
  onToggle: (labelId: string) => void;
}) {
  const { labels } = useWorkspace();
  const selected = labels.filter((label) => taskLabelIds.includes(label.id));

  const content = (
    <span className="flex min-h-[24px] w-full flex-wrap items-center gap-1">
      {selected.length ? (
        selected.map((label) => (
          <LabelPill key={label.id} label={label} size="sm" />
        ))
      ) : (
        <span className="text-[11.5px] text-subtle">Aucun libellé</span>
      )}
    </span>
  );

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button className={propertyButtonClass}>
          {content}
          <ChevronDown className="ml-auto size-3 shrink-0 text-subtle opacity-0 transition group-hover:opacity-100" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[224px] p-2" align="start">
        <div className="px-1 pb-1.5 text-[10.5px] font-medium text-subtle">
          Libellés
        </div>
        <div className="flex flex-col gap-0.5">
          {labels.map((label) => {
            const checked = taskLabelIds.includes(label.id);
            return (
              <button
                key={label.id}
                onClick={() => onToggle(label.id)}
                className="flex h-7 items-center gap-2 rounded-md px-1.5 text-left text-[11.5px] transition hover:bg-accent"
              >
                <Checkbox checked={checked} className="pointer-events-none" />
                <span
                  className="size-[6px] rounded-full"
                  style={{ backgroundColor: label.color }}
                />
                {label.name}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function CommentRow({
  comment,
  onDelete,
}: {
  comment: Comment;
  onDelete: () => void;
}) {
  const { memberById } = useWorkspace();
  const author = memberById(comment.authorId);
  const [hovered, setHovered] = useState(false);

  return (
    <div
      className="group flex gap-2.5"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <UserAvatar member={author} size={25} className="mt-0.5" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-[12px] font-medium text-foreground">
            {author?.name ?? "Membre"}
          </span>
          <span className="text-[10.5px] text-subtle">
            {formatRelativeTime(comment.createdAt)}
          </span>
          {hovered ? (
            <button
              onClick={onDelete}
              className="ml-auto flex size-5 items-center justify-center rounded text-subtle transition hover:bg-danger-soft hover:text-danger"
              aria-label="Supprimer le commentaire"
            >
              <Trash2 className="size-3" />
            </button>
          ) : null}
        </div>
        <p className="mt-1 whitespace-pre-wrap text-[12.5px] leading-relaxed text-foreground/85">
          {comment.body}
        </p>
      </div>
    </div>
  );
}

function AttachmentCard({
  attachment,
  onDelete,
}: {
  attachment: Attachment;
  onDelete: () => void;
}) {
  const { memberById } = useWorkspace();
  const uploader = memberById(attachment.uploadedById);
  const isImage =
    attachment.mimeType.startsWith("image/") && Boolean(attachment.url);
  const Icon = getFileIcon(attachment.mimeType);
  const color = getFileColor(attachment.mimeType);

  return (
    <div className="group flex min-w-0 items-center gap-2.5 rounded-lg border border-border bg-card p-2 transition hover:border-border-strong hover:shadow-card">
      {isImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={attachment.url}
          alt={attachment.name}
          className="size-[34px] shrink-0 rounded-md object-cover ring-1 ring-foreground/10"
        />
      ) : (
        <span
          className="flex size-[34px] shrink-0 items-center justify-center rounded-md"
          style={{ backgroundColor: `${color}12`, color }}
        >
          <Icon className="size-4" strokeWidth={1.8} />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[11.5px] font-medium text-foreground">
          {attachment.name}
        </p>
        <p className="mt-0.5 flex items-center gap-1.5 text-[10px] text-subtle">
          <span>{formatBytes(attachment.size)}</span>
          <span className="text-subtle/40">·</span>
          <span className="truncate">{uploader?.name ?? "Membre"}</span>
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100">
        {attachment.url ? (
          <a
            href={attachment.url}
            target="_blank"
            rel="noreferrer noopener"
            download={attachment.name}
            className="flex size-6 items-center justify-center rounded text-subtle transition hover:bg-surface-hover hover:text-foreground"
            aria-label="Télécharger"
          >
            <Download className="size-3" />
          </a>
        ) : (
          <button
            onClick={() =>
              toast.info("Fichier en cours de préparation", {
                description:
                  "Le fichier n'est pas encore disponible au téléchargement.",
              })
            }
            className="flex size-6 items-center justify-center rounded text-subtle transition hover:bg-surface-hover hover:text-foreground"
            aria-label="Aperçu"
          >
            <Download className="size-3" />
          </button>
        )}
        <button
          onClick={onDelete}
          className="flex size-6 items-center justify-center rounded text-subtle transition hover:bg-danger-soft hover:text-danger"
          aria-label="Supprimer la pièce jointe"
        >
          <Trash2 className="size-3" />
        </button>
      </div>
    </div>
  );
}

function getFileIcon(mimeType: string) {
  if (mimeType.startsWith("image/")) return FileImage;
  if (mimeType.startsWith("video/")) return FileVideo;
  if (mimeType.includes("zip") || mimeType.includes("compressed")) return FileArchive;
  if (
    mimeType.includes("pdf") ||
    mimeType.includes("text") ||
    mimeType.includes("csv") ||
    mimeType.includes("document")
  ) {
    return FileText;
  }
  return FileIcon;
}

function getFileColor(mimeType: string) {
  if (mimeType.startsWith("image/")) return "#8b5cf6";
  if (mimeType.startsWith("video/")) return "#ec4899";
  if (mimeType.includes("pdf")) return "#e5534b";
  if (mimeType.includes("csv") || mimeType.includes("sheet")) return "#2f9e6e";
  return "#6366f1";
}

function ActivityRow({
  activity,
  actorName,
  actor,
}: {
  activity: Activity;
  actorName: string;
  actor?: { id: string; name: string; avatarColor: string; status: "active" | "invited" };
}) {
  const { Icon, color, sentence } = describeActivity(activity);

  return (
    <div className="relative flex gap-2.5 py-1.5">
      <div className="relative z-10 mt-0.5 flex size-[27px] shrink-0 items-center justify-center rounded-full bg-card ring-1 ring-border">
        <UserAvatar member={actor} size={21} />
        <span
          className="absolute -bottom-0.5 -right-0.5 flex size-[13px] items-center justify-center rounded-full bg-card ring-1 ring-border"
          style={{ color }}
        >
          <Icon className="size-[7px]" strokeWidth={2.4} />
        </span>
      </div>
      <div className="min-w-0 flex-1 pt-1">
        <p className="text-[11.5px] leading-relaxed text-muted-foreground">
          <span className="font-medium text-foreground">{actorName}</span>{" "}
          {sentence}
        </p>
        <span className="mt-0.5 block text-[10px] text-subtle">
          {formatRelativeTime(activity.createdAt)}
        </span>
      </div>
    </div>
  );
}

function describeActivity(activity: Activity) {
  const finish = (label: string) => {
    const parts = label.split("|");
    return parts.length === 2 ? parts[1] : label;
  };
  void finish;

  switch (activity.action) {
    case "created":
      return {
        Icon: Plus,
        color: "#5b5bd6",
        sentence: "a créé cette tâche.",
      };
    case "moved":
      return {
        Icon: MoveRight,
        color: "#e0a11b",
        sentence: `a déplacé la tâche de ${activity.fromValue ?? "—"} à ${
          activity.toValue ?? "—"
        }.`,
      };
    case "completed":
      return {
        Icon: CheckCircle2,
        color: "#2f9e6e",
        sentence: "a terminé cette tâche.",
      };
    case "assigned":
      return {
        Icon: UserPlus,
        color: "#0ea5e9",
        sentence: `a assigné la tâche à ${activity.toValue ?? "personne"}.`,
      };
    case "priority_changed":
      return {
        Icon: Flag,
        color: "#d97706",
        sentence: `a changé la priorité de ${activity.fromValue ?? "—"} à ${
          activity.toValue ?? "—"
        }.`,
      };
    case "due_changed": {
      const date = activity.toValue ? toDate(activity.toValue) : null;
      return {
        Icon: CalendarDays,
        color: "#e5534b",
        sentence: date
          ? `a fixé l'échéance au ${formatDate(activity.toValue)}.`
          : "a retiré l'échéance.",
      };
    }
    case "renamed":
      return {
        Icon: Pencil,
        color: "#8b5cf6",
        sentence: "a renommé la tâche.",
      };
    case "described":
      return {
        Icon: FileText,
        color: "#8b5cf6",
        sentence: "a mis à jour la description.",
      };
    case "commented":
      return {
        Icon: MessageSquare,
        color: "#3b82f6",
        sentence: "a commenté cette tâche.",
      };
    case "attached":
      return {
        Icon: Paperclip,
        color: "#8b5cf6",
        sentence: `a joint ${activity.toValue ?? "un fichier"}.`,
      };
    case "updated": {
      if (activity.field === "libellés") {
        return {
          Icon: FileText,
          color: "#64748b",
          sentence: "a mis à jour les libellés.",
        };
      }
      return {
        Icon: History,
        color: "#64748b",
        sentence: `a modifié ${activity.field ?? "la tâche"}.`,
      };
    }
    default:
      return {
        Icon: History,
        color: "#64748b",
        sentence: "a mis à jour la tâche.",
      };
  }
}
