"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Loader2, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { useWorkspace, useWorkspaceUI } from "@/components/workspace-provider";
import { useCreateProject } from "@/lib/data/queries";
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
import {
  PROJECT_ICON_OPTIONS,
  ProjectGlyph,
} from "@/components/common/project-icon";
import { UserAvatar } from "@/components/common/user-avatar";
import {
  PROJECT_COLORS,
  cn,
  dateInputToISO,
  projectKeyFromName,
} from "@/lib/utils";
import type { ProjectIconName } from "@/lib/types";

export function CreateProjectDialog() {
  const { workspace, activeMembers, can } = useWorkspace();
  const { createProjectOpen, closeCreateProject } = useWorkspaceUI();
  const createProject = useCreateProject();
  const router = useRouter();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [icon, setIcon] = useState<ProjectIconName>("layers");
  const [color, setColor] = useState(PROJECT_COLORS[0]);
  const [leadId, setLeadId] = useState("none");
  const [targetDate, setTargetDate] = useState("");

  const key = projectKeyFromName(name || "Projet");

  async function handleSubmit(event?: React.FormEvent) {
    event?.preventDefault();
    if (!name.trim() || createProject.isPending) return;
    try {
      const project = await createProject.mutateAsync({
        workspaceId: workspace.id,
        name: name.trim(),
        description: description.trim(),
        icon,
        color,
        leadId: leadId === "none" ? null : leadId,
        targetDate: targetDate ? dateInputToISO(targetDate) : null,
      });
      toast.success("Projet créé", {
        description: `${project.name} est prêt à accueillir ses premières tâches.`,
      });
      closeCreateProject();
      setName("");
      setDescription("");
      router.push(`/w/${workspace.slug}/p/${project.slug}`);
    } catch {
      // Global mutation error.
    }
  }

  if (!createProjectOpen) return null;

  return (
    <Dialog
      open={createProjectOpen}
      onOpenChange={(open) => !open && closeCreateProject()}
    >
      <DialogContent className="max-w-[560px] overflow-hidden p-0" showClose={false}>
        <form
          onSubmit={handleSubmit}
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
              event.preventDefault();
              void handleSubmit();
            }
          }}
        >
          <div className="flex items-start justify-between border-b border-border px-6 py-4">
            <div>
              <DialogTitle>Créer un projet</DialogTitle>
              <DialogDescription className="mt-0.5">
                Un espace de travail dédié à une initiative.
              </DialogDescription>
            </div>
            <button
              type="button"
              onClick={closeCreateProject}
              className="-mr-1 flex size-7 items-center justify-center rounded-md text-subtle transition hover:bg-surface-hover hover:text-foreground"
              aria-label="Fermer"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="max-h-[60svh] overflow-y-auto px-6 py-5">
            <div className="flex items-start gap-3">
              <ProjectGlyph icon={icon} color={color} size={40} />
              <div className="min-w-0 flex-1">
                <input
                  autoFocus
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Nom du projet"
                  className="h-9 w-full border-0 bg-transparent text-[18px] font-semibold tracking-[-0.02em] outline-none placeholder:text-subtle"
                />
                <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px] text-subtle">
                  <span className="rounded border border-border bg-surface px-1 py-0.5 font-mono text-[9.5px] font-medium">
                    {key}
                  </span>
                  <span>Identifiants des tâches : {key}-101, {key}-102…</span>
                </div>
              </div>
            </div>

            <div className="mt-5 space-y-1">
              <div className="text-[10.5px] font-medium text-subtle">Icône</div>
              <div className="flex flex-wrap gap-1.5">
                {PROJECT_ICON_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const active = icon === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setIcon(option.value)}
                      title={option.label}
                      className={cn(
                        "flex size-8 items-center justify-center rounded-lg border transition",
                        active
                          ? "border-transparent text-white shadow-sm"
                          : "border-border bg-card text-muted-foreground hover:border-border-strong hover:bg-surface",
                      )}
                      style={
                        active ? { backgroundColor: color } : undefined
                      }
                    >
                      <Icon className="size-4" strokeWidth={1.9} />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 space-y-1.5">
              <div className="text-[10.5px] font-medium text-subtle">Couleur</div>
              <div className="flex flex-wrap gap-2">
                {PROJECT_COLORS.map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setColor(value)}
                    className={cn(
                      "size-[22px] rounded-full transition-transform hover:scale-110",
                      color === value
                        ? "ring-2 ring-offset-2 ring-offset-card ring-foreground/30"
                        : "ring-1 ring-foreground/10",
                    )}
                    style={{ backgroundColor: value }}
                    aria-label={`Couleur ${value}`}
                  />
                ))}
              </div>
            </div>

            <div className="mt-5">
              <div className="mb-1 text-[10.5px] font-medium text-subtle">
                Description <span className="font-normal">(facultatif)</span>
              </div>
              <textarea
                rows={2}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Quel est le but de ce projet ?"
                className="w-full resize-none rounded-lg border border-border-strong bg-card px-2.5 py-2 text-[12.5px] leading-relaxed outline-none transition hover:border-border-hover focus-visible:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring/20 placeholder:text-subtle"
              />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4">
              <div>
                <div className="mb-1 text-[10.5px] font-medium text-subtle">
                  Responsable
                </div>
                <Select value={leadId} onValueChange={setLeadId}>
                  <SelectTrigger>
                    {leadId === "none" ? (
                      <span className="text-subtle">Non défini</span>
                    ) : (
                      <span className="flex min-w-0 items-center gap-2">
                        <UserAvatar
                          member={activeMembers.find(
                            (member) => member.id === leadId,
                          )}
                          size={17}
                        />
                        <SelectValue />
                      </span>
                    )}
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Non défini</SelectItem>
                    {activeMembers.map((member) => (
                      <SelectItem key={member.id} value={member.id}>
                        <span className="flex items-center gap-2">
                          <UserAvatar member={member} size={17} />
                          {member.name}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <div className="mb-1 text-[10.5px] font-medium text-subtle">
                  Échéance cible
                </div>
                <div className="relative">
                  <CalendarDays className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-subtle" />
                  <Input
                    type="date"
                    value={targetDate}
                    onChange={(event) => setTargetDate(event.target.value)}
                    className="pl-7"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-border bg-surface/70 px-5 py-3">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={closeCreateProject}
            >
              Annuler
            </Button>
            <Button type="submit" size="sm" disabled={!name.trim() || !can("project:create") || createProject.isPending}>
              {createProject.isPending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Plus className="size-3.5" />
              )}
              Créer le projet
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
