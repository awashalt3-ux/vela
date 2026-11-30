"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Database,
  KeyRound,
  Loader2,
  Minus,
  Palette,
  Settings2,
  ShieldCheck,
  Sparkles,
  Tag,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import type { Label, Member, Role } from "@/lib/types";
import type { Capability } from "@/lib/utils";
import {
  can as canRole,
  cn,
  formatDate,
  LABEL_COLORS,
  PROJECT_COLORS,
  ROLE_META,
} from "@/lib/utils";
import { useWorkspace } from "@/components/workspace-provider";
import {
  useCreateLabel,
  useUpdateLabel,
  useUpdateMemberRole,
  useUpdateWorkspace,
} from "@/lib/data/queries";
import { WorkspaceGlyph } from "@/components/common/workspace-glyph";
import { UserAvatar } from "@/components/common/user-avatar";
import { InviteMembersDialog } from "@/components/members/invite-dialog";
import {
  CreateTeamAccountDialog,
  RotateTeamPasswordDialog,
} from "@/components/members/team-account-dialogs";
import { ThemeGrid } from "@/components/theme/theme-picker";
import { useTheme } from "@/components/theme/theme-provider";
import {
  gradientById,
  isCustomizationActive,
} from "@/lib/theme-customization";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label as FieldLabel } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

type Tab = "general" | "appearance" | "members" | "roles" | "labels";

const TABS: Array<{
  value: Tab;
  label: string;
  icon: typeof Settings2;
}> = [
  { value: "general", label: "Général", icon: Settings2 },
  { value: "appearance", label: "Apparence", icon: Palette },
  { value: "members", label: "Membres", icon: Users },
  { value: "roles", label: "Rôles & permissions", icon: ShieldCheck },
  { value: "labels", label: "Libellés", icon: Tag },
];

const PERMISSIONS: Array<{
  capability: Capability | "read";
  label: string;
  description: string;
}> = [
  {
    capability: "read",
    label: "Consulter les projets",
    description: "Voir les projets, tâches et commentaires de l'espace.",
  },
  {
    capability: "task:write",
    label: "Créer et modifier des tâches",
    description: "Créer des tâches, changer leur statut et leurs propriétés.",
  },
  {
    capability: "comment:write",
    label: "Commenter et joindre des fichiers",
    description: "Participer aux discussions et ajouter des pièces jointes.",
  },
  {
    capability: "project:create",
    label: "Créer des projets",
    description: "Ajouter de nouveaux projets dans l'espace.",
  },
  {
    capability: "project:manage",
    label: "Gérer les projets",
    description: "Modifier les paramètres, archiver et organiser les projets.",
  },
  {
    capability: "member:manage",
    label: "Gérer les membres",
    description: "Inviter des personnes et modifier leurs rôles.",
  },
  {
    capability: "workspace:manage",
    label: "Gérer l'espace de travail",
    description: "Modifier l'identité et les paramètres globaux.",
  },
];

export function SettingsPage() {
  const { workspace, activeMembers } = useWorkspace();
  const [tab, setTab] = useState<Tab>("general");

  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get("tab");
    if (
      value === "general" ||
      value === "appearance" ||
      value === "members" ||
      value === "roles" ||
      value === "labels"
    ) {
      setTab(value);
    }
  }, []);

  function selectTab(next: Tab) {
    setTab(next);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", next);
      window.history.replaceState(null, "", url.toString());
    } catch {
      // Ignore.
    }
  }

  return (
    <div className="h-[calc(100svh-48px)] overflow-y-auto">
      <div className="mx-auto max-w-[1080px] px-4 pb-20 pt-6 md:px-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-semibold tracking-[-0.028em]">
              Paramètres
            </h1>
            <p className="mt-1 text-[12px] text-muted-foreground">
              Gérez l'identité, les accès et l'organisation de{" "}
              <span className="font-medium text-foreground/80">
                {workspace.name}
              </span>
              .
            </p>
          </div>
          <span className="flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-[10px] font-medium text-muted-foreground shadow-card">
            <WorkspaceGlyph
              name={workspace.name}
              color={workspace.logoColor}
              size={16}
            />
            Plan {workspace.plan}
          </span>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[196px_minmax(0,1fr)]">
          <nav className="flex gap-1 overflow-x-auto pb-1 scrollbar-none lg:sticky lg:top-4 lg:flex-col lg:self-start lg:overflow-visible lg:pb-0">
            {TABS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.value;
              return (
                <button
                  key={item.value}
                  onClick={() => selectTab(item.value)}
                  className={cn(
                    "flex h-8 shrink-0 items-center gap-2 rounded-md px-2.5 text-left text-[11.5px] font-medium transition",
                    active
                      ? "bg-accent text-foreground"
                      : "text-muted-foreground hover:bg-surface-hover hover:text-foreground",
                  )}
                >
                  <Icon
                    className={cn(
                      "size-3.5",
                      active ? "text-foreground" : "text-subtle",
                    )}
                    strokeWidth={1.9}
                  />
                  {item.label}
                  {item.value === "members" ? (
                    <span className="ml-auto text-[9.5px] tabular-nums text-subtle">
                      {activeMembers.length}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div className="min-w-0">
            {tab === "general" ? <GeneralTab /> : null}
            {tab === "appearance" ? <AppearanceTab /> : null}
            {tab === "members" ? <MembersTab /> : null}
            {tab === "roles" ? <RolesTab /> : null}
            {tab === "labels" ? <LabelsTab /> : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function Card({
  title,
  description,
  children,
  action,
  className,
}: {
  title?: string;
  description?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "overflow-hidden rounded-xl border border-border bg-card shadow-card",
        className,
      )}
    >
      {title ? (
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-3.5">
          <div>
            <h2 className="text-[12px] font-semibold">{title}</h2>
            {description ? (
              <p className="mt-0.5 text-[10.5px] leading-relaxed text-subtle">
                {description}
              </p>
            ) : null}
          </div>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

function GeneralTab() {
  const { workspace, can } = useWorkspace();
  const updateWorkspace = useUpdateWorkspace();
  const [name, setName] = useState(workspace.name);
  const [color, setColor] = useState(workspace.logoColor);

  useEffect(() => {
    setName(workspace.name);
    setColor(workspace.logoColor);
  }, [workspace.id, workspace.name, workspace.logoColor]);

  const canManage = can("workspace:manage");
  const dirty = name.trim() !== workspace.name || color !== workspace.logoColor;

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!dirty || !canManage) return;
    try {
      await updateWorkspace.mutateAsync({
        workspaceId: workspace.id,
        patch: { name: name.trim(), logoColor: color },
      });
      toast.success("Espace de travail mis à jour");
    } catch {
      // Global toast.
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Card
        title="Identité de l'espace"
        description="Le nom et l'emblème visibles par tous les membres."
      >
        <form onSubmit={save}>
          <div className="space-y-4 px-5 py-4">
            <div className="flex items-start gap-3">
              <WorkspaceGlyph name={name || "V"} color={color} size={42} />
              <div className="min-w-0 flex-1">
                <FieldLabel htmlFor="workspace-settings-name">
                  Nom de l'espace
                </FieldLabel>
                <Input
                  id="workspace-settings-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  disabled={!canManage}
                  className="mt-1 h-8 text-[13px] font-medium"
                />
                <p className="mt-1 text-[10px] text-subtle">
                  URL&nbsp;: /w/{workspace.slug}
                </p>
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[10.5px] font-medium text-subtle">
                Couleur de l'emblème
              </div>
              <div className="flex flex-wrap gap-2">
                {PROJECT_COLORS.map((value) => (
                  <button
                    key={value}
                    type="button"
                    disabled={!canManage}
                    onClick={() => setColor(value)}
                    className={cn(
                      "size-[22px] rounded-full transition-transform hover:scale-110 disabled:opacity-50",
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

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1 text-[10.5px] font-medium text-subtle">
                  Identifiant de l'espace
                </div>
                <div className="flex h-8 items-center rounded-lg border border-border bg-surface px-2.5 font-mono text-[11px] text-muted-foreground">
                  {workspace.slug}
                </div>
              </div>
              <div>
                <div className="mb-1 text-[10.5px] font-medium text-subtle">
                  Formule
                </div>
                <div className="flex h-8 items-center gap-2 rounded-lg border border-border bg-surface px-2.5 text-[11px]">
                  <span className="size-[6px] rounded-full bg-primary" />
                  {workspace.plan}
                  <span className="ml-auto text-[10px] text-subtle">
                    {workspace.plan === "Business" ? "Toutes les options" : ""}
                  </span>
                </div>
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-border bg-surface/50 px-5 py-3">
            <span className="text-[10px] text-subtle">
              {canManage
                ? "Les modifications sont visibles immédiatement."
                : "Votre rôle ne permet pas de modifier ces paramètres."}
            </span>
            <Button
              type="submit"
              size="sm"
              disabled={!canManage || !dirty || updateWorkspace.isPending}
            >
              {updateWorkspace.isPending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : null}
              Enregistrer
            </Button>
          </div>
        </form>
      </Card>

      <Card
        title="Environnement"
        description="Stockage des données de cet espace de travail."
      >
        <div className="divide-y divide-border/70">
          <div className="flex items-center gap-3 px-5 py-3">
            <span className="flex size-8 items-center justify-center rounded-lg bg-success-soft text-success-text">
              <Database className="size-4" strokeWidth={1.8} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11.5px] font-medium">PostgreSQL</p>
              <p className="text-[10.5px] font-mono text-subtle">
                Base de données de l&apos;espace
              </p>
            </div>
            <span className="rounded-full bg-success-soft px-2 py-0.5 text-[9.5px] font-medium text-success-text">
              ACTIF
            </span>
          </div>
          <div className="flex items-center gap-3 px-5 py-3">
            <span className="flex size-8 items-center justify-center rounded-lg bg-surface text-muted-foreground">
              <Check className="size-4" strokeWidth={2} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11.5px] font-medium">
                Comptes, tâches et pièces jointes
              </p>
              <p className="text-[10.5px] text-subtle">
                Les données sont enregistrées sur le serveur et partagées avec
                tous les membres autorisés.
              </p>
            </div>
            <span className="flex items-center gap-1 text-[9.5px] font-medium text-success-text">
              <span className="live-dot size-1.5 rounded-full bg-success" />
              EN LIGNE
            </span>
          </div>
        </div>
      </Card>
    </div>
  );
}

function AppearanceTab() {
  const { customization, setThemeManagerOpen } = useTheme();
  const active = isCustomizationActive(customization);
  const backdrop = customization.backdrop;
  const backdropLabel =
    backdrop.kind === "gradient"
      ? `Dégradé ${gradientById(backdrop.gradient).name}`
      : backdrop.kind === "image"
        ? "Image personnalisée"
        : "Aucun";
  const logoLabel =
    customization.logo.mode === "custom"
      ? "Logo personnalisé"
      : customization.logo.mode === "mark"
        ? "Marque Vela"
        : "Emblème de l'espace";

  return (
    <div className="flex flex-col gap-4">
      <Card
        title="Thème de l'interface"
        description="Choisissez une ambiance. Le thème est enregistré sur cet appareil et s'applique immédiatement."
      >
        <div className="px-5 py-4">
          <ThemeGrid />
        </div>
      </Card>

      <Card
        title="Personnalisation avancée"
        description="Fond d'écran, transparence, accent, logo et identité de la marque."
        action={
          <Button size="sm" onClick={() => setThemeManagerOpen(true)}>
            <Sparkles className="size-3.5" />
            {active ? "Modifier" : "Personnaliser"}
          </Button>
        }
      >
        <div className="flex flex-wrap gap-1.5 px-5 py-4">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2 py-1 text-[10.5px] text-muted-foreground">
            <span
              className="size-2 rounded-full ring-1 ring-foreground/15"
              style={{
                backgroundColor: customization.accent ?? "#5b5bd6",
              }}
            />
            Accent{" "}
            <span className="font-medium text-foreground/85">
              {customization.accent ?? "du thème"}
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2 py-1 text-[10.5px] text-muted-foreground">
            <Palette className="size-3 text-subtle" />
            Fond
            <span className="font-medium text-foreground/85">
              {backdropLabel}
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2 py-1 text-[10.5px] text-muted-foreground">
            Surfaces{" "}
            <span className="font-medium text-foreground/85">
              {customization.glass}%
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2 py-1 text-[10.5px] text-muted-foreground">
            <Sparkles className="size-3 text-subtle" />
            {logoLabel}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2 py-1 text-[10.5px] text-muted-foreground">
            Angles{" "}
            <span className="font-medium text-foreground/85">
              {customization.radius} px
            </span>
          </span>
        </div>
        <div className="border-t border-border bg-surface/40 px-5 py-2.5 text-[10px] text-subtle">
          {active
            ? "Une personnalisation est active sur cet appareil."
            : "Ajoutez un fond d'écran, un effet verre ou votre propre logo."}
        </div>
      </Card>

      <div className="flex items-start gap-2 rounded-xl border border-border bg-card p-4 shadow-card">
        <Palette className="mt-0.5 size-3.5 shrink-0 text-subtle" />
        <p className="text-[10.5px] leading-relaxed text-subtle">
          Chaque thème ajuste les fonds, les bordures, les textes et les
          couleurs d&apos;accent de toute l&apos;interface. Le mode{" "}
          <span className="font-medium text-foreground/80">Système</span> suit
          automatiquement les préférences clair/sombre de votre appareil, et le
          fond d&apos;écran reste stocké localement.
        </p>
      </div>
    </div>
  );
}

function MembersTab() {
  const {
    workspace,
    members,
    currentUser,
    activeMembers,
    can,
    role,
  } = useWorkspace();
  const updateMemberRole = useUpdateMemberRole();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [teamOpen, setTeamOpen] = useState(false);
  const [rotateMember, setRotateMember] = useState<Member | null>(null);
  const canManage = can("member:manage");

  return (
    <div className="flex flex-col gap-4">
      <Card
        title={`Membres · ${activeMembers.length}`}
        description="Les personnes qui collaborent dans cet espace et leurs permissions."
        action={
          canManage ? (
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setTeamOpen(true)}
              >
                <Users className="size-3.5" />
                Compte d&apos;équipe
              </Button>
              <Button size="sm" onClick={() => setInviteOpen(true)}>
                <UserPlus className="size-3.5" />
                Inviter
              </Button>
            </div>
          ) : null
        }
      >
        <div className="divide-y divide-border/70">
          {members.map((member) => (
            <MemberRow
              key={member.id}
              member={member}
              isMe={member.id === currentUser.id}
              canManage={canManage}
              canRotatePassword={
                member.kind === "team" &&
                member.managedBy === currentUser.id
              }
              onRotatePassword={() => setRotateMember(member)}
              onRoleChange={(newRole) => {
                updateMemberRole.mutate(
                  {
                    workspaceId: workspace.id,
                    memberId: member.id,
                    role: newRole,
                  },
                  {
                    onSuccess: () =>
                      toast.success(
                        `Rôle de ${member.name} mis à jour`,
                      ),
                  },
                );
              }}
            />
          ))}
          {members.length === 0 ? (
            <p className="px-5 py-8 text-center text-[11.5px] text-subtle">
              Aucun membre.
            </p>
          ) : null}
        </div>
        <div className="flex items-center gap-2 border-t border-border bg-surface/40 px-5 py-2.5 text-[10px] text-subtle">
          <ShieldCheck className="size-3" />
          Les rôles sont vérifiés côté serveur à chaque action. Votre rôle
          actuel&nbsp;:{" "}
          <span className="font-medium text-foreground/80">
            {ROLE_META[role].label}
          </span>
        </div>
      </Card>

      <Card
        title="Invitations en attente"
        description="Les personnes invitées rejoindront l'espace après acceptation."
      >
        <div className="divide-y divide-border/70">
          {members
            .filter((member) => member.status === "invited")
            .map((member) => (
              <div
                key={member.id}
                className="flex items-center gap-3 px-5 py-2.5"
              >
                <UserAvatar member={member} size={28} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11.5px] font-medium">
                    {member.email}
                  </p>
                  <p className="text-[10px] text-subtle">
                    Invité récemment · {ROLE_META[member.role].label}
                  </p>
                </div>
                <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[9px] font-medium text-warning-text">
                  EN ATTENTE
                </span>
              </div>
            ))}
          {!members.some((member) => member.status === "invited") ? (
            <p className="px-5 py-6 text-center text-[11px] text-subtle">
              Aucune invitation en attente.
            </p>
          ) : null}
        </div>
      </Card>

      <InviteMembersDialog open={inviteOpen} onOpenChange={setInviteOpen} />
      <CreateTeamAccountDialog open={teamOpen} onOpenChange={setTeamOpen} />
      <RotateTeamPasswordDialog
        member={rotateMember}
        open={Boolean(rotateMember)}
        onOpenChange={(open) => {
          if (!open) setRotateMember(null);
        }}
      />
    </div>
  );
}

function MemberRow({
  member,
  isMe,
  canManage,
  canRotatePassword,
  onRotatePassword,
  onRoleChange,
}: {
  member: Member;
  isMe: boolean;
  canManage: boolean;
  canRotatePassword: boolean;
  onRotatePassword: () => void;
  onRoleChange: (role: Role) => void;
}) {
  return (
    <div className={cn("flex items-center gap-3 px-5 py-2.5", isMe && "bg-primary-soft/40")}>
      <UserAvatar member={member} size={30} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-[11.5px] font-medium">
            {member.name}
          </span>
          {isMe ? (
            <span className="rounded bg-accent px-1 py-0.5 text-[9px] font-medium text-subtle">
              VOUS
            </span>
          ) : null}
          {member.status === "invited" ? (
            <span className="rounded bg-warning-soft px-1 py-0.5 text-[9px] font-medium text-warning-text">
              INVITÉ
            </span>
          ) : null}
          {member.kind === "team" ? (
            <span
              className="rounded bg-accent px-1 py-0.5 text-[9px] font-medium text-subtle"
              title="Compte partagé par plusieurs personnes"
            >
              ÉQUIPE
            </span>
          ) : null}
        </div>
        <p className="truncate text-[10px] text-subtle">
          {member.email}
          <span className="mx-1.5 text-subtle/40">·</span>
          {member.title || "Membre"}
          <span className="mx-1.5 hidden text-subtle/40 sm:inline">·</span>
          <span className="hidden sm:inline">
            Depuis {formatDate(member.joinedAt, "MMM yyyy")}
          </span>
        </p>
      </div>

      {canRotatePassword ? (
        <button
          onClick={onRotatePassword}
          className="hidden h-7 items-center gap-1 rounded-md border border-border px-2 text-[10.5px] text-muted-foreground transition hover:bg-surface-hover hover:text-foreground sm:flex"
          title="Changer le mot de passe partagé de ce compte"
        >
          <KeyRound className="size-3" />
          Mot de passe
        </button>
      ) : null}

      {member.role === "owner" ? (
        <span className="flex h-7 items-center gap-1.5 rounded-md border border-primary/15 bg-primary-soft px-2 text-[10.5px] font-medium text-primary">
          <ShieldCheck className="size-3" />
          Propriétaire
        </span>
      ) : (
        <Select
          value={member.role}
          disabled={!canManage || isMe}
          onValueChange={(value) => onRoleChange(value as Role)}
        >
          <SelectTrigger className="h-7 w-[136px] border-border bg-card text-[11px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(["admin", "member", "viewer"] as Role[]).map((role) => (
              <SelectItem key={role} value={role}>
                <span className="flex items-center gap-2">
                  <span
                    className="size-[6px] rounded-full"
                    style={{ backgroundColor: ROLE_META[role].color }}
                  />
                  {ROLE_META[role].label}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}

function RolesTab() {
  const { role, members, currentUser } = useWorkspace();
  const counts = {
    owner: members.filter((member) => member.role === "owner").length,
    admin: members.filter((member) => member.role === "admin").length,
    member: members.filter((member) => member.role === "member").length,
    viewer: members.filter((member) => member.role === "viewer").length,
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        {(["owner", "admin", "member", "viewer"] as Role[]).map((roleKey) => (
          <div
            key={roleKey}
            className={cn(
              "rounded-xl border bg-card p-3.5 shadow-card",
              role === roleKey
                ? "border-primary/25 ring-1 ring-primary/10"
                : "border-border",
            )}
          >
            <div className="flex items-center justify-between">
              <span
                className="flex size-7 items-center justify-center rounded-md"
                style={{
                  backgroundColor: `${ROLE_META[roleKey].color}14`,
                  color: ROLE_META[roleKey].color,
                }}
              >
                <ShieldCheck className="size-3.5" strokeWidth={1.9} />
              </span>
              <span className="text-[9.5px] font-medium text-subtle">
                {counts[roleKey]} membre{counts[roleKey] > 1 ? "s" : ""}
              </span>
            </div>
            <div className="mt-2.5 flex items-center gap-1.5">
              <span className="text-[11.5px] font-semibold">
                {ROLE_META[roleKey].label}
              </span>
              {role === roleKey ? (
                <span className="rounded bg-primary-soft px-1 py-0.5 text-[8.5px] font-semibold text-primary">
                  VOUS
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-[10px] leading-relaxed text-subtle">
              {ROLE_META[roleKey].description}
            </p>
          </div>
        ))}
      </div>

      <Card
        title="Matrice des permissions"
        description="Ce que chaque rôle peut faire dans l'espace de travail."
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left">
            <thead>
              <tr className="border-b border-border bg-surface">
                <th className="px-5 py-2 text-[9.5px] font-medium uppercase tracking-[0.06em] text-subtle">
                  Permission
                </th>
                {(["owner", "admin", "member", "viewer"] as Role[]).map(
                  (roleKey) => (
                    <th
                      key={roleKey}
                      className={cn(
                        "w-[96px] px-2 py-2 text-center text-[9.5px] font-medium",
                        role === roleKey
                          ? "bg-primary-soft/40 text-primary"
                          : "text-subtle",
                      )}
                    >
                      {ROLE_META[roleKey].label}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {PERMISSIONS.map((permission) => (
                <tr
                  key={permission.label}
                  className="border-b border-border/70 last:border-b-0"
                >
                  <td className="px-5 py-2.5">
                    <p className="text-[11.5px] font-medium">
                      {permission.label}
                    </p>
                    <p className="mt-0.5 text-[10px] text-subtle">
                      {permission.description}
                    </p>
                  </td>
                  {(["owner", "admin", "member", "viewer"] as Role[]).map(
                    (roleKey) => {
                      const allowed =
                        permission.capability === "read"
                          ? true
                          : canRole(
                              roleKey,
                              permission.capability as Capability,
                            );
                      return (
                        <td
                          key={roleKey}
                          className={cn(
                            "px-2 py-2.5 text-center",
                            role === roleKey && "bg-primary-soft/25",
                          )}
                        >
                          {allowed ? (
                            <Check className="mx-auto size-3.5 text-success" strokeWidth={2.4} />
                          ) : (
                            <Minus className="mx-auto size-3.5 text-subtle" />
                          )}
                        </td>
                      );
                    },
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center gap-2 border-t border-border bg-surface/40 px-5 py-2.5 text-[10px] text-subtle">
          <ShieldCheck className="size-3" />
          Les permissions sont vérifiées côté serveur avant chaque opération
          sur la base de données.
        </div>
      </Card>

      <div className="rounded-xl border border-primary/15 bg-primary-soft/40 p-4">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 size-4 text-primary" />
          <div>
            <p className="text-[11.5px] font-medium text-foreground">
              Bonnes pratiques
            </p>
            <p className="mt-0.5 max-w-2xl text-[10.5px] leading-relaxed text-muted-foreground">
              Réservez le rôle Propriétaire aux personnes qui doivent gérer la
              facturation et les accès critiques. Les Administrateurs suffisent
              pour piloter les projets et inviter l'équipe au quotidien.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function LabelsTab() {
  const { workspace, labels, tasks, can } = useWorkspace();
  const createLabel = useCreateLabel();
  const [name, setName] = useState("");
  const [color, setColor] = useState(LABEL_COLORS[0]);
  const canManage = can("label:manage");

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim() || !canManage) return;
    try {
      await createLabel.mutateAsync({
        workspaceId: workspace.id,
        name: name.trim(),
        color,
      });
      setName("");
      toast.success("Libellé créé");
    } catch {
      // Global toast.
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Card
        title={`Libellés · ${labels.length}`}
        description="Catégorisez vos tâches pour mieux filtrer et prioriser."
      >
        <div className="divide-y divide-border/70">
          {labels.map((label) => (
            <LabelRow key={label.id} label={label} canManage={canManage} />
          ))}
          {labels.length === 0 ? (
            <p className="px-5 py-6 text-center text-[11px] text-subtle">
              Aucun libellé pour le moment.
            </p>
          ) : null}
        </div>
      </Card>

      {canManage ? (
        <Card
          title="Nouveau libellé"
          description="Créez un libellé puis appliquez-le aux tâches concernées."
        >
          <form onSubmit={handleCreate}>
            <div className="flex flex-wrap items-center gap-3 px-5 py-4">
              <span
                className="size-[10px] shrink-0 rounded-full"
                style={{ backgroundColor: color }}
              />
              <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ex. Migration, Priorité client, Facturation…"
                className="h-8 min-w-[200px] flex-1 text-[12px]"
              />
              <div className="flex flex-wrap gap-1.5">
                {LABEL_COLORS.map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setColor(value)}
                    className={cn(
                      "size-[18px] rounded-full transition-transform hover:scale-110",
                      color === value
                        ? "ring-2 ring-foreground/25 ring-offset-2 ring-offset-card"
                        : "ring-1 ring-foreground/10",
                    )}
                    style={{ backgroundColor: value }}
                    aria-label={`Couleur ${value}`}
                  />
                ))}
              </div>
              <Button
                type="submit"
                size="sm"
                disabled={!name.trim() || createLabel.isPending}
              >
                {createLabel.isPending ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : null}
                Ajouter
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      <div className="flex items-start gap-2 rounded-xl border border-border bg-card p-4 shadow-card">
        <Tag className="mt-0.5 size-3.5 text-subtle" />
        <p className="text-[10.5px] leading-relaxed text-subtle">
          Les libellés sont partagés par tous les projets de{" "}
          <span className="font-medium text-foreground/80">
            {workspace.name}
          </span>
          . Ils apparaissent dans les filtres et sur les cartes du tableau
          Kanban.
        </p>
      </div>
    </div>
  );
}

function LabelRow({
  label,
  canManage,
}: {
  label: Label;
  canManage: boolean;
}) {
  const { tasks } = useWorkspace();
  const updateLabel = useUpdateLabel();
  const [name, setName] = useState(label.name);

  useEffect(() => setName(label.name), [label.name]);

  const usage = tasks.filter((task) => task.labelIds.includes(label.id)).length;

  return (
    <div className="flex items-center gap-3 px-5 py-2.5">
      <Popover>
        <PopoverTrigger asChild>
          <button
            disabled={!canManage}
            className="flex size-7 items-center justify-center rounded-md transition hover:bg-surface-hover disabled:cursor-default"
            aria-label="Changer la couleur"
          >
            <span
              className="size-[11px] rounded-full ring-2 ring-card"
              style={{
                backgroundColor: label.color,
                boxShadow: `0 0 0 1px ${label.color}40`,
              }}
            />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-[196px] p-2" align="start">
          <div className="px-1 pb-1.5 text-[10px] font-medium text-subtle">
            Couleur du libellé
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {LABEL_COLORS.map((value) => (
              <button
                key={value}
                onClick={() => updateLabel.mutate({ labelId: label.id, patch: { color: value } })}
                className={cn(
                  "flex size-7 items-center justify-center rounded-md transition hover:bg-surface-hover",
                  value === label.color && "bg-surface-hover",
                )}
              >
                <span
                  className="size-[13px] rounded-full ring-1 ring-foreground/10"
                  style={{ backgroundColor: value }}
                />
              </button>
            ))}
          </div>
        </PopoverContent>
      </Popover>
      <input
        value={name}
        disabled={!canManage}
        onChange={(event) => setName(event.target.value)}
        onBlur={() => {
          if (name.trim() && name.trim() !== label.name) {
            updateLabel.mutate({
              labelId: label.id,
              patch: { name: name.trim() },
            });
          } else {
            setName(label.name);
          }
        }}
        className="h-7 min-w-0 flex-1 rounded border border-transparent bg-transparent px-1.5 text-[11.5px] font-medium outline-none transition hover:border-border focus-visible:border-primary/50 focus-visible:bg-card disabled:cursor-default"
      />
      <span className="hidden rounded-full bg-surface-hover px-2 py-0.5 text-[9.5px] tabular-nums text-subtle sm:inline">
        {usage} tâche{usage > 1 ? "s" : ""}
      </span>
      <span
        className="rounded px-1.5 py-0.5 text-[9px] font-medium"
        style={{
          backgroundColor: `${label.color}12`,
          color: `${label.color}`,
        }}
      >
        {label.name}
      </span>
    </div>
  );
}
