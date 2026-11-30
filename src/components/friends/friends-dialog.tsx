"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Loader2,
  Search,
  UserMinus,
  UserPlus,
  UsersRound,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useWorkspace } from "@/components/workspace-provider";
import {
  useAcceptFriendRequest,
  useDeclineFriendRequest,
  useFriendsQuery,
  useRemoveFriend,
  useSendFriendRequest,
  useUserSearchQuery,
} from "@/lib/data/queries";
import type { FriendRelation } from "@/lib/types";
import { UserAvatar } from "@/components/common/user-avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

function relationLabel(relation: FriendRelation) {
  switch (relation) {
    case "friend":
      return "Ami";
    case "incoming":
      return "Vous a ajouté";
    case "outgoing":
      return "Demande envoyée";
    case "self":
      return "Vous";
    default:
      return null;
  }
}

export function FriendsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { currentUser } = useWorkspace();
  const friends = useFriendsQuery();
  const [query, setQuery] = useState("");
  const [term, setTerm] = useState("");
  const search = useUserSearchQuery(term);
  const sendRequest = useSendFriendRequest();
  const acceptRequest = useAcceptFriendRequest();
  const declineRequest = useDeclineFriendRequest();
  const removeFriend = useRemoveFriend();

  useEffect(() => {
    const timeout = setTimeout(() => setTerm(query.trim()), 250);
    return () => clearTimeout(timeout);
  }, [query]);

  const friendsCount = friends.data?.friends.length ?? 0;
  const incomingCount = friends.data?.incoming.length ?? 0;

  async function addFriend(result: {
    id: string;
    name: string;
    relation: FriendRelation;
  }) {
    try {
      if (result.relation === "incoming") {
        const request = friends.data?.incoming.find(
          (item) => item.userId === result.id,
        );
        if (request) {
          await acceptRequest.mutateAsync(request.friendshipId);
          toast.success(`Vous êtes maintenant ami avec ${result.name}`);
        }
        return;
      }
      await sendRequest.mutateAsync({ userId: result.id });
      toast.success("Demande envoyée", {
        description: `${result.name} doit l'accepter pour devenir votre ami.`,
      });
    } catch {
      // Erreur affichée globalement.
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[560px] overflow-hidden p-0">
        <div className="border-b border-border px-5 py-4">
          <DialogHeader className="p-0">
            <DialogTitle className="flex items-center gap-2">
              <UsersRound className="size-4 text-primary" />
              Amis
            </DialogTitle>
            <DialogDescription>
              Ajoutez des personnes par email, puis invitez-les sur vos projets.
              Chacun garde son propre compte.
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="max-h-[68svh] space-y-5 overflow-y-auto px-5 py-4">
          <div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-subtle" />
              <Input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Rechercher par nom ou email…"
                className="pl-8"
              />
            </div>

            {term.length >= 2 ? (
              <div className="mt-2 overflow-hidden rounded-lg border border-border">
                {search.isPending ? (
                  <div className="flex items-center gap-2 px-3 py-2.5 text-[11.5px] text-subtle">
                    <Loader2 className="size-3.5 animate-spin" />
                    Recherche…
                  </div>
                ) : (search.data ?? []).length === 0 ? (
                  <p className="px-3 py-2.5 text-[11.5px] text-subtle">
                    Aucun compte trouvé. La personne doit d&apos;abord créer son
                    compte.
                  </p>
                ) : (
                  (search.data ?? []).map((result) => {
                    const label = relationLabel(result.relation);
                    return (
                      <div
                        key={result.id}
                        className="flex items-center gap-2.5 border-b border-border/60 px-3 py-2 last:border-b-0"
                      >
                        <UserAvatar
                          member={{
                            name: result.name,
                            avatarColor: result.avatarColor,
                            status: "active",
                          }}
                          size={26}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[12px] font-medium">
                            {result.name}
                          </div>
                          <div className="truncate text-[10.5px] text-subtle">
                            {result.email}
                          </div>
                        </div>
                        {label && result.relation !== "incoming" ? (
                          <span className="text-[10px] text-subtle">
                            {label}
                          </span>
                        ) : result.relation === "self" ? null : (
                          <Button
                            size="sm"
                            variant="secondary"
                            className="h-7"
                            disabled={sendRequest.isPending}
                            onClick={() => void addFriend(result)}
                          >
                            <UserPlus className="size-3" />
                            {result.relation === "incoming"
                              ? "Accepter"
                              : "Ajouter"}
                          </Button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            ) : null}
          </div>

          {incomingCount ? (
            <section>
              <h3 className="mb-1.5 text-[10.5px] font-medium uppercase tracking-[0.06em] text-subtle">
                Demandes reçues · {incomingCount}
              </h3>
              <div className="divide-y divide-border/70 rounded-lg border border-border">
                {(friends.data?.incoming ?? []).map((request) => (
                  <div
                    key={request.friendshipId}
                    className="flex items-center gap-2.5 px-3 py-2"
                  >
                    <UserAvatar
                      member={{
                        name: request.name,
                        avatarColor: request.avatarColor,
                        status: "active",
                      }}
                      size={26}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12px] font-medium">
                        {request.name}
                      </div>
                      <div className="truncate text-[10.5px] text-subtle">
                        {request.email}
                      </div>
                    </div>
                    <button
                      className="flex size-7 items-center justify-center rounded-md text-success transition hover:bg-success-soft"
                      title="Accepter"
                      onClick={() =>
                        acceptRequest.mutate(request.friendshipId)
                      }
                    >
                      <Check className="size-3.5" />
                    </button>
                    <button
                      className="flex size-7 items-center justify-center rounded-md text-subtle transition hover:bg-surface-hover hover:text-danger"
                      title="Refuser"
                      onClick={() =>
                        declineRequest.mutate(request.friendshipId)
                      }
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <section>
            <h3 className="mb-1.5 text-[10.5px] font-medium uppercase tracking-[0.06em] text-subtle">
              Mes amis · {friendsCount}
            </h3>
            <div className="divide-y divide-border/70 rounded-lg border border-border">
              {(friends.data?.friends ?? []).map((friend) => (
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
                    size={26}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12px] font-medium">
                      {friend.name}
                      {friend.userId === currentUser.id ? " (vous)" : ""}
                    </div>
                    <div className="truncate text-[10.5px] text-subtle">
                      {friend.email}
                    </div>
                  </div>
                  <button
                    className="flex size-7 items-center justify-center rounded-md text-subtle transition hover:bg-surface-hover hover:text-danger"
                    title="Retirer de mes amis"
                    onClick={() => {
                      removeFriend.mutate(friend.friendshipId);
                      toast.success(`${friend.name} retiré de vos amis`);
                    }}
                  >
                    <UserMinus className="size-3.5" />
                  </button>
                </div>
              ))}
              {!friendsCount ? (
                <p className="px-3 py-6 text-center text-[11px] text-subtle">
                  Aucun ami pour le moment. Recherchez une personne par email
                  ci-dessus.
                </p>
              ) : null}
            </div>
          </section>

          {(friends.data?.outgoing.length ?? 0) > 0 ? (
            <section>
              <h3 className="mb-1.5 text-[10.5px] font-medium uppercase tracking-[0.06em] text-subtle">
                Demandes envoyées
              </h3>
              <div className="divide-y divide-border/70 rounded-lg border border-border">
                {(friends.data?.outgoing ?? []).map((request) => (
                  <div
                    key={request.friendshipId}
                    className="flex items-center justify-between gap-2 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[12px] font-medium">
                        {request.name}
                      </div>
                      <div className="truncate text-[10.5px] text-subtle">
                        {request.email}
                      </div>
                    </div>
                    <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[9px] font-medium text-warning-text">
                      EN ATTENTE
                    </span>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </div>

        <div className="flex items-center justify-between border-t border-border bg-surface/60 px-5 py-2.5">
          <span className="text-[10px] text-subtle">
            Les invitations de projet donnent accès à tout l&apos;espace.
          </span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            Fermer
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
