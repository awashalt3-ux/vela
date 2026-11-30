"use client";

import { useEffect, useState } from "react";
import { CalendarDays, Check, Loader2, UserPlus, UsersRound } from "lucide-react";
import { toast } from "sonner";
import type { Project, ProjectIconName } from "@/lib/types";
import {
  PROJECT_COLORS,
  cn,
  dateInputToISO,
  formatDateInput,
} from "@/lib/utils";
import { useWorkspace } from "@/components/workspace-provider";
import {
  useFriendsQuery,
  useInviteFriendToProject,
  useUpdateProject,
} from "@/lib/data/queries";
import {
  PROJECT_ICON_OPTIONS,
  ProjectGlyph,
} from "@/components/common/project-icon";
import { UserAvatar } from "@/components/common/user-avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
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

export function ProjectSettingsDialog({
  project,
  open,
  onOpenChange,
}: {
  project: Project;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { activeMembers, can } = useWorkspace();
  const updateProject = useUpdateProject();
  const friends = useFriendsQuery();
  const inviteFriend = useInviteFriendToProject();
  const [pendingFriendId, setPendingFriendId] = useState<string | null>(null);

  const memberIds = new Set(activeMembers.map((member) => member.id));
  const invitableFriends = (friends.data?.friends ?? []).filter(
    (friend) => !memberIds.has(friend.userId),
  );
  const canShare = can("member:manage");

  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description);
  const [icon, setIcon] = useState<ProjectIconName>(project.icon);
  const [color, setColor] = useState(project.color);
  const [leadId, setLeadId] = useState(project.leadId ?? "none");
  const [targetDate, setTargetDate] = useState(
    project.targetDate ? formatDateInput(project.targetDate) : "",
  );

  useEffect(() => {
    if (!open) return;
    setName(project.name);
    setDescription(project.description);
    setIcon(project.icon);
    setColor(project.color);
    setLeadId(project.leadId ?? "none");
    setTargetDate(project.targetDate ? formatDateInput(project.targetDate) : "");
  }, [open, project]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim() || updateProject.isPending) return;
    try {
      await updateProject.mutateAsync({
        projectId: project.id,
        patch: {
          name: name.trim(),
          description: description.trim(),
          icon,
          color,
          leadId: leadId === "none" ? null : leadId,
          targetDate: targetDate ? dateInputToISO(targetDate) : null,
        },
      });
      toast.success("Projet mis à jour");
      onOpenChange(false);
    } catch {
      // Global error toast.
    }
  }

  if (!can("project:manage")) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[520px] overflow-hidden p-0">
        <form onSubmit={handleSubmit}>
          <div className="border-b border-border px-5 py-4">
            <DialogHeader className="p-0">
              <DialogTitle>Paramètres du projet</DialogTitle>
              <DialogDescription>
                Les changements s'appliquent immédiatement à toute l'équipe.
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="max-h-[60svh] space-y-4 overflow-y-auto px-5 py-5">
            <div className="flex items-start gap-3">
              <ProjectGlyph icon={icon} color={color} size={38} />
              <div className="min-w-0 flex-1">
                <Input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Nom du projet"
                  className="h-8 text-[14px] font-medium"
                />
                <p className="mt-1 flex items-center gap-1.5 text-[10px] text-subtle">
                  Identifiants&nbsp;:{" "}
                  <span className="rounded border border-border bg-surface px-1 py-0.5 font-mono text-[9.5px]">
                    {project.key}-xxx
                  </span>
                </p>
              </div>
            </div>

            <div>
              <div className="mb-1 text-[10.5px] font-medium text-subtle">
                Description
              </div>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={2}
                placeholder="Objectif du projet…"
                className="w-full resize-none rounded-lg border border-border-strong bg-card px-2.5 py-2 text-[12.5px] leading-relaxed outline-none transition hover:border-border-hover focus-visible:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring/20 placeholder:text-subtle"
              />
            </div>

            <div className="space-y-1.5">
              <div className="text-[10.5px] font-medium text-subtle">Icône</div>
              <div className="flex flex-wrap gap-1.5">
                {PROJECT_ICON_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const active = icon === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      title={option.label}
                      onClick={() => setIcon(option.value)}
                      className={cn(
                        "flex size-7 items-center justify-center rounded-md border transition",
                        active
                          ? "border-transparent text-white"
                          : "border-border bg-card text-muted-foreground hover:border-border-strong hover:bg-surface",
                      )}
                      style={active ? { backgroundColor: color } : undefined}
                    >
                      <Icon className="size-3.5" strokeWidth={1.9} />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[10.5px] font-medium text-subtle">Couleur</div>
              <div className="flex flex-wrap gap-2">
                {PROJECT_COLORS.map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setColor(value)}
                    className={cn(
                      "size-[20px] rounded-full transition-transform hover:scale-110",
                      color === value
                        ? "ring-2 ring-foreground/30 ring-offset-2 ring-offset-card"
                        : "ring-1 ring-foreground/10",
                    )}
                    style={{ backgroundColor: value }}
                    aria-label={`Couleur ${value}`}
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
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
                          size={16}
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
                          <UserAvatar member={member} size={16} />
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

            {canShare ? (
              <div className="rounded-lg border border-border bg-surface/50">
                <div className="flex items-start gap-2 border-b border-border px-3 py-2.5">
                  <UsersRound className="mt-0.5 size-3.5 shrink-0 text-primary" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium">
                      Partager avec un ami
                    </p>
                    <p className="mt-0.5 text-[10px] leading-relaxed text-subtle">
                      Un ami invité rejoint tout l&apos;espace de travail et voit
                      ce projet.
                    </p>
                  </div>
                </div>

                {friends.isPending ? (
                  <div className="flex items-center gap-2 px-3 py-2.5 text-[10.5px] text-subtle">
                    <Loader2 className="size-3.5 animate-spin" />
                    Chargement de vos amis…
                  </div>
                ) : invitableFriends.length ? (
                  <div className="divide-y divide-border/60">
                    {invitableFriends.map((friend) => (
                      <div
                        key={friend.friendshipId}
                        className="flex items-center gap-2.5 px-3 py-2"
                      >
                        <UserAvatar
                          member={{
                            name: friend.name,
                            avatarColor: friend.avatarColor,
                            status: "active",
                          }}
                          size={24}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[11.5px] font-medium">
                            {friend.name}
                          </div>
                          <div className="truncate text-[10px] text-subtle">
                            {friend.email}
                          </div>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          className="h-7"
                          disabled={pendingFriendId === friend.userId}
                          onClick={() => {
                            setPendingFriendId(friend.userId);
                            inviteFriend.mutate(
                              {
                                projectId: project.id,
                                userId: friend.userId,
                              },
                              {
                                onSuccess: () =>
                                  toast.success(
                                    `${friend.name} a rejoint l'espace`,
                                  ),
                                onSettled: () => setPendingFriendId(null),
                              },
                            );
                          }}
                        >
                          {pendingFriendId === friend.userId ? (
                            <Loader2 className="size-3 animate-spin" />
                          ) : (
                            <UserPlus className="size-3" />
                          )}
                          Inviter
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="px-3 py-2.5 text-[10.5px] leading-relaxed text-subtle">
                    {(friends.data?.friends.length ?? 0) > 0 ? (
                      <span className="flex items-center gap-1.5">
                        <Check className="size-3 text-success" />
                        Tous vos amis ont déjà accès à cet espace.
                      </span>
                    ) : (
                      <>
                        Aucun ami pour le moment. Ajoutez des amis depuis le
                        menu de votre compte, puis revenez ici pour les inviter.
                      </>
                    )}
                  </p>
                )}
              </div>
            ) : null}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => onOpenChange(false)}
            >
              Annuler
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={!name.trim() || updateProject.isPending}
            >
              {updateProject.isPending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : null}
              Enregistrer
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
