"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  CalendarDays,
  Check,
  Columns3,
  Copy,
  FolderX,
  List,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Settings2,
  Trash2,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import type { TaskFilters } from "@/lib/types";
import {
  EMPTY_FILTERS,
  cn,
  filterTasks,
  formatDate,
  hasActiveFilters,
} from "@/lib/utils";
import { useWorkspace, useWorkspaceUI } from "@/components/workspace-provider";
import { useArchiveProject, useDeleteProject } from "@/lib/data/queries";
import { ProjectContextMenu } from "@/components/projects/project-context-menu";
import { KanbanBoard } from "@/components/board/kanban-board";
import { ListView } from "@/components/views/list-view";
import { CalendarView } from "@/components/views/calendar-view";
import {
  FilterButton,
  FilterChips,
  SearchInput,
} from "@/components/tasks/filter-bar";
import { InviteMembersDialog } from "@/components/members/invite-dialog";
import { ProjectSettingsDialog } from "@/components/projects/project-settings-dialog";
import { AvatarStack } from "@/components/common/user-avatar";
import { UserAvatar } from "@/components/common/user-avatar";
import { ProjectIcon } from "@/components/common/project-icon";
import { EmptyState } from "@/components/common/empty-state";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

type ViewMode = "board" | "list" | "calendar";

const VIEWS: Array<{
  value: ViewMode;
  label: string;
  icon: typeof Columns3;
}> = [
  { value: "board", label: "Tableau", icon: Columns3 },
  { value: "list", label: "Liste", icon: List },
  { value: "calendar", label: "Calendrier", icon: CalendarDays },
];

export function ProjectView({ projectSlug }: { projectSlug: string }) {
  const {
    workspace,
    snapshot,
    tasks: allTasks,
    activeMembers,
    can,
    refresh,
  } = useWorkspace();
  const { openCreateTask } = useWorkspaceUI();
  const router = useRouter();
  const archiveProject = useArchiveProject();
  const deleteProject = useDeleteProject();

  const project = snapshot.projects.find((item) => item.slug === projectSlug);

  const [view, setView] = useState<ViewMode>("board");
  const [filters, setFilters] = useState<TaskFilters>(EMPTY_FILTERS);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    if (!project) return;
    setFilters(EMPTY_FILTERS);
    try {
      const stored = window.localStorage.getItem(`vela.view.${project.id}`);
      if (stored === "board" || stored === "list" || stored === "calendar") {
        setView(stored);
      }
    } catch {
      // Storage can be unavailable in private mode.
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project?.id]);

  useEffect(() => {
    if (!project) return;
    try {
      window.localStorage.setItem(`vela.view.${project.id}`, view);
    } catch {
      // Ignore quota errors.
    }
  }, [view, project]);

  if (!project) {
    return (
      <div className="flex h-[calc(100svh-48px)] items-center justify-center">
        <EmptyState
          icon={FolderX}
          title="Projet introuvable"
          description="Ce projet n'existe pas ou a été archivé. Retournez à votre espace de travail pour continuer."
          action={
            <Button size="sm" variant="secondary" asChild>
              <Link href={`/w/${workspace.slug}`}>Retour à l'espace</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const lead = activeMembers.find((member) => member.id === project.leadId);
  const projectTasks = allTasks.filter(
    (task) => task.projectId === project.id,
  );
  const filteredTasks = filterTasks(projectTasks, filters);
  const projectMembers = activeMembers.filter(
    (member) =>
      member.id === project.leadId ||
      projectTasks.some((task) => task.assigneeId === member.id),
  );

  const canWrite = can("task:write");
  const openTasks = projectTasks.filter(
    (task) => !task.completedAt,
  ).length;

  return (
    <div className="flex h-[calc(100svh-48px)] min-h-0 flex-col overflow-hidden">
      <header className="shrink-0 bg-card px-4 pb-3 pt-4 md:px-6">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
          <ProjectContextMenu project={project}>
            <div className="flex min-w-0 items-start gap-3">
              <ProjectIcon
                project={project}
                size={30}
                className="mt-0.5 rounded-[7px]"
              />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-[19px] font-semibold leading-tight tracking-[-0.024em] text-foreground">
                  {project.name}
                </h1>
                <span className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[9.5px] font-medium text-subtle">
                  {project.key}
                </span>
                {project.status === "archived" ? (
                  <span className="rounded-full bg-accent px-2 py-0.5 text-[9.5px] font-medium text-muted-foreground">
                    Archivé
                  </span>
                ) : null}
              </div>
              {project.description ? (
                <p className="mt-1 line-clamp-1 max-w-2xl text-[12px] text-muted-foreground">
                  {project.description}
                </p>
              ) : null}
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10.5px] text-subtle">
                {lead ? (
                  <span className="flex items-center gap-1.5">
                    <UserAvatar member={lead} size={15} />
                    <span>{lead.name}</span>
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5">
                    <span className="size-[6px] rounded-full bg-border-strong" />
                    Sans responsable
                  </span>
                )}
                <span className="text-subtle">·</span>
                <span className="flex items-center gap-1">
                  <CalendarDays className="size-3" />
                  {project.targetDate
                    ? formatDate(project.targetDate, "d MMM yyyy")
                    : "Pas d'échéance"}
                </span>
                <span className="text-subtle">·</span>
                <span>
                  {openTasks} tâche{openTasks > 1 ? "s" : ""} ouverte
                  {openTasks > 1 ? "s" : ""}
                </span>
              </div>
              </div>
            </div>
          </ProjectContextMenu>

          <div className="flex shrink-0 items-center gap-2">
            <AvatarStack
              members={projectMembers}
              max={3}
              size={25}
              className="hidden sm:flex"
            />
            {can("member:manage") ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setInviteOpen(true)}
              >
                <UserPlus className="size-3.5" />
                <span className="hidden sm:inline">Partager</span>
              </Button>
            ) : null}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="secondary" size="icon-sm" aria-label="Actions du projet">
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-[220px]">
                <DropdownMenuItem
                  onSelect={() =>
                    void navigator.clipboard
                      .writeText(window.location.href)
                      .then(() => toast.success("Lien du projet copié"))
                  }
                >
                  <Copy />
                  Copier le lien
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => {
                    void refresh();
                    toast.success("Projet actualisé");
                  }}
                >
                  <RefreshCw />
                  Actualiser
                </DropdownMenuItem>
                {can("project:manage") ? (
                  <DropdownMenuItem onSelect={() => setSettingsOpen(true)}>
                    <Settings2 />
                    Paramètres du projet
                  </DropdownMenuItem>
                ) : null}
                {can("project:manage") ? (
                  <>
                    <DropdownMenuSeparator />
                    {project.status !== "archived" ? (
                      <DropdownMenuItem
                        destructive
                        onSelect={() => setArchiveOpen(true)}
                      >
                        <Archive />
                        Archiver le projet
                      </DropdownMenuItem>
                    ) : null}
                    <DropdownMenuItem
                      destructive
                      onSelect={() => setDeleteOpen(true)}
                    >
                      <Trash2 />
                      Supprimer le projet
                    </DropdownMenuItem>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>
            {canWrite ? (
              <Button
                size="sm"
                onClick={() => openCreateTask({ projectId: project.id })}
                className="gap-1.5"
              >
                <Plus className="size-3.5" />
                Nouvelle tâche
                <Kbd className="ml-0.5 hidden border-white/15 bg-white/10 text-white/65 lg:inline-flex">
                  C
                </Kbd>
              </Button>
            ) : null}
          </div>
        </div>
      </header>

      <div className="flex h-11 shrink-0 items-center gap-2 overflow-x-auto border-y border-border bg-card px-4 scrollbar-none md:px-6">
        <div className="flex h-[27px] shrink-0 items-center rounded-lg border border-border bg-surface p-0.5">
          {VIEWS.map((item) => {
            const Icon = item.icon;
            const active = view === item.value;
            return (
              <button
                key={item.value}
                onClick={() => setView(item.value)}
                className={cn(
                  "flex h-[22px] items-center gap-1.5 rounded-md px-2 text-[11px] font-medium transition",
                  active
                    ? "bg-card text-foreground shadow-[0_1px_2px_rgb(var(--shadow-rgb)/0.08)]"
                    : "text-subtle hover:text-foreground",
                )}
              >
                <Icon className="size-3.5" strokeWidth={1.9} />
                <span className="hidden md:inline">{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <span className="mr-1 hidden text-[10px] tabular-nums text-subtle lg:inline">
            {hasActiveFilters(filters)
              ? `${filteredTasks.length} sur ${projectTasks.length}`
              : `${projectTasks.length} tâche${projectTasks.length > 1 ? "s" : ""}`}
          </span>
          <SearchInput filters={filters} onChange={setFilters} />
          <FilterButton filters={filters} onChange={setFilters} />
        </div>
      </div>

      <FilterChips filters={filters} onChange={setFilters} />

      <div className="min-h-0 flex-1">
        {view === "board" ? (
          <KanbanBoard projectId={project.id} tasks={filteredTasks} />
        ) : view === "list" ? (
          <ListView
            projectId={project.id}
            tasks={filteredTasks}
            hasAnyTasks={projectTasks.length > 0}
          />
        ) : (
          <CalendarView projectId={project.id} tasks={filteredTasks} />
        )}
      </div>

      <InviteMembersDialog open={inviteOpen} onOpenChange={setInviteOpen} />
      <ProjectSettingsDialog
        project={project}
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
      />

      <AlertDialog open={archiveOpen} onOpenChange={setArchiveOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archiver « {project.name} » ?</AlertDialogTitle>
            <AlertDialogDescription>
              Le projet et ses {projectTasks.length} tâches seront masqués de la
              navigation. Les données restent conservées et pourront être
              restaurées ultérieurement.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                archiveProject.mutate(project.id, {
                  onSuccess: () => {
                    toast.success("Projet archivé");
                    router.push(`/w/${workspace.slug}`);
                  },
                });
              }}
            >
              Archiver
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer « {project.name} » ?</AlertDialogTitle>
            <AlertDialogDescription>
              Cette action est définitive. Le projet et ses{" "}
              {projectTasks.length} tâche
              {projectTasks.length > 1 ? "s" : ""}, commentaires et pièces
              jointes seront supprimés.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              className="bg-danger text-danger-foreground hover:bg-danger/90"
              disabled={deleteProject.isPending}
              onClick={() => {
                deleteProject.mutate(project.id, {
                  onSuccess: () => {
                    toast.success(`« ${project.name} » supprimé`);
                    router.push(`/w/${workspace.slug}`);
                  },
                });
              }}
            >
              Supprimer définitivement
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
