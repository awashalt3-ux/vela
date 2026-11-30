"use client";

import { useState } from "react";
import { Check, Loader2, Mail, ShieldCheck, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { useWorkspace } from "@/components/workspace-provider";
import { useInviteMembers } from "@/lib/data/queries";
import { ROLE_META } from "@/lib/utils";
import type { Role as RoleType } from "@/lib/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { UserAvatar } from "@/components/common/user-avatar";

export function InviteMembersDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { workspace, activeMembers, can } = useWorkspace();
  const invite = useInviteMembers();
  const [emails, setEmails] = useState("");
  const [role, setRole] = useState<RoleType>("member");

  const parsedEmails = emails
    .split(/[\s,;\n]+/)
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!parsedEmails.length) return;
    try {
      await invite.mutateAsync({
        workspaceId: workspace.id,
        input: { emails: parsedEmails, role },
      });
      toast.success(
        parsedEmails.length > 1
          ? `${parsedEmails.length} invitations enregistrées`
          : "Invitation enregistrée",
        {
          description: "Retrouvez-les dans les membres invités de l'espace.",
        },
      );
      setEmails("");
      onOpenChange(false);
    } catch {
      // Global error toast.
    }
  }

  if (!can("member:manage")) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[520px] overflow-hidden p-0">
        <form onSubmit={handleSubmit}>
          <div className="flex items-start gap-3 px-5 pb-1 pt-5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <UserPlus className="size-4" strokeWidth={1.9} />
            </span>
            <DialogHeader className="p-0">
              <DialogTitle>Inviter des personnes</DialogTitle>
              <DialogDescription>
                Donnez accès à {workspace.name} et choisissez leur niveau de
                permission.
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="px-5 py-4">
            <div className="text-[10.5px] font-medium text-subtle">
              Adresses email
            </div>
            <textarea
              autoFocus
              value={emails}
              onChange={(event) => setEmails(event.target.value)}
              rows={3}
              placeholder="camille@entreprise.fr, thomas@entreprise.fr"
              className="mt-1.5 w-full resize-none rounded-lg border border-border-strong bg-card px-2.5 py-2 text-[12.5px] leading-relaxed outline-none transition placeholder:text-subtle hover:border-border-hover focus-visible:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring/20"
            />
            <p className="mt-1 text-[10.5px] text-subtle">
              Séparez les adresses par une virgule ou un retour à la ligne.
            </p>

            <div className="mt-4 grid grid-cols-[1fr_1.25fr] gap-3">
              <div>
                <div className="mb-1 text-[10.5px] font-medium text-subtle">
                  Rôle
                </div>
                <Select
                  value={role}
                  onValueChange={(value) => setRole(value as RoleType)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(["admin", "member", "viewer"] as RoleType[]).map(
                      (value) => (
                        <SelectItem key={value} value={value}>
                          <span className="flex items-center gap-2">
                            <span
                              className="size-[6px] rounded-full"
                              style={{ backgroundColor: ROLE_META[value].color }}
                            />
                            {ROLE_META[value].label}
                          </span>
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>
              </div>
              <div className="rounded-lg border border-border bg-surface/70 px-3 py-2">
                <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-foreground">
                  <ShieldCheck className="size-3 text-primary" />
                  {ROLE_META[role].label}
                </div>
                <p className="mt-0.5 text-[10px] leading-relaxed text-subtle">
                  {ROLE_META[role].description}
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-lg border border-border bg-surface px-3 py-2.5">
              <Mail className="mt-0.5 size-3.5 shrink-0 text-subtle" />
              <div className="text-[10.5px] leading-relaxed text-muted-foreground">
                Les invitations sont enregistrées dans la base de données. La
                personne rejoindra l&apos;espace automatiquement à son
                inscription avec cette adresse.
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2">
              <div className="flex -space-x-1.5">
                {activeMembers.slice(0, 4).map((member) => (
                  <UserAvatar
                    key={member.id}
                    member={member}
                    size={20}
                    ring
                  />
                ))}
              </div>
              <span className="text-[10.5px] text-subtle">
                {activeMembers.length} personne
                {activeMembers.length > 1 ? "s" : ""} déjà dans l'espace
              </span>
              <span className="ml-auto flex items-center gap-1 text-[10px] text-subtle">
                <Check className="size-3 text-success" />
                Accès vérifié côté serveur
              </span>
            </div>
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
              disabled={!parsedEmails.length || invite.isPending}
            >
              {invite.isPending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <UserPlus className="size-3.5" />
              )}
              Envoyer les invitations
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
