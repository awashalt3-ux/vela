"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Check,
  ChevronsUpDown,
  CircleUserRound,
  Inbox,
  LayoutDashboard,
  ListChecks,
  Lock,
  Plus,
  Settings2,
  UserPlus,
  UsersRound,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { Member } from "@/lib/types";
import {
  useWorkspace,
  useWorkspaceUI,
} from "@/components/workspace-provider";
import {
  useCreateWorkspace,
  useFriendsQuery,
  useSwitchProfile,
  useWorkspacesQuery,
} from "@/lib/data/queries";
import { useQueryClient } from "@tanstack/react-query";
import { WorkspaceGlyph } from "@/components/common/workspace-glyph";
import { ProjectIcon } from "@/components/common/project-icon";
import { UserAvatar } from "@/components/common/user-avatar";
import { ThemeLogo } from "@/components/theme/theme-logo";
import { ProjectContextMenu } from "@/components/projects/project-context-menu";
import { FriendsDialog } from "@/components/friends/friends-dialog";
import { ProfileDialog } from "@/components/profiles/profile-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function AppSidebar() {
  const {
    snapshot,
    workspace,
    currentUser,
    activeProjects,
    activeMembers,
    tasks,
    statuses,
  } = useWorkspace();
  const {
    sidebarOpen,
    setSidebarOpen,
    openCreateProject,
    openCreateTask,
  } = useWorkspaceUI();
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: workspaces } = useWorkspacesQuery();
  const { data: friends } = useFriendsQuery();
  const createWorkspace = useCreateWorkspace();
  const switchProfile = useSwitchProfile();

  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [createWorkspaceOpen, setCreateWorkspaceOpen] = useState(false);
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [workspaceName, setWorkspaceName] = useState("");

  const base = `/w/${workspace.slug}`;
  const inboxHref = `${base}/inbox`;
  const myTasksHref = `${base}/my-tasks`;
  const settingsHref = `${base}/settings`;

  const unreadCount = snapshot.notifications.filter(
    (notification) => !notification.readAt,
  ).length;
  const myOpenTasks = tasks.filter(
    (task) =>
      task.assigneeId === currentUser.id &&
      statuses.find((status) => status.id === task.statusId)?.category !==
        "completed",
  ).length;

  const linkClass = (active: boolean) =>
    cn(
      "group flex h-[30px] items-center gap-2 rounded-[7px] px-2 text-[12.5px] font-[450] text-muted-foreground transition-colors",
      "hover:bg-sidebar-accent hover:text-foreground",
      active && "bg-surface-strong font-medium text-foreground",
    );

  const closeMobile = () => setSidebarOpen(false);

  async function handleCreateWorkspace() {
    const name = workspaceName.trim();
    if (name.length < 2) return;
    const created = await createWorkspace.mutateAsync({ name });
    toast.success("Espace de travail créé", {
      description: "Votre nouvel espace est prêt à accueillir des projets.",
    });
    setCreateWorkspaceOpen(false);
    setWorkspaceName("");
    router.push(`/w/${created.slug}`);
  }

  async function activateProfile(member: Member) {
    if (member.id === currentUser.id || switchProfile.isPending) return;
    try {
      await switchProfile.mutateAsync(member.id);
      toast.success(`Profil actif : ${member.name}`);
    } catch {
      // Erreur affichée globalement.
    }
  }

  async function lockAccess() {
    await fetch("/api/gate", { method: "DELETE" });
    queryClient.clear();
    router.replace("/unlock");
  }

  return (
    <>
      {sidebarOpen ? (
        <button
          className="fixed inset-0 z-40 bg-overlay backdrop-blur-[1px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-label="Fermer la navigation"
        />
      ) : null}

      <aside
        className={cn(
          "app-sidebar fixed inset-y-0 left-0 z-50 flex w-[252px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar transition-transform duration-200 ease-out lg:sticky lg:top-0 lg:z-20 lg:h-svh lg:translate-x-0",
          sidebarOpen ? "translate-x-0 shadow-xl" : "-translate-x-full",
        )}
      >
        <div className="px-2 pb-1 pt-2.5">
          <DropdownMenu open={switcherOpen} onOpenChange={setSwitcherOpen}>
            <DropdownMenuTrigger asChild>
              <button className="flex h-10 w-full items-center gap-2 rounded-lg px-1.5 text-left outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring/30">
                <ThemeLogo
                  name={workspace.name}
                  color={workspace.logoColor}
                  size={27}
                />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[12.5px] font-semibold tracking-[-0.005em] text-foreground">
                    {workspace.name}
                  </span>
                  <span className="truncate text-[10.5px] text-subtle">
                    {workspace.plan} · {activeMembers.length} profils
                  </span>
                </span>
                <ChevronsUpDown className="size-3.5 shrink-0 text-subtle" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-[248px]">
              <DropdownMenuLabel>Espaces de travail</DropdownMenuLabel>
              {(workspaces ?? []).map((item) => (
                <DropdownMenuItem
                  key={item.id}
                  onSelect={() => {
                    if (item.slug !== workspace.slug) {
                      router.push(`/w/${item.slug}`);
                    }
                  }}
                  className="h-auto gap-2.5 py-1.5"
                >
                  <WorkspaceGlyph
                    name={item.name}
                    color={item.logoColor}
                    size={22}
                  />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-[12px] font-medium text-foreground">
                      {item.name}
                    </span>
                    <span className="text-[10.5px] text-subtle">
                      {item.memberCount} membres · {item.projectCount} projets
                    </span>
                  </span>
                  {item.slug === workspace.slug ? (
                    <Check className="size-3.5 text-primary" strokeWidth={2.4} />
                  ) : null}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={(event) => {
                  event.preventDefault();
                  setCreateWorkspaceOpen(true);
                }}
              >
                <Plus />
                Créer un espace de travail
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => {
                  closeMobile();
                  router.push(settingsHref);
                }}
              >
                <Settings2 />
                Paramètres de l'espace
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pb-2">
          <nav className="mt-3 flex flex-col gap-0.5">
            <Link
              href={inboxHref}
              onClick={closeMobile}
              className={linkClass(pathname === inboxHref)}
            >
              <Inbox
                className="size-4 text-subtle group-hover:text-foreground"
                strokeWidth={1.8}
              />
              <span className="flex-1">Boîte de réception</span>
              {unreadCount ? (
                <span className="inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-primary px-1 text-[9.5px] font-semibold text-primary-foreground">
                  {unreadCount}
                </span>
              ) : null}
            </Link>
            <Link
              href={myTasksHref}
              onClick={closeMobile}
              className={linkClass(pathname === myTasksHref)}
            >
              <ListChecks
                className="size-4 text-subtle group-hover:text-foreground"
                strokeWidth={1.8}
              />
              <span className="flex-1">Mes tâches</span>
              {myOpenTasks ? (
                <span className="text-[10.5px] tabular-nums text-subtle">
                  {myOpenTasks}
                </span>
              ) : null}
            </Link>
            <Link
              href={base}
              onClick={closeMobile}
              className={linkClass(pathname === base)}
            >
              <LayoutDashboard
                className="size-4 text-subtle group-hover:text-foreground"
                strokeWidth={1.8}
              />
              <span className="flex-1">Vue d'ensemble</span>
            </Link>
          </nav>

          <div className="mt-5 flex items-center justify-between px-2">
            <span className="text-[10.5px] font-medium uppercase tracking-[0.075em] text-subtle">
              Projets
            </span>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={openCreateProject}
                  className="flex size-5 items-center justify-center rounded text-subtle transition hover:bg-sidebar-accent hover:text-foreground"
                  aria-label="Nouveau projet"
                >
                  <Plus className="size-3.5" strokeWidth={2} />
                </button>
              </TooltipTrigger>
              <TooltipContent>Nouveau projet</TooltipContent>
            </Tooltip>
          </div>

          <nav className="mt-1 flex flex-col gap-0.5">
            {activeProjects.map((project) => {
              const href = `${base}/p/${project.slug}`;
              const active = pathname.startsWith(href);
              const projectOpenTasks = tasks.filter(
                (task) =>
                  task.projectId === project.id &&
                  statuses.find((status) => status.id === task.statusId)
                    ?.category !== "completed",
              ).length;
              return (
                <ProjectContextMenu key={project.id} project={project}>
                  <Link
                    href={href}
                    onClick={closeMobile}
                    className={linkClass(active)}
                  >
                    <ProjectIcon
                      project={project}
                      size={16}
                      className="rounded-[4px]"
                    />
                    <span className="truncate">{project.name}</span>
                    <span className="ml-auto text-[10.5px] tabular-nums text-subtle">
                      {projectOpenTasks || ""}
                    </span>
                  </Link>
                </ProjectContextMenu>
              );
            })}

            {activeProjects.length === 0 ? (
              <button
                onClick={openCreateProject}
                className="mt-0.5 flex h-[30px] items-center gap-2 rounded-[7px] border border-dashed border-border-strong px-2 text-[11.5px] text-subtle transition hover:border-border-hover hover:text-foreground"
              >
                <Plus className="size-3.5" />
                Créer votre premier projet
              </button>
            ) : null}
          </nav>

          <button
            onClick={() => openCreateTask()}
            className="mt-2 flex h-[29px] items-center gap-2 rounded-[7px] px-2 text-[11.5px] text-subtle transition hover:bg-sidebar-accent hover:text-foreground"
          >
            <Plus className="size-3.5" />
            Nouvelle tâche
          </button>

          <div className="mt-auto pt-6">
            <div className="mx-2 flex items-center gap-1.5 border-t border-sidebar-border pb-1 pt-3 text-[10px] text-subtle">
              <span className="live-dot size-1.5 rounded-full bg-success" />
              <span>Base locale</span>
              <span className="ml-auto flex items-center gap-1">
                {activeMembers.slice(0, 3).map((member, index) => (
                  <UserAvatar
                    key={member.id}
                    member={member}
                    size={15}
                    className={index === 0 ? "" : "-ml-1"}
                  />
                ))}
                <span>{activeMembers.length}</span>
              </span>
            </div>
          </div>
        </div>

        <div className="border-t border-sidebar-border p-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex w-full items-center gap-2 rounded-lg px-1.5 py-1.5 text-left outline-none transition-colors hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring/30">
                <UserAvatar member={currentUser} size={25} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[12px] font-medium leading-tight text-foreground">
                    {currentUser.name}
                  </span>
                  <span className="truncate text-[10px] text-subtle">
                    {currentUser.title || "Profil"}
                  </span>
                </span>
                <ChevronsUpDown className="size-3.5 text-subtle" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="start"
              side="top"
              sideOffset={8}
              className="w-[248px]"
            >
              <div className="flex items-center gap-2.5 px-2 py-2">
                <UserAvatar member={currentUser} size={32} />
                <div className="min-w-0">
                  <div className="truncate text-[12.5px] font-medium">
                    {currentUser.name}
                  </div>
                  <div className="truncate text-[10.5px] text-subtle">
                    {currentUser.title || "Profil"}
                  </div>
                </div>
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>Changer de profil</DropdownMenuLabel>
              {activeMembers.map((member) => {
                const isActive = member.id === currentUser.id;
                return (
                  <DropdownMenuItem
                    key={member.id}
                    disabled={isActive}
                    onSelect={() => void activateProfile(member)}
                    className="gap-2"
                  >
                    <UserAvatar member={member} size={20} />
                    <span className="flex-1 truncate">{member.name}</span>
                    {isActive ? (
                      <Check className="size-3.5 text-primary" strokeWidth={2.4} />
                    ) : null}
                  </DropdownMenuItem>
                );
              })}
              <DropdownMenuItem
                onSelect={() => {
                  closeMobile();
                  setProfileDialogOpen(true);
                }}
              >
                <UserPlus />
                Nouveau profil
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => router.push(settingsHref)}>
                <Settings2 />
                Paramètres
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => router.push(`${settingsHref}?tab=profiles`)}
              >
                <UsersRound />
                Gérer les profils
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={() => {
                  closeMobile();
                  setFriendsOpen(true);
                }}
              >
                <UsersRound />
                Amis
                {(friends?.incoming.length ?? 0) > 0 ? (
                  <span className="ml-auto inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-primary px-1 text-[9.5px] font-semibold text-primary-foreground">
                    {friends?.incoming.length}
                  </span>
                ) : null}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => router.push(myTasksHref)}>
                <CircleUserRound />
                Mes tâches
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => void lockAccess()}>
                <Lock />
                Verrouiller l&apos;accès
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <div className="flex items-center justify-between px-2 py-1.5">
                <span className="text-[10px] text-subtle">Vela · v1.0</span>
                <span className="flex items-center gap-1 rounded-full bg-success-soft px-1.5 py-0.5 text-[9.5px] font-medium text-success-text">
                  <span className="size-1 rounded-full bg-success" />
                  EN LIGNE
                </span>
              </div>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>

      <ProfileDialog
        key={`profile-${profileDialogOpen}`}
        open={profileDialogOpen}
        onOpenChange={setProfileDialogOpen}
      />

      <FriendsDialog open={friendsOpen} onOpenChange={setFriendsOpen} />

      <Dialog
        open={createWorkspaceOpen}
        onOpenChange={(open) => {
          setCreateWorkspaceOpen(open);
          if (!open) setWorkspaceName("");
        }}
      >
        <DialogContent className="max-w-[440px]">
          <DialogHeader>
            <DialogTitle>Créer un espace de travail</DialogTitle>
            <DialogDescription>
              Un espace dédié à votre équipe, vos projets et vos rituels.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void handleCreateWorkspace();
            }}
          >
            <div className="px-5 pb-5 pt-4">
              <Label htmlFor="workspace-name">Nom de l'espace</Label>
              <div className="mt-1.5 flex items-center gap-2">
                <WorkspaceGlyph
                  name={workspaceName || "V"}
                  color="#5b5bd6"
                  size={34}
                />
                <Input
                  id="workspace-name"
                  autoFocus
                  value={workspaceName}
                  onChange={(event) => setWorkspaceName(event.target.value)}
                  placeholder="Ex. Atelier Horizon"
                />
              </div>
              <p className="mt-2 text-[11.5px] leading-relaxed text-subtle">
                Les statuts et libellés par défaut seront créés automatiquement.
              </p>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setCreateWorkspaceOpen(false)}
              >
                Annuler
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={workspaceName.trim().length < 2 || createWorkspace.isPending}
              >
                {createWorkspace.isPending ? "Création…" : "Créer l'espace"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

    </>
  );
}
