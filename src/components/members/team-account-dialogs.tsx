"use client";

import { useState } from "react";
import { KeyRound, Loader2, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { useWorkspace } from "@/components/workspace-provider";
import {
  useCreateTeamAccount,
  useUpdateTeamAccountPassword,
} from "@/lib/data/queries";
import type { Member, Role } from "@/lib/types";
import { ROLE_META } from "@/lib/utils";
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
import { Label as FieldLabel } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function CreateTeamAccountDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { workspace } = useWorkspace();
  const createAccount = useCreateTeamAccount();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Exclude<Role, "owner">>("member");

  function handleOpenChange(next: boolean) {
    if (!next) {
      setFullName("");
      setEmail("");
      setPassword("");
      setRole("member");
    }
    onOpenChange(next);
  }

  const valid =
    fullName.trim().length >= 2 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) &&
    password.length >= 8;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!valid) return;
    try {
      const account = await createAccount.mutateAsync({
        workspaceId: workspace.id,
        input: {
          fullName: fullName.trim(),
          email: email.trim().toLowerCase(),
          password,
          role,
        },
      });
      toast.success("Compte d'équipe créé", {
        description: `${account.email} peut maintenant se connecter et retrouve l'espace ${workspace.name}.`,
      });
      handleOpenChange(false);
    } catch {
      // Erreur affichée globalement.
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-[520px] overflow-hidden p-0">
        <form onSubmit={handleSubmit}>
          <div className="flex items-start gap-3 px-5 pb-1 pt-5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <UsersRound className="size-4" strokeWidth={1.9} />
            </span>
            <DialogHeader className="p-0">
              <DialogTitle>Créer un compte d&apos;équipe</DialogTitle>
              <DialogDescription>
                Un identifiant partagé par plusieurs personnes. Chacun se
                connecte avec cet email et ce mot de passe, et rejoint{" "}
                {workspace.name} avec le rôle choisi.
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="space-y-3 px-5 py-4">
            <div>
              <FieldLabel htmlFor="team-name">Nom du compte</FieldLabel>
              <Input
                id="team-name"
                autoFocus
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                placeholder="Ex. Atelier, Support, Studio"
                className="mt-1"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="team-email">Email de connexion</FieldLabel>
                <Input
                  id="team-email"
                  type="email"
                  autoComplete="off"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="equipe@exemple.fr"
                  className="mt-1"
                />
              </div>
              <div>
                <FieldLabel htmlFor="team-password">
                  Mot de passe partagé
                </FieldLabel>
                <Input
                  id="team-password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="8 caractères minimum"
                  className="mt-1"
                />
              </div>
            </div>

            <div>
              <FieldLabel>Rôle dans l&apos;espace</FieldLabel>
              <Select
                value={role}
                onValueChange={(value) =>
                  setRole(value as Exclude<Role, "owner">)
                }
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(["admin", "member", "viewer"] as Array<
                    Exclude<Role, "owner">
                  >).map((value) => (
                    <SelectItem key={value} value={value}>
                      <span className="flex items-center gap-2">
                        <span
                          className="size-[6px] rounded-full"
                          style={{ backgroundColor: ROLE_META[value].color }}
                        />
                        {ROLE_META[value].label}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="mt-1 text-[10px] leading-relaxed text-subtle">
                {ROLE_META[role].description}
              </p>
            </div>

            <p className="rounded-lg border border-border bg-surface px-3 py-2.5 text-[10.5px] leading-relaxed text-muted-foreground">
              Partagez l&apos;email et le mot de passe avec les personnes
              concernées. Vous pourrez changer ce mot de passe à tout moment ;
              les sessions ouvertes seront alors déconnectées.
            </p>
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
              disabled={!valid || createAccount.isPending}
            >
              {createAccount.isPending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <UsersRound className="size-3.5" />
              )}
              Créer le compte
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RotateTeamPasswordDialog({
  member,
  open,
  onOpenChange,
}: {
  member: Member | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const updatePassword = useUpdateTeamAccountPassword();
  const [password, setPassword] = useState("");

  function handleOpenChange(next: boolean) {
    if (!next) setPassword("");
    onOpenChange(next);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!member || password.length < 8) return;
    try {
      await updatePassword.mutateAsync({
        teamUserId: member.id,
        password,
      });
      toast.success("Mot de passe du compte d'équipe modifié", {
        description: "Les sessions existantes ont été déconnectées.",
      });
      handleOpenChange(false);
    } catch {
      // Erreur affichée globalement.
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-[440px] overflow-hidden p-0">
        <form onSubmit={handleSubmit}>
          <div className="flex items-start gap-3 px-5 pb-1 pt-5">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <KeyRound className="size-4" strokeWidth={1.9} />
            </span>
            <DialogHeader className="p-0">
              <DialogTitle>Changer le mot de passe</DialogTitle>
              <DialogDescription>
                {member
                  ? `Nouveau mot de passe partagé pour ${member.name} (${member.email}).`
                  : ""}
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="px-5 py-4">
            <FieldLabel htmlFor="team-new-password">
              Nouveau mot de passe
            </FieldLabel>
            <Input
              id="team-new-password"
              autoFocus
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="8 caractères minimum"
              className="mt-1"
            />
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
              disabled={password.length < 8 || updatePassword.isPending}
            >
              {updatePassword.isPending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <KeyRound className="size-3.5" />
              )}
              Mettre à jour
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
