"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Database,
  Download,
  Loader2,
  Palette,
  Pencil,
  Settings2,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import type { Label, Member, Role } from "@/lib/types";
import {
  cn,
  formatDate,
  LABEL_COLORS,
  PROJECT_COLORS,
  ROLE_META,
} from "@/lib/utils";
import { useWorkspace } from "@/components/workspace-provider";
import {
  useCreateLabel,
  useAddMember,
  useRemoveMember,
  useUpdateAccount,
  useUpdateMemberRole,
  useUpdateLabel,
  useUpdateWorkspace,
} from "@/lib/data/queries";
import { WorkspaceGlyph } from "@/components/common/workspace-glyph";
import { UserAvatar } from "@/components/common/user-avatar";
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
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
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

type Tab = "general" | "appearance" | "members" | "labels";

const TABS: Array<{
  value: Tab;
  label: string;
  icon: typeof Settings2;
}> = [
  { value: "general", label: "Général", icon: Settings2 },
  { value: "appearance", label: "Apparence", icon: Palette },
  { value: "members", label: "Membres", icon: Users },
  { value: "labels", label: "Libellés", icon: Tag },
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
  const { workspace } = useWorkspace();
  const updateWorkspace = useUpdateWorkspace();
  const [name, setName] = useState(workspace.name);
  const [color, setColor] = useState(workspace.logoColor);

  useEffect(() => {
    setName(workspace.name);
    setColor(workspace.logoColor);
  }, [workspace.id, workspace.name, workspace.logoColor]);

  const dirty = name.trim() !== workspace.name || color !== workspace.logoColor;

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!dirty) return;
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
              Les modifications sont visibles immédiatement.
            </span>
            <Button
              type="submit"
              size="sm"
              disabled={!dirty || updateWorkspace.isPending}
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

      <Card
        title="Sauvegarde"
        description="Exportez les données de cet espace de travail."
      >
        <div className="flex flex-wrap items-center gap-3 px-5 py-4">
          <div className="min-w-0 flex-1">
            <p className="text-[11.5px] font-medium">Exporter l&apos;espace</p>
            <p className="text-[10.5px] text-subtle">
              Tâches, projets, commentaires et métadonnées des pièces jointes.
              Le CSV s&apos;ouvre dans un tableur, le JSON sert de sauvegarde
              complète.
            </p>
          </div>
          <div className="flex gap-2">
            <a
              href={`/api/export?slug=${workspace.slug}&format=csv`}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-[12px] font-medium text-foreground transition hover:bg-surface-hover"
            >
              <Download className="size-3.5" />
              CSV
            </a>
            <a
              href={`/api/export?slug=${workspace.slug}&format=json`}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-[12px] font-medium text-foreground transition hover:bg-surface-hover"
            >
              <Download className="size-3.5" />
              JSON
            </a>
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
  const { workspace, members, currentUser, can } = useWorkspace();
  const addMember = useAddMember();
  const updateMemberRole = useUpdateMemberRole();
  const removeMember = useRemoveMember();
  const updateAccount = useUpdateAccount();

  const [username, setUsername] = useState("");
  const [role, setRole] = useState<Role>("member");
  const [pendingRemove, setPendingRemove] = useState<Member | null>(null);
  const [name, setName] = useState(currentUser.name);
  const [title, setTitle] = useState(currentUser.title);

  async function invite(event: React.FormEvent) {
    event.preventDefault();
    if (!username.trim() || addMember.isPending) return;
    try {
      await addMember.mutateAsync({
        workspaceId: workspace.id,
        username: username.trim(),
        role,
      });
      toast.success(`@${username.trim()} a rejoint l'espace`);
      setUsername("");
    } catch {
      // Erreur affichée globalement.
    }
  }

  async function saveAccount(event: React.FormEvent) {
    event.preventDefault();
    try {
      await updateAccount.mutateAsync({ name: name.trim(), title: title.trim() });
      toast.success("Compte mis à jour");
    } catch {
      // Erreur affichée globalement.
    }
  }

  async function confirmRemove() {
    if (!pendingRemove) return;
    try {
      await removeMember.mutateAsync({
        workspaceId: workspace.id,
        userId: pendingRemove.id,
      });
      toast.success(`${pendingRemove.name} n'a plus accès à l'espace`);
    } catch {
      // Erreur affichée globalement.
    } finally {
      setPendingRemove(null);
    }
  }

  const canManageMembers = can("member:manage");

  return (
    <div className="flex flex-col gap-4">
      <Card
        title={`Membres · ${members.length}`}
        description="Chaque personne se connecte avec son propre compte ; son rôle définit ce qu'elle peut faire."
      >
        <div className="divide-y divide-border/70">
          {members.map((member) => {
            const isMe = member.id === currentUser.id;
            return (
              <div key={member.id} className="flex items-center gap-3 px-5 py-2.5">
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
                  </div>
                  <p className="truncate text-[10px] text-subtle">
                    {member.username ? `@${member.username}` : member.email}
                    <span className="mx-1.5 text-subtle/40">·</span>
                    Depuis {formatDate(member.joinedAt, "MMM yyyy")}
                  </p>
                </div>

                <select
                  value={member.role}
                  disabled={!canManageMembers}
                  onChange={(event) =>
                    updateMemberRole.mutate({
                      workspaceId: workspace.id,
                      userId: member.id,
                      role: event.target.value as Role,
                    })
                  }
                  className="h-7 rounded-lg border border-border bg-card px-1.5 text-[11px] outline-none disabled:opacity-60"
                  aria-label={`Rôle de ${member.name}`}
                >
                  {ROLE_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {ROLE_META[option].label}
                    </option>
                  ))}
                </select>

                <button
                  onClick={() => setPendingRemove(member)}
                  disabled={!canManageMembers || member.role === "owner"}
                  className="flex size-7 items-center justify-center rounded-md text-subtle transition hover:bg-danger-soft hover:text-danger disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label={`Retirer ${member.name}`}
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            );
          })}
        </div>

        {canManageMembers ? (
          <form
            onSubmit={invite}
            className="flex flex-wrap items-center gap-2 border-t border-border bg-surface/40 px-5 py-3"
          >
            <Input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="Pseudo du compte à ajouter"
              className="h-8 min-w-[180px] flex-1 text-[12px]"
            />
            <select
              value={role}
              onChange={(event) => setRole(event.target.value as Role)}
              className="h-8 rounded-lg border border-border bg-card px-1.5 text-[11.5px] outline-none"
              aria-label="Rôle du nouveau membre"
            >
              {ROLE_OPTIONS.filter((option) => option !== "owner").map((option) => (
                <option key={option} value={option}>
                  {ROLE_META[option].label}
                </option>
              ))}
            </select>
            <Button
              type="submit"
              size="sm"
              disabled={!username.trim() || addMember.isPending}
            >
              <UserPlus className="size-3.5" />
              Ajouter
            </Button>
          </form>
        ) : (
          <div className="flex items-center gap-2 border-t border-border bg-surface/40 px-5 py-2.5 text-[10px] text-subtle">
            <ShieldCheck className="size-3" />
            Seuls les propriétaires et administrateurs gèrent les membres.
          </div>
        )}
      </Card>

      <Card
        title="Mon compte"
        description="Votre nom et votre fonction dans cet espace."
      >
        <form
          onSubmit={saveAccount}
          className="flex flex-wrap items-end gap-3 px-5 py-4"
        >
          <div className="min-w-[180px] flex-1">
            <FieldLabel htmlFor="account-name">Nom affiché</FieldLabel>
            <Input
              id="account-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="mt-1 h-8 text-[12.5px]"
            />
          </div>
          <div className="min-w-[180px] flex-1">
            <FieldLabel htmlFor="account-title">Fonction</FieldLabel>
            <Input
              id="account-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Designer, Développeuse…"
              className="mt-1 h-8 text-[12.5px]"
            />
          </div>
          <Button type="submit" size="sm" disabled={updateAccount.isPending}>
            Enregistrer
          </Button>
        </form>
        <div className="flex items-center gap-2 border-t border-border bg-surface/40 px-5 py-2.5 text-[10px] text-subtle">
          {currentUser.email} · connecté sur cet appareil
        </div>
      </Card>

      <AlertDialog
        open={Boolean(pendingRemove)}
        onOpenChange={(open) => {
          if (!open) setPendingRemove(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Retirer ce membre ?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingRemove
                ? `${pendingRemove.name} perdra l'accès à cet espace. Ses tâches et commentaires restent dans les projets.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                void confirmRemove();
              }}
            >
              Retirer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

const ROLE_OPTIONS: Role[] = ["owner", "admin", "member", "viewer"];

function LabelsTab() {
  const { workspace, labels, tasks } = useWorkspace();
  const createLabel = useCreateLabel();
  const [name, setName] = useState("");
  const [color, setColor] = useState(LABEL_COLORS[0]);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim()) return;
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
            <LabelRow key={label.id} label={label} />
          ))}
          {labels.length === 0 ? (
            <p className="px-5 py-6 text-center text-[11px] text-subtle">
              Aucun libellé pour le moment.
            </p>
          ) : null}
        </div>
      </Card>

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

function LabelRow({ label }: { label: Label }) {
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
            className="flex size-7 items-center justify-center rounded-md transition hover:bg-surface-hover"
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
        className="h-7 min-w-0 flex-1 rounded border border-transparent bg-transparent px-1.5 text-[11.5px] font-medium outline-none transition hover:border-border focus-visible:border-primary/50 focus-visible:bg-card"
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
