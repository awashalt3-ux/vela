"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { Topbar } from "@/components/layout/topbar";
import { useWorkspaceUI } from "@/components/workspace-provider";
import { TaskDetailDialog } from "@/components/tasks/task-detail-dialog";
import { CreateTaskDialog } from "@/components/tasks/create-task-dialog";
import { CreateProjectDialog } from "@/components/projects/create-project-dialog";
import { CommandMenu } from "@/components/command-menu";
import { isEditableTarget } from "@/lib/utils";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const {
    closeTask,
    setSidebarOpen,
    setCommandOpen,
    commandOpen,
    openCreateTask,
    createTaskDefaults,
  } = useWorkspaceUI();

  useEffect(() => {
    setSidebarOpen(false);
    closeTask();
    // The route changed: the panel and mobile drawer should not linger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const mod = event.metaKey || event.ctrlKey;
      if (mod && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen(!commandOpen);
        return;
      }

      if (
        event.key.toLowerCase() === "c" &&
        !mod &&
        !event.altKey &&
        !isEditableTarget(event.target) &&
        !document.querySelector('[role="dialog"][data-state="open"]')
      ) {
        event.preventDefault();
        openCreateTask();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [commandOpen, openCreateTask, setCommandOpen]);

  return (
    <div className="flex min-h-svh w-full bg-background">
      <AppSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="flex min-w-0 flex-1 flex-col">{children}</main>
      </div>

      <TaskDetailDialog />
      <CreateTaskDialog
        key={`create-task-${createTaskDefaults ? "open" : "closed"}`}
      />
      <CreateProjectDialog />
      <CommandMenu />
    </div>
  );
}
