"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { useWorkspaceQuery } from "@/lib/data/queries";
import { useWorkspaceEvents } from "@/lib/data/events";
import type {
  ID,
  Label,
  Member,
  Project,
  Status,
  Task,
  WorkspaceSnapshot,
} from "@/lib/types";
import { cn, can as canRole, type Capability } from "@/lib/utils";

interface WorkspaceContextValue {
  snapshot: WorkspaceSnapshot;
  workspace: WorkspaceSnapshot["workspace"];
  currentUser: Member;
  projects: Project[];
  activeProjects: Project[];
  members: Member[];
  activeMembers: Member[];
  statuses: Status[];
  labels: Label[];
  /** Tâches de premier niveau : sous-tâches exclues des listes et du Kanban. */
  tasks: Task[];
  /** Toutes les tâches, sous-tâches comprises. */
  allTasks: Task[];
  subtasksFor: (taskId: ID) => Task[];
  /** Permission calculée depuis le rôle dans cet espace. */
  can: (capability: Capability) => boolean;
  memberById: (id: ID | null | undefined) => Member | undefined;
  projectById: (id: ID | null | undefined) => Project | undefined;
  statusById: (id: ID | null | undefined) => Status | undefined;
  labelById: (id: ID | null | undefined) => Label | undefined;
  refresh: () => Promise<unknown>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export interface NewTaskDefaults {
  projectId?: string;
  statusId?: string;
  dueDate?: string | null;
}

interface WorkspaceUIContextValue {
  openTaskId: string | null;
  openTask: (taskId: ID) => void;
  closeTask: () => void;
  createTaskDefaults: NewTaskDefaults | null;
  openCreateTask: (defaults?: NewTaskDefaults) => void;
  closeCreateTask: () => void;
  createProjectOpen: boolean;
  setCreateProjectOpen: (open: boolean) => void;
  openCreateProject: () => void;
  closeCreateProject: () => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
}

const WorkspaceUIContext = createContext<WorkspaceUIContextValue | null>(null);

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error("useWorkspace doit être utilisé dans WorkspaceProvider.");
  }
  return context;
}

export function useWorkspaceUI() {
  const context = useContext(WorkspaceUIContext);
  if (!context) {
    throw new Error(
      "useWorkspaceUI doit être utilisé dans WorkspaceProvider.",
    );
  }
  return context;
}

export function WorkspaceProvider({
  slug,
  children,
}: {
  slug: string;
  children: ReactNode;
}) {
  const { data, isPending, error, refetch } = useWorkspaceQuery(slug);
  useWorkspaceEvents();
  const [taskId, setTaskId] = useState<string | null>(null);
  const [createTaskDefaults, setCreateTaskDefaults] =
    useState<NewTaskDefaults | null>(null);
  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const uiValue = useMemo<WorkspaceUIContextValue>(
    () => ({
      openTaskId: taskId,
      openTask: (id) => setTaskId(id),
      closeTask: () => setTaskId(null),
      createTaskDefaults,
      openCreateTask: (defaults = {}) => setCreateTaskDefaults({ ...defaults }),
      closeCreateTask: () => setCreateTaskDefaults(null),
      createProjectOpen,
      setCreateProjectOpen,
      openCreateProject: () => setCreateProjectOpen(true),
      closeCreateProject: () => setCreateProjectOpen(false),
      commandOpen,
      setCommandOpen,
      sidebarOpen,
      setSidebarOpen,
    }),
    [taskId, createTaskDefaults, createProjectOpen, commandOpen, sidebarOpen],
  );

  const value = useMemo<WorkspaceContextValue | null>(() => {
    if (!data) return null;
    const memberMap = new Map(data.members.map((member) => [member.id, member]));
    const projectMap = new Map(
      data.projects.map((project) => [project.id, project]),
    );
    const statusMap = new Map(data.statuses.map((status) => [status.id, status]));
    const labelMap = new Map(data.labels.map((label) => [label.id, label]));
    const subtasksByParent = new Map<string, Task[]>();
    const rootTasks: Task[] = [];
    for (const task of data.tasks) {
      if (task.parentId) {
        const siblings = subtasksByParent.get(task.parentId) ?? [];
        siblings.push(task);
        subtasksByParent.set(task.parentId, siblings);
      } else {
        rootTasks.push(task);
      }
    }
    const currentUser: Member =
      memberMap.get(data.currentUserId) ??
      data.members[0] ?? {
        id: data.currentUserId,
        name: "Membre",
        username: null,
        email: "",
        title: "Membre",
        role: "viewer",
        avatarColor: "slate",
        kind: "personal",
        managedBy: null,
        status: "active",
        joinedAt: new Date().toISOString(),
      };

    return {
      snapshot: data,
      workspace: data.workspace,
      currentUser,
      projects: data.projects,
      activeProjects: data.projects.filter(
        (project) => project.status !== "archived",
      ),
      members: data.members,
      activeMembers: data.members.filter((member) => member.status === "active"),
      statuses: data.statuses,
      labels: data.labels,
      tasks: rootTasks,
      allTasks: data.tasks,
      subtasksFor: (id) => subtasksByParent.get(id) ?? [],
      can: (capability) => canRole(currentUser.role, capability),
      memberById: (id) => (id ? memberMap.get(id) : undefined),
      projectById: (id) => (id ? projectMap.get(id) : undefined),
      statusById: (id) => (id ? statusMap.get(id) : undefined),
      labelById: (id) => (id ? labelMap.get(id) : undefined),
      refresh: () => refetch(),
    };
  }, [data, refetch]);

  if (isPending) return <WorkspaceBootSkeleton />;

  if (error || !value) {
    const message =
      error instanceof Error
        ? error.message
        : "Cet espace de travail est inaccessible.";
    return <WorkspaceErrorState message={message} onRetry={() => refetch()} />;
  }

  return (
    <WorkspaceContext.Provider value={value}>
      <WorkspaceUIContext.Provider value={uiValue}>
        {children}
      </WorkspaceUIContext.Provider>
    </WorkspaceContext.Provider>
  );
}

function WorkspaceBootSkeleton() {
  return (
    <div className="flex min-h-svh bg-background">
      <aside className="hidden w-[252px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar p-3 lg:flex">
        <div className="flex items-center gap-2.5 px-2 py-2">
          <div className="size-7 animate-pulse rounded-lg bg-surface-strong" />
          <div className="h-3 w-28 animate-pulse rounded bg-surface-strong" />
        </div>
        <div className="mt-6 space-y-2 px-2">
          {[180, 140, 160, 130, 150, 120].map((width, index) => (
            <div
              key={index}
              className="h-3 animate-pulse rounded bg-surface-strong"
              style={{ width, animationDelay: `${index * 70}ms` }}
            />
          ))}
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-12 items-center justify-between border-b border-border px-5">
          <div className="h-3 w-40 animate-pulse rounded bg-surface-strong" />
          <div className="h-7 w-44 animate-pulse rounded-lg bg-surface-hover" />
        </div>
        <div className="px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="size-8 animate-pulse rounded-lg bg-surface-strong" />
            <div className="h-5 w-56 animate-pulse rounded bg-surface-strong" />
          </div>
          <div className="mt-6 flex gap-3">
            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="h-[420px] w-[300px] animate-pulse rounded-xl border border-border/70 bg-surface"
                style={{ animationDelay: `${item * 90}ms` }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function WorkspaceErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex min-h-svh items-center justify-center bg-surface px-6">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-7 text-center shadow-card">
        <div className="mx-auto flex size-11 items-center justify-center rounded-xl bg-danger-soft text-danger">
          <AlertTriangle className="size-5" strokeWidth={1.8} />
        </div>
        <h1 className="mt-4 text-[16px] font-semibold tracking-[-0.01em]">
          Espace de travail introuvable
        </h1>
        <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
          {message}
        </p>
        <div className="mt-5 flex items-center justify-center gap-2">
          <button
            onClick={onRetry}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-[12.5px] font-medium text-foreground transition hover:bg-surface-hover"
          >
            <RotateCcw className="size-3.5" />
            Réessayer
          </button>
          <Link
            href="/"
            className="inline-flex h-8 items-center rounded-lg bg-foreground px-3 text-[12.5px] font-medium text-background transition hover:bg-foreground/90"
          >
            Retour à l'accueil
          </Link>
        </div>
      </div>
    </div>
  );
}

export function WorkspacePageSkeleton() {
  return (
    <div className={cn("px-6 py-5")}> 
      <div className="h-8 w-64 animate-pulse rounded bg-muted" />
      <div className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="h-24 animate-pulse rounded-xl border border-border bg-surface"
          />
        ))}
      </div>
    </div>
  );
}
