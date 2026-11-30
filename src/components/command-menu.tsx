"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  CircleHelp,
  Command as CommandIcon,
  FolderKanban,
  Inbox,
  LayoutDashboard,
  ListChecks,
  Plus,
  Search,
  Settings2,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { useWorkspace, useWorkspaceUI } from "@/components/workspace-provider";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { ProjectIcon } from "@/components/common/project-icon";
import { StatusIcon } from "@/components/common/icons";
import { UserAvatar } from "@/components/common/user-avatar";
import { cn } from "@/lib/utils";

export function CommandMenu() {
  const { workspace, activeProjects, tasks, statuses, currentUser, can } =
    useWorkspace();
  const {
    commandOpen,
    setCommandOpen,
    openTask,
    openCreateTask,
    openCreateProject,
  } = useWorkspaceUI();
  const router = useRouter();
  const [search, setSearch] = useState("");

  const base = `/w/${workspace.slug}`;

  function run(action: () => void) {
    setCommandOpen(false);
    setSearch("");
    action();
  }

  const navigate = (href: string) => run(() => router.push(href));

  return (
    <Dialog
      open={commandOpen}
      onOpenChange={(open) => {
        setCommandOpen(open);
        if (!open) setSearch("");
      }}
    >
      <DialogContent
        showClose={false}
        className="max-w-[620px] overflow-hidden p-0"
        overlayClassName="backdrop-blur-[2px]"
      >
        <DialogTitle className="sr-only">Menu de commandes</DialogTitle>
        <DialogDescription className="sr-only">
          Recherchez une tâche, un projet ou une action.
        </DialogDescription>
        <Command
          value={search}
          onValueChange={setSearch}
          className="[&_[cmdk-group]:not([hidden])_~[cmdk-group]]:pt-0"
        >
          <CommandInput
            placeholder="Rechercher une tâche, un projet ou une action…"
            autoFocus
          />
          <CommandList>
            <CommandEmpty>
              <div className="flex flex-col items-center gap-2 py-4">
                <Search className="size-4 text-subtle" />
                <span>Aucun résultat pour « {search} »</span>
              </div>
            </CommandEmpty>

            <CommandGroup heading="Actions">
              {can("task:write") ? (
                <CommandItem
                  value="nouvelle tache creer"
                  onSelect={() => run(() => openCreateTask())}
                >
                  <Plus />
                  Créer une tâche
                  <CommandShortcut>
                    <Kbd>C</Kbd>
                  </CommandShortcut>
                </CommandItem>
              ) : null}
              {can("project:create") ? (
                <CommandItem
                  value="nouveau projet creer"
                  onSelect={() => run(() => openCreateProject())}
                >
                  <FolderKanban />
                  Créer un projet
                </CommandItem>
              ) : null}
              <CommandItem
                value="mes taches assignees"
                onSelect={() => navigate(`${base}/my-tasks`)}
              >
                <ListChecks />
                Mes tâches
                <span className="ml-auto mr-2 text-[10.5px] text-subtle tabular-nums">
                  {
                    tasks.filter(
                      (task) =>
                        task.assigneeId === currentUser.id &&
                        statuses.find((status) => status.id === task.statusId)
                          ?.category !== "completed",
                    ).length
                  }
                </span>
              </CommandItem>
              <CommandItem
                value="boite reception notifications inbox"
                onSelect={() => navigate(`${base}/inbox`)}
              >
                <Inbox />
                Boîte de réception
              </CommandItem>
              <CommandItem
                value="vue ensemble accueil dashboard"
                onSelect={() => navigate(base)}
              >
                <LayoutDashboard />
                Vue d'ensemble
              </CommandItem>
              <CommandItem
                value="parametres settings"
                onSelect={() => navigate(`${base}/settings`)}
              >
                <Settings2 />
                Paramètres de l'espace
              </CommandItem>
            </CommandGroup>

            <CommandSeparator />

            <CommandGroup heading="Projets">
              {activeProjects.map((project) => (
                <CommandItem
                  key={project.id}
                  value={`projet ${project.name} ${project.key}`}
                  onSelect={() =>
                    navigate(`${base}/p/${project.slug}`)
                  }
                >
                  <ProjectIcon
                    project={project}
                    size={16}
                    className="rounded-[4px]"
                  />
                  <span className="truncate">{project.name}</span>
                  <span className="ml-auto text-[10px] font-medium tracking-wider text-subtle">
                    {project.key}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>

            <CommandSeparator />

            <CommandGroup heading="Tâches">
              {tasks.map((task) => {
                const status = statuses.find(
                  (item) => item.id === task.statusId,
                );
                const project = activeProjects.find(
                  (item) => item.id === task.projectId,
                );
                return (
                  <CommandItem
                    key={task.id}
                    value={`tache ${task.identifier} ${task.title}`}
                    onSelect={() => run(() => openTask(task.id))}
                  >
                    <StatusIcon status={status} />
                    <span className="w-[58px] shrink-0 text-[10.5px] font-medium tabular-nums text-subtle">
                      {task.identifier}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{task.title}</span>
                    {project ? (
                      <ProjectIcon
                        project={project}
                        size={14}
                        className="rounded-[3px] opacity-80"
                      />
                    ) : null}
                  </CommandItem>
                );
              })}
            </CommandGroup>

            <CommandSeparator />

            <CommandGroup heading="Aide">
              <CommandItem
                value="copier lien espace travail"
                onSelect={() =>
                  run(() => {
                    void navigator.clipboard
                      .writeText(`${window.location.origin}${base}`)
                      .then(() =>
                        toast.success("Lien de l'espace copié", {
                          description: "Partagez-le avec votre équipe.",
                        }),
                      );
                  })
                }
              >
                <CircleHelp />
                Copier le lien de l'espace
              </CommandItem>
            </CommandGroup>
          </CommandList>

          <div className="flex items-center justify-between border-t border-border bg-surface/60 px-3 py-2 text-[10px] text-subtle">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1">
                <Kbd>↑</Kbd>
                <Kbd>↓</Kbd>
                naviguer
              </span>
              <span className="flex items-center gap-1">
                <Kbd>↵</Kbd>
                ouvrir
              </span>
              <span className="flex items-center gap-1">
                <Kbd>esc</Kbd>
                fermer
              </span>
            </div>
            <span className="flex items-center gap-1.5">
              <span className="live-dot size-1.5 rounded-full bg-success" />
              Vela
            </span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
