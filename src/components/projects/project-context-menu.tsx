"use client";

import { useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Archive,
  ExternalLink,
  Link2,
  Pencil,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { Project } from "@/lib/types";
import { useWorkspace } from "@/components/workspace-provider";
import { useArchiveProject, useDeleteProject } from "@/lib/data/queries";
import { ProjectSettingsDialog } from "@/components/projects/project-settings-dialog";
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

export function ProjectContextMenu({
  project,
  children,
}: {
  project: Project;
  children: ReactNode;
}) {
  const { workspace, tasks, can } = useWorkspace();
  const router = useRouter();
  const pathname = usePathname();
  const archiveProject = useArchiveProject();
  const deleteProject = useDeleteProject();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const manage = can("project:manage");
  const href = `/w/${workspace.slug}/p/${project.slug}`;
  const taskCount = tasks.filter(
    (task) => task.projectId === project.id,
  ).length;
  const insideProject = pathname.startsWith(href);

  function copyLink() {
    void navigator.clipboard
      .writeText(`${window.location.origin}${href}`)
      .then(
        () => toast.success("Lien du projet copié"),
        () => toast.error("Copie impossible"),
      );
  }

  function leaveProjectIfNeeded() {
    if (insideProject) router.push(`/w/${workspace.slug}`);
  }

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent className="w-[226px]">
        <ContextMenuLabel className="truncate">{project.name}</ContextMenuLabel>
        <ContextMenuItem onSelect={() => router.push(href)}>
          <ExternalLink />
          Ouvrir le projet
        </ContextMenuItem>
        <ContextMenuItem onSelect={copyLink}>
          <Link2 />
          Copier le lien
        </ContextMenuItem>
        {manage ? (
          <>
            <ContextMenuSeparator />
            <ContextMenuItem onSelect={() => setSettingsOpen(true)}>
              <Pencil />
              Modifier le projet
            </ContextMenuItem>
            {project.status !== "archived" ? (
              <ContextMenuItem onSelect={() => setArchiveOpen(true)}>
                <Archive />
                Archiver le projet
              </ContextMenuItem>
            ) : null}
            <ContextMenuSeparator />
            <ContextMenuItem
              destructive
              onSelect={() => setDeleteOpen(true)}
            >
              <Trash2 />
              Supprimer le projet
            </ContextMenuItem>
          </>
        ) : null}
      </ContextMenuContent>

      {manage ? (
        <>
          <ProjectSettingsDialog
            project={project}
            open={settingsOpen}
            onOpenChange={setSettingsOpen}
          />

          <AlertDialog open={archiveOpen} onOpenChange={setArchiveOpen}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  Archiver « {project.name} » ?
                </AlertDialogTitle>
                <AlertDialogDescription>
                  Le projet et ses {taskCount} tâche
                  {taskCount > 1 ? "s" : ""} seront masqués de la navigation.
                  Les données restent conservées.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Annuler</AlertDialogCancel>
                <AlertDialogAction
                  disabled={archiveProject.isPending}
                  onClick={() =>
                    archiveProject.mutate(project.id, {
                      onSuccess: () => {
                        toast.success("Projet archivé");
                        leaveProjectIfNeeded();
                      },
                    })
                  }
                >
                  Archiver
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  Supprimer « {project.name} » ?
                </AlertDialogTitle>
                <AlertDialogDescription>
                  Cette action est définitive. Le projet et ses {taskCount}{" "}
                  tâche{taskCount > 1 ? "s" : ""}, commentaires et pièces
                  jointes seront supprimés.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Annuler</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-danger text-danger-foreground hover:bg-danger/90"
                  disabled={deleteProject.isPending}
                  onClick={() =>
                    deleteProject.mutate(project.id, {
                      onSuccess: () => {
                        toast.success(`« ${project.name} » supprimé`);
                        leaveProjectIfNeeded();
                      },
                    })
                  }
                >
                  Supprimer définitivement
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      ) : null}
    </ContextMenu>
  );
}
