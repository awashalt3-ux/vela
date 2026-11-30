"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, PanelLeftClose, Search } from "lucide-react";
import { useWorkspace, useWorkspaceUI } from "@/components/workspace-provider";
import { NotificationsPopover } from "@/components/layout/notifications-popover";
import { ThemeMenu } from "@/components/theme/theme-picker";
import { ProjectIcon } from "@/components/common/project-icon";
import { Kbd } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export function Topbar() {
  const { workspace, snapshot, projectById } = useWorkspace();
  const { setSidebarOpen, setCommandOpen } = useWorkspaceUI();
  const pathname = usePathname();
  const base = `/w/${workspace.slug}`;

  const projectSlug = pathname.startsWith(`${base}/p/`)
    ? pathname.slice(`${base}/p/`.length).split("/")[0]
    : null;
  const project = projectSlug
    ? snapshot.projects.find((item) => item.slug === projectSlug)
    : null;

  const pageLabel = project
    ? null
    : pathname === base
      ? "Vue d'ensemble"
      : pathname === `${base}/inbox`
        ? "Boîte de réception"
        : pathname === `${base}/my-tasks`
          ? "Mes tâches"
          : pathname === `${base}/settings`
            ? "Paramètres"
            : "Vela";

  return (
    <header className="app-topbar sticky top-0 z-30 flex h-12 shrink-0 items-center justify-between gap-3 border-b border-border bg-card/92 px-3 backdrop-blur-md md:px-5">
      <div className="flex min-w-0 items-center gap-2">
        <button
          onClick={() => setSidebarOpen(true)}
          className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-surface-hover hover:text-foreground lg:hidden"
          aria-label="Ouvrir la navigation"
        >
          <Menu className="size-4" strokeWidth={1.9} />
        </button>

        <nav className="flex min-w-0 items-center gap-1.5 text-[11.5px]">
          <Link
            href={base}
            className="hidden items-center gap-1.5 rounded px-1 py-0.5 text-muted-foreground transition hover:bg-surface-hover hover:text-foreground sm:inline-flex"
          >
            <span className="max-w-[140px] truncate">{workspace.name}</span>
          </Link>
          <span className="hidden text-subtle sm:inline">/</span>
          {project ? (
            <span className="flex min-w-0 items-center gap-1.5 rounded px-1 py-0.5 text-foreground">
              <ProjectIcon project={project} size={15} className="rounded-[4px]" />
              <span className="max-w-[200px] truncate font-medium">
                {project.name}
              </span>
            </span>
          ) : (
            <span className="truncate rounded px-1 py-0.5 font-medium text-foreground">
              {pageLabel}
            </span>
          )}
        </nav>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <button
          onClick={() => setCommandOpen(true)}
          className={cn(
            "hidden h-7 w-[206px] items-center gap-2 rounded-[7px] border border-border bg-surface pl-2 pr-1.5 text-[11.5px] text-subtle transition hover:border-border-strong hover:bg-card hover:text-muted-foreground md:flex",
          )}
        >
          <Search className="size-3.5" strokeWidth={1.9} />
          <span className="flex-1 text-left">Rechercher…</span>
          <Kbd className="border-border/80 bg-card">⌘K</Kbd>
        </button>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={() => setCommandOpen(true)}
              className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-surface-hover hover:text-foreground md:hidden"
              aria-label="Rechercher"
            >
              <Search className="size-4" strokeWidth={1.9} />
            </button>
          </TooltipTrigger>
          <TooltipContent>Rechercher</TooltipContent>
        </Tooltip>

        <ThemeMenu />

        <NotificationsPopover />

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={() => setSidebarOpen(true)}
              className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-surface-hover hover:text-foreground lg:hidden"
              aria-label="Afficher la barre latérale"
            >
              <PanelLeftClose className="size-4" strokeWidth={1.8} />
            </button>
          </TooltipTrigger>
          <TooltipContent>Navigation</TooltipContent>
        </Tooltip>
      </div>
    </header>
  );
}
