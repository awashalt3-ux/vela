"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  ChevronDown,
  Loader2,
  Plus,
  Tag,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { useWorkspace, useWorkspaceUI } from "@/components/workspace-provider";
import { useCreateTask } from "@/lib/data/queries";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PriorityIcon, StatusIcon } from "@/components/common/icons";
import { UserAvatar } from "@/components/common/user-avatar";
import { ProjectIcon } from "@/components/common/project-icon";
import {
  PRIORITIES,
  PRIORITY_META,
  cn,
  dateInputToISO,
} from "@/lib/utils";

export function CreateTaskDialog() {
  const {
    workspace,
    projects,
    activeProjects,
    statuses,
    labels,
    activeMembers,
    currentUser,
    can,
  } = useWorkspace();
  const { createTaskDefaults, closeCreateTask, openTask, openCreateProject } =
    useWorkspaceUI();
  const router = useRouter();
  const createTask = useCreateTask();

  const defaults = createTaskDefaults;
  const open = defaults !== null;

  const initialProject =
    activeProjects.find((project) => project.id === defaults?.projectId) ??
    activeProjects[0];

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [projectId, setProjectId] = useState(initialProject?.id ?? "");
  const [statusId, setStatusId] = useState(() => {
    if (defaults?.statusId) return defaults.statusId;
    return (
      statuses.find((status) => status.category === "unstarted")?.id ??
      statuses[0]?.id ??
      ""
    );
  });
  const [priority, setPriority] = useState<
    "urgent" | "high" | "medium" | "low" | "none"
  >("medium");
  const [assigneeId, setAssigneeId] = useState<string>("unassigned");
  const [dueDate, setDueDate] = useState(
    defaults?.dueDate ? defaults.dueDate.slice(0, 10) : "",
  );
  const [labelIds, setLabelIds] = useState<string[]>([]);

  const project = activeProjects.find((item) => item.id === projectId);
  const canWrite = can("task:write");

  const availableStatuses = useMemo(() => {
    const todo = statuses.find((status) => status.category === "unstarted");
    return [...statuses].sort((a, b) => {
      if (todo && a.id === todo.id) return -1;
      if (todo && b.id === todo.id) return 1;
      return a.position - b.position;
    });
  }, [statuses]);

  async function handleSubmit(event?: React.FormEvent) {
    event?.preventDefault();
    if (!title.trim() || !projectId || !statusId || createTask.isPending) return;

    try {
      const task = await createTask.mutateAsync({
        projectId,
        title: title.trim(),
        description: description.trim(),
        statusId,
        priority,
        assigneeId: assigneeId === "unassigned" ? null : assigneeId,
        dueDate: dueDate ? dateInputToISO(dueDate) : null,
        labelIds,
      });
      closeCreateTask();
      toast.success(`${task.identifier} créée`, {
        description: task.title,
      });
      openTask(task.id);
    } catch {
      // The global mutation handler surfaces the error.
    }
  }

  if (!open) return null;

  if (!canWrite) {
    return (
      <Dialog open onOpenChange={() => closeCreateTask()}>
        <DialogContent>
          <div className="p-6">
            <DialogTitle>Accès en lecture seule</DialogTitle>
            <DialogDescription className="mt-2">
              Votre rôle ne vous permet pas de créer des tâches dans cet espace.
              Contactez un administrateur pour obtenir les droits d'édition.
            </DialogDescription>
            <Button
              size="sm"
              variant="secondary"
              className="mt-5"
              onClick={closeCreateTask}
            >
              Fermer
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (!activeProjects.length) {
    return (
      <Dialog open onOpenChange={() => closeCreateTask()}>
        <DialogContent>
          <div className="p-6">
            <DialogTitle>Créez d'abord un projet</DialogTitle>
            <DialogDescription className="mt-2">
              Les tâches vivent dans des projets. Créez un projet pour commencer
              à organiser votre travail.
            </DialogDescription>
            <div className="mt-5 flex gap-2">
              <Button size="sm" variant="secondary" onClick={closeCreateTask}>
                Annuler
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  closeCreateTask();
                  openCreateProject();
                }}
              >
                <Plus className="size-3.5" />
                Nouveau projet
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && closeCreateTask()}>
      <DialogContent
        className="max-w-[640px] overflow-hidden p-0"
        showClose={false}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          document.getElementById("new-task-title")?.focus();
        }}
      >
        <form onSubmit={handleSubmit} onKeyDown={(event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
            event.preventDefault();
            void handleSubmit();
          }
        }}>
          <div className="flex items-start justify-between border-b border-border px-6 py-4">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-subtle">
                <span>Nouvelle tâche</span>
                <span className="text-subtle">/</span>
                {project ? (
                  <span className="flex min-w-0 items-center gap-1">
                    <ProjectIcon project={project} size={13} className="rounded-[3px]" />
                    <span className="truncate text-muted-foreground">
                      {project.name}
                    </span>
                  </span>
                ) : null}
              </div>
              <DialogTitle className="sr-only">Nouvelle tâche</DialogTitle>
              <DialogDescription className="sr-only">
                Créez une tâche et renseignez ses propriétés.
              </DialogDescription>
            </div>
            <button
              type="button"
              onClick={closeCreateTask}
              className="-mr-1 flex size-7 items-center justify-center rounded-md text-subtle transition hover:bg-surface-hover hover:text-foreground"
              aria-label="Fermer"
            >
              <Plus className="size-4 rotate-45" />
            </button>
          </div>

          <div className="max-h-[56svh] overflow-y-auto px-6 pt-5">
            <textarea
              id="new-task-title"
              autoFocus
              rows={1}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Quel est l'objectif ?"
              className="field-sizing-content min-h-[30px] w-full resize-none border-0 bg-transparent text-[20px] font-semibold leading-snug tracking-[-0.02em] text-foreground outline-none placeholder:text-subtle"
            />
            <textarea
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Ajoutez du contexte, des critères d'acceptation ou des liens…"
              className="mt-2 min-h-[76px] w-full resize-none border-0 bg-transparent text-[12.5px] leading-relaxed text-foreground/90 outline-none placeholder:text-subtle"
            />

            <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-border pt-4">
              <Field label="Projet">
                <Select
                  value={projectId}
                  onValueChange={(value) => setProjectId(value)}
                >
                  <SelectTrigger className="border-transparent bg-transparent px-1.5 hover:bg-surface-hover hover:border-transparent focus-visible:bg-card">
                    {project ? (
                      <span className="flex min-w-0 items-center gap-1.5">
                        <ProjectIcon
                          project={project}
                          size={15}
                          className="rounded-[3px]"
                        />
                        <span className="truncate">{project.name}</span>
                      </span>
                    ) : (
                      <SelectValue placeholder="Choisir un projet" />
                    )}
                  </SelectTrigger>
                  <SelectContent>
                    {activeProjects.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        <span className="flex items-center gap-2">
                          <ProjectIcon
                            project={item}
                            size={15}
                            className="rounded-[3px]"
                          />
                          {item.name}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field label="Statut">
                <Select
                  value={statusId}
                  onValueChange={(value) => setStatusId(value)}
                >
                  <SelectTrigger className="border-transparent bg-transparent px-1.5 hover:bg-surface-hover hover:border-transparent focus-visible:bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {availableStatuses.map((status) => (
                      <SelectItem key={status.id} value={status.id}>
                        <span className="flex items-center gap-2">
                          <StatusIcon status={status} />
                          {status.name}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field label="Priorité">
                <Select
                  value={priority}
                  onValueChange={(value) =>
                    setPriority(
                      value as "urgent" | "high" | "medium" | "low" | "none",
                    )
                  }
                >
                  <SelectTrigger className="border-transparent bg-transparent px-1.5 hover:bg-surface-hover hover:border-transparent focus-visible:bg-card">
                    <span className="flex items-center gap-2">
                      <PriorityIcon priority={priority} />
                      <SelectValue />
                    </span>
                  </SelectTrigger>
                  <SelectContent>
                    {PRIORITIES.map((value) => (
                      <SelectItem key={value} value={value}>
                        <span className="flex items-center gap-2">
                          <PriorityIcon priority={value} />
                          {PRIORITY_META[value].label}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field label="Assigné à">
                <Select value={assigneeId} onValueChange={setAssigneeId}>
                  <SelectTrigger className="border-transparent bg-transparent px-1.5 hover:bg-surface-hover hover:border-transparent focus-visible:bg-card">
                    {assigneeId === "unassigned" ? (
                      <span className="flex items-center gap-2 text-subtle">
                        <UserRound className="size-3.5" />
                        <SelectValue />
                      </span>
                    ) : (
                      <span className="flex min-w-0 items-center gap-2">
                        <UserAvatar
                          member={activeMembers.find(
                            (member) => member.id === assigneeId,
                          )}
                          size={17}
                        />
                        <SelectValue />
                      </span>
                    )}
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="unassigned">
                      <span className="flex items-center gap-2 text-muted-foreground">
                        <UserRound className="size-3.5" />
                        Non assigné
                      </span>
                    </SelectItem>
                    {activeMembers.map((member) => (
                      <SelectItem key={member.id} value={member.id}>
                        <span className="flex items-center gap-2">
                          <UserAvatar member={member} size={17} />
                          {member.name}
                          {member.id === currentUser.id ? (
                            <span className="text-[10px] text-subtle">(vous)</span>
                          ) : null}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field label="Échéance">
                <div className="relative flex items-center">
                  <CalendarDays className="pointer-events-none absolute left-1.5 size-3.5 text-subtle" />
                  <Input
                    type="date"
                    value={dueDate}
                    onChange={(event) => setDueDate(event.target.value)}
                    className="h-7 border-transparent bg-transparent pl-7 pr-1.5 text-[12px] hover:border-transparent hover:bg-surface-hover focus-visible:border-border focus-visible:bg-card"
                  />
                </div>
              </Field>

              <Field label="Libellés">
                <div className="flex min-h-7 flex-wrap items-center gap-1.5">
                  {labels.map((label) => {
                    const selected = labelIds.includes(label.id);
                    return (
                      <button
                        key={label.id}
                        type="button"
                        onClick={() =>
                          setLabelIds((previous) =>
                            selected
                              ? previous.filter((id) => id !== label.id)
                              : [...previous, label.id],
                          )
                        }
                        className={cn(
                          "inline-flex h-[22px] items-center gap-1.5 rounded-full border px-2 text-[10.5px] font-medium transition",
                          selected
                            ? "text-foreground"
                            : "border-border text-subtle hover:border-border-strong hover:text-foreground",
                        )}
                        style={
                          selected
                            ? {
                                borderColor: `${label.color}45`,
                                backgroundColor: `${label.color}14`,
                              }
                            : undefined
                        }
                      >
                        <span
                          className="size-[5px] rounded-full"
                          style={{ backgroundColor: label.color }}
                        />
                        {label.name}
                      </button>
                    );
                  })}
                  {labels.length === 0 ? (
                    <span className="flex items-center gap-1 text-[11px] text-subtle">
                      <Tag className="size-3" />
                      Aucun libellé
                    </span>
                  ) : null}
                </div>
              </Field>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-border bg-surface/70 px-5 py-3">
            <span className="hidden items-center gap-1.5 text-[10.5px] text-subtle sm:flex">
              <ChevronDown className="size-3 rotate-[-90deg]" />
              Astuce : ⌘ + Entrée pour créer
            </span>
            <div className="ml-auto flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={closeCreateTask}
              >
                Annuler
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={!title.trim() || createTask.isPending}
              >
                {createTask.isPending ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Plus className="size-3.5" />
                )}
                Créer la tâche
              </Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <div className="mb-1 text-[10.5px] font-medium text-subtle">{label}</div>
      {children}
    </div>
  );
}
