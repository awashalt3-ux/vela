"use client";

import { useState } from "react";
import { Loader2, Sparkles, UserRound } from "lucide-react";
import { toast } from "sonner";
import { useWorkspace } from "@/components/workspace-provider";
import { useCreateProfile, useUpdateProfile } from "@/lib/data/queries";
import type { Member } from "@/lib/types";
import { avatarGradient, AVATAR_GRADIENTS, cn } from "@/lib/utils";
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
import { Label } from "@/components/ui/label";

const COLORS = Object.keys(AVATAR_GRADIENTS);

export function ProfileDialog({
  open,
  onOpenChange,
  profile,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profile?: Member | null;
}) {
  const { workspace } = useWorkspace();
  const createProfile = useCreateProfile();
  const updateProfile = useUpdateProfile();
  const [name, setName] = useState(profile?.name ?? "");
  const [title, setTitle] = useState(profile?.title ?? "");
  const [avatarColor, setAvatarColor] = useState(profile?.avatarColor ?? "indigo");

  const editing = Boolean(profile);

  const pending = createProfile.isPending || updateProfile.isPending;
  const valid = name.trim().length >= 1;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!valid || pending) return;

    try {
      if (profile) {
        await updateProfile.mutateAsync({
          profileId: profile.id,
          patch: {
            name: name.trim(),
            title: title.trim(),
            avatarColor,
          },
        });
        toast.success("Profil mis à jour", {
          description: `${name.trim()} apparaît désormais sur les tâches.`,
        });
      } else {
        await createProfile.mutateAsync({
          workspaceId: workspace.id,
          input: {
            name: name.trim(),
            title: title.trim(),
            avatarColor,
          },
        });
        toast.success("Profil créé", {
          description: `${name.trim()} peut être assigné aux tâches.`,
        });
      }
      onOpenChange(false);
    } catch {
      // Erreur affichée globalement.
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[460px] overflow-hidden p-0">
        <form onSubmit={handleSubmit}>
          <div className="flex items-start gap-3 px-5 pb-1 pt-5">
            <span
              className="flex size-10 shrink-0 items-center justify-center rounded-full text-[14px] font-semibold text-white"
              style={{ background: avatarGradient(avatarColor) }}
            >
              {(name.trim()[0] ?? "?").toUpperCase()}
            </span>
            <DialogHeader className="p-0">
              <DialogTitle>
                {editing ? "Modifier le profil" : "Nouveau profil"}
              </DialogTitle>
              <DialogDescription>
                {editing
                  ? "Changez le nom, la fonction ou la couleur du profil."
                  : "Un profil représente une personne pour les tâches et les commentaires. Aucun mot de passe n'est nécessaire."}
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="space-y-3 px-5 py-4">
            <div>
              <Label htmlFor="profile-name">Nom</Label>
              <div className="relative mt-1">
                <UserRound className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-subtle" />
                <Input
                  id="profile-name"
                  autoFocus
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Ex. Camille"
                  className="h-9 pl-8"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="profile-title">Fonction</Label>
              <Input
                id="profile-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Ex. Design, Développement, Produit…"
                className="mt-1 h-9"
              />
            </div>

            <div>
              <div className="mb-1.5 text-[10.5px] font-medium text-subtle">
                Couleur de l&apos;avatar
              </div>
              <div className="flex flex-wrap gap-2">
                {COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setAvatarColor(color)}
                    className={cn(
                      "size-6 rounded-full transition-transform hover:scale-110",
                      avatarColor === color
                        ? "ring-2 ring-foreground/30 ring-offset-2 ring-offset-card"
                        : "ring-1 ring-foreground/10",
                    )}
                    style={{ background: avatarGradient(color) }}
                    aria-label={`Couleur ${color}`}
                  />
                ))}
              </div>
            </div>

            {!editing ? (
              <p className="flex items-start gap-2 rounded-lg border border-border bg-surface px-3 py-2.5 text-[10.5px] leading-relaxed text-muted-foreground">
                <Sparkles className="mt-0.5 size-3.5 shrink-0 text-primary" />
                Vous pourrez activer ce profil depuis le menu du compte pour
                signer vos tâches et commentaires.
              </p>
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
            <Button type="submit" size="sm" disabled={!valid || pending}>
              {pending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <UserRound className="size-3.5" />
              )}
              {editing ? "Enregistrer" : "Créer le profil"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
