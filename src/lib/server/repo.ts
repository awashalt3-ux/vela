import { randomUUID } from "node:crypto";
import { getDb, transaction } from "@/lib/server/db";
import { requireUser, requireUsername, type AuthUser } from "@/lib/server/auth";
import { ApiError } from "@/lib/server/errors";
import {
  AVATAR_COLORS,
  DEFAULT_LABELS,
  DEFAULT_STATUSES,
} from "@/lib/server/defaults";
import {
  LIMITS,
  asDateColumn,
  enumValue,
  finiteNumber,
  hexColor,
  optionalEnumValue,
  optionalHexColor,
  optionalId,
  optionalIdList,
  optionalString,
  requireString,
  sanitizeMimeType,
} from "@/lib/server/validation";
import { can, projectKeyFromName, slugify, ROLE_META, type Capability } from "@/lib/utils";
import type {
  Activity,
  ActivityAction,
  AddMemberInput,
  Attachment,
  Comment,
  CreateProjectInput,
  CreateTaskInput,
  CreateWorkspaceInput,
  Friend,
  FriendRequest,
  FriendsOverview,
  ID,
  Label,
  Member,
  NotificationItem,
  NotificationType,
  Priority,
  Project,
  ProjectIconName,
  ProjectStatus,
  Repository,
  ProfileInput,
  Role,
  Status,
  StatusCategory,
  Task,
  TaskThreads,
  UpdateTaskInput,
  UserSearchResult,
  Workspace,
  WorkspaceSnapshot,
  WorkspaceSummary,
} from "@/lib/types";

const MAX_ATTACHMENT_BYTES = 12 * 1024 * 1024;

const PRIORITY_LABELS: Record<Priority, string> = {
  urgent: "Urgente",
  high: "Haute",
  medium: "Moyenne",
  low: "Basse",
  none: "Aucune",
};

interface WorkspaceRow {
  id: string;
  name: string;
  slug: string;
  plan: "Free" | "Pro" | "Business";
  logo_color: string;
  created_at: string;
}

interface MemberRow {
  id: string;
  email: string;
  username: string | null;
  full_name: string;
  title: string;
  avatar_color: string;
  kind: "personal" | "team";
  managed_by: string | null;
  role: Role;
  joined_at: string;
}

interface ProjectRow {
  id: string;
  workspace_id: string;
  name: string;
  slug: string;
  key: string;
  description: string;
  icon: ProjectIconName;
  color: string;
  status: ProjectStatus;
  lead_id: string | null;
  target_date: string | null;
  created_at: string;
}

interface StatusRow {
  id: string;
  workspace_id: string;
  name: string;
  category: StatusCategory;
  color: string;
  position: number;
}

interface LabelRow {
  id: string;
  workspace_id: string;
  name: string;
  color: string;
}

interface TaskRow {
  id: string;
  project_id: string;
  parent_id: string | null;
  identifier: string;
  title: string;
  description: string;
  status_id: string;
  priority: Priority;
  assignee_id: string | null;
  created_by: string;
  start_date: string | null;
  due_date: string | null;
  completed_at: string | null;
  position: number;
  comment_count?: number;
  attachment_count?: number;
  created_at: string;
  updated_at: string;
}

interface CommentRow {
  id: string;
  task_id: string;
  author_id: string;
  body: string;
  created_at: string;
}

interface AttachmentRow {
  id: string;
  task_id: string;
  name: string;
  mime_type: string;
  size_bytes: number | bigint;
  uploaded_by: string;
  created_at: string;
}

interface ActivityRow {
  id: string;
  workspace_id: string;
  project_id: string | null;
  task_id: string | null;
  actor_id: string | null;
  action: ActivityAction;
  field: string | null;
  from_value: string | null;
  to_value: string | null;
  created_at: string;
}

interface NotificationRow {
  id: string;
  workspace_id: string;
  recipient_id: string;
  actor_id: string | null;
  type: NotificationType;
  title: string;
  body: string | null;
  task_id: string | null;
  project_id: string | null;
  read_at: string | null;
  created_at: string;
}

function nowISO() {
  return new Date().toISOString();
}

function isUniqueViolation(error: unknown) {
  if (typeof error !== "object" || error === null) return false;
  if ((error as { code?: unknown }).code === "23505") return true;
  return String(error).toLowerCase().includes("duplicate key value");
}

const PRIORITIES: readonly Priority[] = [
  "urgent",
  "high",
  "medium",
  "low",
  "none",
] as const;

const PROJECT_ICONS: readonly ProjectIconName[] = [
  "globe",
  "smartphone",
  "palette",
  "megaphone",
  "layers",
  "sparkles",
  "rocket",
  "camera",
] as const;

const PROJECT_STATUSES: readonly ProjectStatus[] = [
  "active",
  "paused",
  "archived",
] as const;

const PLANS = ["Free", "Pro", "Business"] as const;

const ROLES: readonly Role[] = ["owner", "admin", "member", "viewer"] as const;

function placeholders(count: number) {
  return Array.from({ length: count }, () => "?").join(", ");
}

function mapWorkspace(row: WorkspaceRow): Workspace {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    plan: row.plan,
    logoColor: row.logo_color,
    createdAt: row.created_at,
  };
}

function mapMember(row: MemberRow): Member {
  return {
    id: row.id,
    name: row.full_name,
    username: row.username ?? null,
    email: row.email,
    title: row.title,
    avatarColor: row.avatar_color,
    kind: row.kind ?? "personal",
    managedBy: row.managed_by ?? null,
    status: "active",
    joinedAt: row.joined_at,
    role: row.role,
  };
}

function mapProject(row: ProjectRow): Project {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    name: row.name,
    slug: row.slug,
    key: row.key,
    description: row.description,
    icon: row.icon,
    color: row.color,
    status: row.status,
    leadId: row.lead_id,
    targetDate: row.target_date,
    createdAt: row.created_at,
  };
}

function mapStatus(row: StatusRow): Status {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    name: row.name,
    category: row.category,
    color: row.color,
    position: row.position,
  };
}

function mapLabel(row: LabelRow): Label {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    name: row.name,
    color: row.color,
  };
}

function mapTask(row: TaskRow, labelIds: ID[] = []): Task {
  return {
    id: row.id,
    projectId: row.project_id,
    parentId: row.parent_id ?? null,
    identifier: row.identifier,
    title: row.title,
    description: row.description,
    statusId: row.status_id,
    priority: row.priority,
    assigneeId: row.assignee_id,
    createdById: row.created_by,
    startDate: row.start_date,
    dueDate: row.due_date,
    completedAt: row.completed_at,
    position: Number(row.position),
    labelIds,
    commentCount: Number(row.comment_count ?? 0),
    attachmentCount: Number(row.attachment_count ?? 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapComment(row: CommentRow): Comment {
  return {
    id: row.id,
    taskId: row.task_id,
    authorId: row.author_id,
    body: row.body,
    createdAt: row.created_at,
  };
}

function mapAttachment(row: AttachmentRow): Attachment {
  return {
    id: row.id,
    taskId: row.task_id,
    name: row.name,
    mimeType: row.mime_type,
    size: Number(row.size_bytes),
    url: `/api/attachments/${row.id}`,
    storagePath: undefined,
    uploadedById: row.uploaded_by,
    createdAt: row.created_at,
  };
}

function mapActivity(row: ActivityRow, fallbackActor: string): Activity {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    projectId: row.project_id,
    taskId: row.task_id,
    actorId: row.actor_id ?? fallbackActor,
    action: row.action,
    field: row.field,
    fromValue: row.from_value,
    toValue: row.to_value,
    createdAt: row.created_at,
  };
}

function mapNotification(
  row: NotificationRow,
  fallbackActor: string,
): NotificationItem {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    recipientId: row.recipient_id,
    actorId: row.actor_id ?? fallbackActor,
    type: row.type,
    title: row.title,
    body: row.body,
    taskId: row.task_id,
    projectId: row.project_id,
    readAt: row.read_at,
    createdAt: row.created_at,
  };
}

async function workspaceForProject(projectId: ID) {
  const row = await getDb()
    .prepare("select workspace_id from projects where id = ?")
    .get<{ workspace_id: string }>(projectId);
  if (!row) throw new ApiError(404, "Projet introuvable.");
  return row.workspace_id;
}

async function workspaceForTask(taskId: ID) {
  const row = await getDb()
    .prepare(
      `select p.workspace_id
       from tasks t
       join projects p on p.id = t.project_id
       where t.id = ?`,
    )
    .get<{ workspace_id: string }>(taskId);
  if (!row) throw new ApiError(404, "Tâche introuvable.");
  return row.workspace_id;
}

/**
 * Garantit qu'il reste au moins un propriétaire après une rétrogradation ou un
 * retrait : sans cela, plus personne ne pourrait gérer l'espace.
 */
async function ensureAnotherOwner(workspaceId: ID, exceptUserId: ID) {
  const row = await getDb()
    .prepare(
      `select count(*) as total from workspace_members
       where workspace_id = ? and role = 'owner' and user_id <> ?`,
    )
    .get<{ total: number }>(workspaceId, exceptUserId);
  if (!Number(row?.total ?? 0)) {
    throw new ApiError(
      400,
      "L'espace doit conserver au moins un propriétaire.",
    );
  }
}

/**
 * Refuse l'accès à un espace dont l'utilisateur connecté n'est pas membre et
 * renvoie son rôle, qui détermine ce qu'il peut y faire.
 */
async function requireMembership(workspaceId: ID, user: AuthUser) {
  const row = await getDb()
    .prepare(
      "select role from workspace_members where workspace_id = ? and user_id = ?",
    )
    .get<{ role: Role }>(workspaceId, user.id);
  if (!row) {
    throw new ApiError(403, "Accès refusé à cet espace de travail.");
  }
  return row.role;
}

/**
 * Vérifie qu'un membre possède la permission demandée.
 *
 * Chaque action qui modifie les données passe par ici : le contrôle est fait
 * côté serveur, le masquage des boutons n'étant qu'un confort d'interface.
 */
async function requireCapability(
  workspaceId: ID,
  user: AuthUser,
  capability: Capability,
) {
  const role = await requireMembership(workspaceId, user);
  if (!can(role, capability)) {
    throw new ApiError(
      403,
      "Votre rôle dans cet espace ne permet pas cette action.",
    );
  }
  return role;
}

/**
 * Rejects assignees/leads that are not members of the workspace. Without this,
 * a crafted RPC call could link a task to a user from another workspace.
 */
async function assertWorkspaceMember(
  workspaceId: ID,
  userId: ID | null | undefined,
) {
  if (!userId) return;
  const row = await getDb()
    .prepare(
      "select 1 as ok from workspace_members where workspace_id = ? and user_id = ?",
    )
    .get(workspaceId, userId);
  if (!row) {
    throw new ApiError(400, "Ce membre n'appartient pas à cet espace de travail.");
  }
}

/** Rejects label ids that belong to another workspace. */
async function assertLabelsInWorkspace(workspaceId: ID, labelIds: ID[]) {
  if (!labelIds.length) return;
  const rows = await getDb()
    .prepare(
      `select id from labels
       where workspace_id = ? and id in (${placeholders(labelIds.length)})`,
    )
    .all<{ id: string }>(workspaceId, ...labelIds);
  if (rows.length !== labelIds.length) {
    throw new ApiError(400, "Un libellé est invalide pour cet espace de travail.");
  }
}

async function memberName(userId: string | null | undefined) {
  if (!userId) return "Personne";
  const row = await getDb()
    .prepare("select full_name from users where id = ?")
    .get<{ full_name: string }>(userId);
  return row?.full_name ?? "Un membre";
}

async function insertActivity(input: {
  workspaceId: ID;
  projectId?: ID | null;
  taskId?: ID | null;
  actorId: ID;
  action: ActivityAction;
  field?: string | null;
  fromValue?: string | null;
  toValue?: string | null;
}) {
  await getDb()
    .prepare(
      `insert into activities
         (id, workspace_id, project_id, task_id, actor_id, action, field, from_value, to_value, created_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      randomUUID(),
      input.workspaceId,
      input.projectId ?? null,
      input.taskId ?? null,
      input.actorId,
      input.action,
      input.field ?? null,
      input.fromValue ?? null,
      input.toValue ?? null,
      nowISO(),
    );
}

async function insertNotification(input: {
  workspaceId: ID;
  recipientId: ID;
  actorId: ID;
  type: NotificationType;
  title: string;
  body?: string | null;
  taskId?: ID | null;
  projectId?: ID | null;
}) {
  await getDb()
    .prepare(
      `insert into notifications
         (id, workspace_id, recipient_id, actor_id, type, title, body, task_id, project_id, created_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      randomUUID(),
      input.workspaceId,
      input.recipientId,
      input.actorId,
      input.type,
      input.title,
      input.body ?? null,
      input.taskId ?? null,
      input.projectId ?? null,
      nowISO(),
    );
}

async function currentUser() {
  return requireUser();
}
export const serverRepository: Repository = {
  async listWorkspaces(): Promise<WorkspaceSummary[]> {
    const user = await currentUser();
    const rows = await getDb()
      .prepare(
        `select w.*, m.role,
           (select count(*) from workspace_members wm where wm.workspace_id = w.id) as member_count,
           (select count(*) from projects p where p.workspace_id = w.id and p.status != 'archived') as project_count
         from workspaces w
         join workspace_members m on m.workspace_id = w.id
         where m.user_id = ?
         order by w.created_at asc`,
      )
      .all(user.id) as unknown as Array<
      WorkspaceRow & {
        role: Role;
        member_count: number;
        project_count: number;
      }
    >;

    return rows.map((row) => ({
      ...mapWorkspace(row),
      role: row.role,
      memberCount: Number(row.member_count),
      projectCount: Number(row.project_count),
    }));
  },

  async getSnapshot(slug: string): Promise<WorkspaceSnapshot> {
    const user = await currentUser();
    const db = await getDb();
    const workspaceRow = await db
      .prepare("select * from workspaces where slug = ?")
      .get(slug) as unknown as WorkspaceRow | undefined;
    if (!workspaceRow) {
      throw new ApiError(404, "Espace de travail introuvable.");
    }

    await requireMembership(workspaceRow.id, user);

    const workspace = mapWorkspace(workspaceRow);
    const memberRows = await db
      .prepare(
        `select u.id, u.email, u.username, u.full_name, u.title, u.avatar_color, u.kind, u.managed_by, m.role, m.joined_at
         from workspace_members m
         join users u on u.id = m.user_id
         where m.workspace_id = ?
         order by m.joined_at asc`,
      )
      .all(workspace.id) as unknown as MemberRow[];
    const members = memberRows.map(mapMember);

    const projectRows = await db
      .prepare(
        "select * from projects where workspace_id = ? order by created_at asc",
      )
      .all(workspace.id) as unknown as ProjectRow[];
    const statusRows = await db
      .prepare(
        "select * from statuses where workspace_id = ? order by position asc",
      )
      .all(workspace.id) as unknown as StatusRow[];
    const labelRows = await db
      .prepare(
        "select * from labels where workspace_id = ? order by name asc",
      )
      .all(workspace.id) as unknown as LabelRow[];

    const projects = projectRows.map(mapProject);
    const statuses = statusRows.map(mapStatus);
    const labels = labelRows.map(mapLabel);

    const taskRows = await db
      .prepare(
        `select t.*,
           (select count(*) from comments c where c.task_id = t.id) as comment_count,
           (select count(*) from attachments a where a.task_id = t.id) as attachment_count
         from tasks t
         join projects p on p.id = t.project_id
         where p.workspace_id = ?
         order by t.position asc`,
      )
      .all(workspace.id) as unknown as TaskRow[];

    const taskLabelRows = await db
      .prepare(
        `select tl.task_id, tl.label_id
         from task_labels tl
         join tasks t on t.id = tl.task_id
         join projects p on p.id = t.project_id
         where p.workspace_id = ?`,
      )
      .all(workspace.id) as unknown as Array<{ task_id: string; label_id: string }>;

    const labelsByTask = new Map<string, string[]>();
    for (const row of taskLabelRows) {
      labelsByTask.set(row.task_id, [
        ...(labelsByTask.get(row.task_id) ?? []),
        row.label_id,
      ]);
    }

    const activityRows = await db
      .prepare(
        `select * from activities
         where workspace_id = ?
         order by created_at desc
         limit 100`,
      )
      .all(workspace.id) as unknown as ActivityRow[];

    const notificationRows = await db
      .prepare(
        `select * from notifications
         where workspace_id = ? and recipient_id = ?
         order by created_at desc
         limit 60`,
      )
      .all(workspace.id, user.id) as unknown as NotificationRow[];

    return {
      workspace,
      currentUserId: user.id,
      members,
      projects,
      statuses,
      labels,
      tasks: taskRows.map((row) =>
        mapTask(row, labelsByTask.get(row.id) ?? []),
      ),
      activities: activityRows.map((row) => mapActivity(row, user.id)),
      notifications: notificationRows.map((row) =>
        mapNotification(row, user.id),
      ),
    };
  },

  async getTaskThreads(taskId: ID): Promise<TaskThreads> {
    const user = await currentUser();
    const workspaceId = await workspaceForTask(taskId);
    await requireMembership(workspaceId, user);
    const db = await getDb();

    const commentRows = await db
      .prepare(
        "select * from comments where task_id = ? order by created_at asc",
      )
      .all(taskId) as unknown as CommentRow[];
    const attachmentRows = await db
      .prepare(
        `select id, task_id, name, mime_type, size_bytes, uploaded_by, created_at
         from attachments
         where task_id = ?
         order by created_at desc`,
      )
      .all(taskId) as unknown as AttachmentRow[];

    return {
      comments: commentRows.map(mapComment),
      attachments: attachmentRows.map(mapAttachment),
    };
  },

  async createWorkspace(input: CreateWorkspaceInput): Promise<Workspace> {
    const user = await currentUser();
    const db = await getDb();
    const name = requireString(
      (input as { name?: unknown } | undefined)?.name,
      "nom",
      2,
      LIMITS.name,
    );

    const base = slugify(name) || `espace-${Date.now()}`;
    const used = new Set(
      (
        await db
          .prepare("select slug from workspaces")
          .all<{ slug: string }>()
      ).map((row) => row.slug),
    );
    let slug = base;
    let suffix = 2;
    while (used.has(slug)) {
      slug = `${base}-${suffix++}`;
    }

    const id = randomUUID();
    const timestamp = nowISO();

    await transaction(async () => {
      await db.prepare(
        `insert into workspaces
           (id, name, slug, plan, logo_color, created_by, created_at, updated_at)
         values (?, ?, ?, 'Free', '#5b5bd6', ?, ?, ?)`,
      ).run(id, name, slug, user.id, timestamp, timestamp);

      await db.prepare(
        `insert into workspace_members
           (id, workspace_id, user_id, role, joined_at)
         values (?, ?, ?, 'owner', ?)`,
      ).run(randomUUID(), id, user.id, timestamp);

      const insertStatus = await db.prepare(
        `insert into statuses (id, workspace_id, name, category, color, position)
         values (?, ?, ?, ?, ?, ?)`,
      );
      for (const [statusName, category, color, position] of DEFAULT_STATUSES) {
        await insertStatus.run(
          randomUUID(),
          id,
          statusName,
          category,
          color,
          position,
        );
      }

      const insertLabel = await db.prepare(
        "insert into labels (id, workspace_id, name, color) values (?, ?, ?, ?)",
      );
      for (const [labelName, color] of DEFAULT_LABELS) {
        await insertLabel.run(randomUUID(), id, labelName, color);
      }
    });

    return {
      id,
      name,
      slug,
      plan: "Free",
      logoColor: "#5b5bd6",
      createdAt: timestamp,
    };
  },

  async updateWorkspace(
    workspaceId: ID,
    patch: Partial<Pick<Workspace, "name" | "logoColor" | "plan">>,
  ): Promise<void> {
    const user = await currentUser();
    await requireCapability(workspaceId, user, "workspace:manage");
    const db = await getDb();
    const fields: string[] = [];
    const values: Array<string | null> = [];
    const cleanPatch = (patch ?? {}) as {
      name?: unknown;
      logoColor?: unknown;
      plan?: unknown;
    };

    if (cleanPatch.name !== undefined) {
      fields.push("name = ?");
      values.push(requireString(cleanPatch.name, "nom", 2, LIMITS.name));
    }
    if (cleanPatch.logoColor !== undefined) {
      fields.push("logo_color = ?");
      values.push(hexColor(cleanPatch.logoColor, "couleur du logo"));
    }
    if (cleanPatch.plan !== undefined) {
      fields.push("plan = ?");
      values.push(optionalEnumValue(cleanPatch.plan, PLANS, "plan", "Free"));
    }
    if (!fields.length) return;

    fields.push("updated_at = ?");
    values.push(nowISO(), workspaceId);
    await db.prepare(
      `update workspaces set ${fields.join(", ")} where id = ?`,
    ).run(...values);
  },

  async createProject(input: CreateProjectInput): Promise<Project> {
    const user = await currentUser();
    const record = (input ?? {}) as {
      workspaceId?: unknown;
      name?: unknown;
      description?: unknown;
      icon?: unknown;
      color?: unknown;
      leadId?: unknown;
      targetDate?: unknown;
    };
    const workspaceId = requireString(
      record.workspaceId,
      "espace de travail",
      1,
      100,
    );
    await requireCapability(workspaceId, user, "project:create");
    const db = await getDb();
    const name = requireString(record.name, "nom", 2, LIMITS.name);
    const description = optionalString(record.description, "description", 5000).trim();
    const icon = optionalEnumValue(record.icon, PROJECT_ICONS, "icône", "layers");
    const color = optionalHexColor(record.color, "couleur", "#6366f1");
    const leadId = optionalId(record.leadId, "responsable");
    await assertWorkspaceMember(workspaceId, leadId);
    const targetDate = asDateColumn(record.targetDate, "date cible");

    const existing = await db
      .prepare("select slug, key from projects where workspace_id = ?")
      .all(workspaceId) as unknown as Array<{ slug: string; key: string }>;
    const usedSlugs = new Set(existing.map((row) => row.slug));
    const usedKeys = new Set(existing.map((row) => row.key));

    let slug = slugify(name) || `projet-${Date.now()}`;
    let suffix = 2;
    while (usedSlugs.has(slug)) {
      slug = `${slugify(name)}-${suffix++}`;
    }

    let key = projectKeyFromName(name);
    suffix = 2;
    while (usedKeys.has(key)) {
      key = `${projectKeyFromName(name).slice(0, 2)}${suffix++}`;
    }

    const id = randomUUID();
    const timestamp = nowISO();

    await transaction(async () => {
      await db.prepare(
        `insert into projects
           (id, workspace_id, name, slug, key, description, icon, color, status,
            lead_id, target_date, task_counter, created_at, updated_at)
         values (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, 100, ?, ?)`,
      ).run(
        id,
        workspaceId,
        name,
        slug,
        key,
        description,
        icon,
        color,
        leadId,
        targetDate,
        timestamp,
        timestamp,
      );

      await insertActivity({
        workspaceId,
        projectId: id,
        actorId: user.id,
        action: "created",
        field: "projet",
        toValue: name,
      });
    });

    return {
      id,
      workspaceId,
      name,
      slug,
      key,
      description,
      icon,
      color,
      status: "active",
      leadId,
      targetDate,
      createdAt: timestamp,
    };
  },

  async updateProject(
    projectId: ID,
    patch: Partial<
      Pick<
        Project,
        | "name"
        | "description"
        | "icon"
        | "color"
        | "leadId"
        | "status"
        | "targetDate"
      >
    >,
  ): Promise<void> {
    const user = await currentUser();
    const workspaceId = await workspaceForProject(projectId);
    await requireCapability(workspaceId, user, "project:manage");
    const db = await getDb();
    const fields: string[] = [];
    const values: Array<string | null> = [];
    const cleanPatch = (patch ?? {}) as {
      name?: unknown;
      description?: unknown;
      icon?: unknown;
      color?: unknown;
      leadId?: unknown;
      status?: unknown;
      targetDate?: unknown;
    };

    if (cleanPatch.name !== undefined) {
      fields.push("name = ?");
      values.push(requireString(cleanPatch.name, "nom", 2, LIMITS.name));
    }
    if (cleanPatch.description !== undefined) {
      fields.push("description = ?");
      values.push(optionalString(cleanPatch.description, "description", 5000));
    }
    if (cleanPatch.icon !== undefined) {
      fields.push("icon = ?");
      values.push(enumValue(cleanPatch.icon, PROJECT_ICONS, "icône"));
    }
    if (cleanPatch.color !== undefined) {
      fields.push("color = ?");
      values.push(hexColor(cleanPatch.color, "couleur"));
    }
    if (cleanPatch.leadId !== undefined) {
      const leadId = optionalId(cleanPatch.leadId, "responsable");
      await assertWorkspaceMember(workspaceId, leadId);
      fields.push("lead_id = ?");
      values.push(leadId);
    }
    if (cleanPatch.status !== undefined) {
      fields.push("status = ?");
      values.push(enumValue(cleanPatch.status, PROJECT_STATUSES, "statut"));
    }
    if (cleanPatch.targetDate !== undefined) {
      fields.push("target_date = ?");
      values.push(asDateColumn(cleanPatch.targetDate, "date cible"));
    }
    if (!fields.length) return;

    fields.push("updated_at = ?");
    values.push(nowISO(), projectId);
    await db.prepare(
      `update projects set ${fields.join(", ")} where id = ?`,
    ).run(...values);
  },

  async archiveProject(projectId: ID): Promise<void> {
    const user = await currentUser();
    const workspaceId = await workspaceForProject(projectId);
    await requireCapability(workspaceId, user, "project:manage");
    const project = await getDb()
      .prepare("select name from projects where id = ?")
      .get(projectId) as unknown as { name: string } | undefined;

    await transaction(async () => {
      await getDb()
        .prepare(
          "update projects set status = 'archived', updated_at = ? where id = ?",
        )
        .run(nowISO(), projectId);
      await insertActivity({
        workspaceId,
        projectId,
        actorId: user.id,
        action: "updated",
        field: "projet",
        toValue: project?.name ?? "archivé",
      });
    });
  },

  async deleteProject(projectId: ID): Promise<void> {
    const user = await currentUser();
    const workspaceId = await workspaceForProject(projectId);
    await requireCapability(workspaceId, user, "project:manage");
    const exists = await getDb()
      .prepare("select id from projects where id = ?")
      .get(projectId);
    if (!exists) throw new ApiError(404, "Projet introuvable.");

    await transaction(async () => {
      await getDb().prepare("delete from projects where id = ?").run(projectId);
    });
  },

  async createTask(input: CreateTaskInput): Promise<Task> {
    const user = await currentUser();
    const db = await getDb();
    const record = (input ?? {}) as {
      projectId?: unknown;
      parentId?: unknown;
      title?: unknown;
      description?: unknown;
      statusId?: unknown;
      priority?: unknown;
      assigneeId?: unknown;
      startDate?: unknown;
      dueDate?: unknown;
      labelIds?: unknown;
    };
    const projectId = requireString(record.projectId, "projet", 1, 100);
    const project = await db
      .prepare("select * from projects where id = ?")
      .get(projectId) as unknown as ProjectRow | undefined;
    if (!project) throw new ApiError(404, "Projet introuvable.");
    await requireCapability(project.workspace_id, user, "task:write");

    const title = requireString(record.title, "titre", 1, LIMITS.shortText);
    const description = optionalString(record.description, "description").trim();
    const priority = optionalEnumValue(record.priority, PRIORITIES, "priorité", "none");
    const assigneeId = optionalId(record.assigneeId, "assigné");
    await assertWorkspaceMember(project.workspace_id, assigneeId);
    const parentId = optionalId(record.parentId, "tâche parente");
    if (parentId) {
      // Un seul niveau de sous-tâches : la hiérarchie reste lisible et les
      // vues n'ont jamais à construire d'arbre récursif.
      const parent = await db
        .prepare("select id, parent_id from tasks where id = ? and project_id = ?")
        .get<{ id: string; parent_id: string | null }>(parentId, project.id);
      if (!parent) throw new ApiError(400, "Tâche parente invalide.");
      if (parent.parent_id) {
        throw new ApiError(400, "Une sous-tâche ne peut pas avoir de sous-tâche.");
      }
    }
    const labelIds = optionalIdList(record.labelIds, "libellés");
    await assertLabelsInWorkspace(project.workspace_id, labelIds);
    const startDate = asDateColumn(record.startDate, "date de début");
    const dueDate = asDateColumn(record.dueDate, "échéance");
    const statusId = requireString(record.statusId, "statut", 1, 100);

    const status = await db
      .prepare("select * from statuses where id = ? and workspace_id = ?")
      .get(statusId, project.workspace_id) as unknown as StatusRow | undefined;
    if (!status) throw new ApiError(400, "Statut invalide.");

    const timestamp = nowISO();
    let taskId = "";
    let identifier = "";
    let position = 0;

    await transaction(async () => {
      taskId = randomUUID();
      const counter = await db
        .prepare(
          "update projects set task_counter = task_counter + 1, updated_at = ? where id = ? returning key, task_counter",
        )
        .get(timestamp, project.id) as unknown as { key: string; task_counter: number };
      identifier = `${counter.key}-${counter.task_counter}`;

      const positionRow = await db
        .prepare(
          `select coalesce(max(position), 0) + 1024 as next_position
           from tasks where project_id = ? and status_id = ?`,
        )
        .get(project.id, status.id) as unknown as { next_position: number };
      position = Number(positionRow.next_position);

      await db.prepare(
        `insert into tasks
           (id, project_id, parent_id, identifier, title, description, status_id, priority,
            assignee_id, created_by, start_date, due_date, completed_at, position,
            created_at, updated_at)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        taskId,
        project.id,
        parentId,
        identifier,
        title,
        description,
        status.id,
        priority,
        assigneeId,
        user.id,
        startDate,
        dueDate,
        status.category === "completed" ? timestamp : null,
        position,
        timestamp,
        timestamp,
      );

      if (labelIds.length) {
        const insertLabel = await db.prepare(
          "insert into task_labels (task_id, label_id) values (?, ?) on conflict do nothing",
        );
        for (const labelId of labelIds) {
          await insertLabel.run(taskId, labelId);
        }
      }

      await insertActivity({
        workspaceId: project.workspace_id,
        projectId: project.id,
        taskId,
        actorId: user.id,
        action: "created",
        field: "tâche",
        toValue: identifier,
      });

      if (assigneeId && assigneeId !== user.id) {
        await insertNotification({
          workspaceId: project.workspace_id,
          recipientId: assigneeId,
          actorId: user.id,
          type: "assignment",
          title: `${await memberName(user.id)} vous a assigné « ${title} »`,
          body: project.name,
          taskId,
          projectId: project.id,
        });
      }
    });

    return {
      id: taskId,
      projectId: project.id,
      parentId,
      identifier,
      title,
      description,
      statusId: status.id,
      priority,
      assigneeId,
      createdById: user.id,
      startDate,
      dueDate,
      completedAt: status.category === "completed" ? timestamp : null,
      position,
      labelIds,
      commentCount: 0,
      attachmentCount: 0,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
  },

  async updateTask(input: UpdateTaskInput): Promise<void> {
    const user = await currentUser();
    const db = await getDb();
    const record = (input ?? {}) as {
      taskId?: unknown;
      expectedUpdatedAt?: unknown;
      title?: unknown;
      description?: unknown;
      statusId?: unknown;
      priority?: unknown;
      assigneeId?: unknown;
      startDate?: unknown;
      dueDate?: unknown;
      labelIds?: unknown;
      position?: unknown;
    };
    const taskId = requireString(record.taskId, "tâche", 1, 100);
    const task = await db
      .prepare("select * from tasks where id = ?")
      .get(taskId) as unknown as TaskRow | undefined;
    if (!task) throw new ApiError(404, "Tâche introuvable.");

    // Écriture conditionnelle : le formulaire envoie l'horodatage de la version
    // qu'il affiche. S'il a changé, un autre profil a enregistré entre-temps.
    // Les déplacements du tableau n'envoient pas cette valeur : le
    // glisser-déposer reste en « dernier arrivé gagne ».
    if (
      typeof record.expectedUpdatedAt === "string" &&
      record.expectedUpdatedAt !== task.updated_at
    ) {
      throw new ApiError(
        409,
        "Cette tâche a été modifiée entre-temps. Rouvrez-la pour voir la dernière version.",
      );
    }

    const project = await db
      .prepare("select * from projects where id = ?")
      .get(task.project_id) as unknown as ProjectRow | undefined;
    if (!project) throw new ApiError(404, "Projet introuvable.");
    await requireCapability(project.workspace_id, user, "task:write");

    const statusId =
      record.statusId === undefined
        ? undefined
        : requireString(record.statusId, "statut", 1, 100);
    const title =
      record.title === undefined
        ? undefined
        : requireString(record.title, "titre", 1, LIMITS.shortText);
    const description =
      record.description === undefined
        ? undefined
        : optionalString(record.description, "description");
    const priority =
      record.priority === undefined
        ? undefined
        : enumValue(record.priority, PRIORITIES, "priorité");
    const assigneeProvided = record.assigneeId !== undefined;
    const assigneeId = assigneeProvided
      ? optionalId(record.assigneeId, "assigné")
      : undefined;
    if (assigneeProvided) {
      await assertWorkspaceMember(project.workspace_id, assigneeId ?? null);
    }
    const labelsProvided = record.labelIds !== undefined;
    const labelIds = labelsProvided
      ? optionalIdList(record.labelIds, "libellés")
      : undefined;
    if (labelIds) await assertLabelsInWorkspace(project.workspace_id, labelIds);
    const startDateProvided = record.startDate !== undefined;
    const startDate = startDateProvided
      ? asDateColumn(record.startDate, "date de début")
      : undefined;
    const dueDateProvided = record.dueDate !== undefined;
    const dueDate = dueDateProvided
      ? asDateColumn(record.dueDate, "échéance")
      : undefined;
    const position =
      record.position === undefined
        ? undefined
        : finiteNumber(record.position, "position");

    const previousStatus = await db
      .prepare("select * from statuses where id = ?")
      .get<StatusRow>(task.status_id);
    let nextStatus: StatusRow | undefined = previousStatus;
    if (statusId) {
      nextStatus = await db
        .prepare("select * from statuses where id = ? and workspace_id = ?")
        .get<StatusRow>(statusId, project.workspace_id);
    }
    if (!nextStatus) throw new ApiError(400, "Statut invalide.");

    const oldLabelIds = (
      await db
        .prepare("select label_id from task_labels where task_id = ?")
        .all<{ label_id: string }>(task.id)
    ).map((row) => row.label_id);

    const statusChanged = task.status_id !== nextStatus.id;
    const assigneeChanged =
      assigneeProvided && assigneeId !== task.assignee_id;
    const priorityChanged =
      priority !== undefined && priority !== task.priority;
    const dueChanged = dueDateProvided && dueDate !== task.due_date;
    const titleChanged = title !== undefined && title !== task.title;
    const descriptionChanged =
      description !== undefined && description !== task.description;
    const labelChanged =
      labelsProvided &&
      (labelIds!.length !== oldLabelIds.length ||
        labelIds!.some((id) => !oldLabelIds.includes(id)));

    const timestamp = nowISO();
    const fields: string[] = [];
    const values: Array<string | number | null> = [];

    if (titleChanged) {
      fields.push("title = ?");
      values.push(title!);
    }
    if (descriptionChanged) {
      fields.push("description = ?");
      values.push(description!);
    }
    if (priority !== undefined) {
      fields.push("priority = ?");
      values.push(priority);
    }
    if (assigneeProvided) {
      fields.push("assignee_id = ?");
      values.push(assigneeId ?? null);
    }
    if (startDateProvided) {
      fields.push("start_date = ?");
      values.push(startDate ?? null);
    }
    if (dueDateProvided) {
      fields.push("due_date = ?");
      values.push(dueDate ?? null);
    }

    let nextPosition = Number(task.position);
    if (statusChanged && position === undefined) {
      const row = await db
        .prepare(
          `select coalesce(max(position), 0) + 1024 as next_position
           from tasks where project_id = ? and status_id = ?`,
        )
        .get(project.id, nextStatus.id) as unknown as { next_position: number };
      nextPosition = Number(row.next_position);
    } else if (position !== undefined) {
      nextPosition = position;
    }

    if (statusChanged || position !== undefined) {
      fields.push("position = ?");
      values.push(nextPosition);
    }
    if (statusChanged) {
      fields.push("status_id = ?");
      values.push(nextStatus.id);
      fields.push("completed_at = ?");
      values.push(
        nextStatus.category === "completed" ? timestamp : null,
      );
    }

    await transaction(async () => {
      if (fields.length) {
        fields.push("updated_at = ?");
        values.push(timestamp, task.id);
        await db.prepare(
          `update tasks set ${fields.join(", ")} where id = ?`,
        ).run(...values);
      }

      if (labelsProvided) {
        await db.prepare("delete from task_labels where task_id = ?").run(task.id);
        const insert = await db.prepare(
          "insert into task_labels (task_id, label_id) values (?, ?) on conflict do nothing",
        );
        for (const labelId of labelIds ?? []) {
          await insert.run(task.id, labelId);
        }
      }

      if (statusChanged) {
        const becameCompleted = nextStatus.category === "completed";
        await insertActivity({
          workspaceId: project.workspace_id,
          projectId: project.id,
          taskId: task.id,
          actorId: user.id,
          action: becameCompleted ? "completed" : "moved",
          field: "statut",
          fromValue: previousStatus?.name ?? null,
          toValue: nextStatus.name,
        });
        if (task.assignee_id && task.assignee_id !== user.id) {
          await insertNotification({
            workspaceId: project.workspace_id,
            recipientId: task.assignee_id,
            actorId: user.id,
            type: "status",
            title: `${await memberName(user.id)} a déplacé « ${task.title} »`,
            body: `Statut : ${previousStatus?.name ?? "—"} → ${nextStatus.name}`,
            taskId: task.id,
            projectId: project.id,
          });
        }
      }

      if (assigneeChanged) {
        const nextAssignee = assigneeId ?? null;
        await insertActivity({
          workspaceId: project.workspace_id,
          projectId: project.id,
          taskId: task.id,
          actorId: user.id,
          action: "assigned",
          field: "assigné",
          fromValue: await memberName(task.assignee_id),
          toValue: await memberName(nextAssignee),
        });
        if (nextAssignee && nextAssignee !== user.id) {
          await insertNotification({
            workspaceId: project.workspace_id,
            recipientId: nextAssignee,
            actorId: user.id,
            type: "assignment",
            title: `${await memberName(user.id)} vous a assigné « ${task.title} »`,
            body: project.name,
            taskId: task.id,
            projectId: project.id,
          });
        }
      }

      if (priorityChanged) {
        await insertActivity({
          workspaceId: project.workspace_id,
          projectId: project.id,
          taskId: task.id,
          actorId: user.id,
          action: "priority_changed",
          field: "priorité",
          fromValue: PRIORITY_LABELS[task.priority],
          toValue: PRIORITY_LABELS[priority!],
        });
      }

      if (dueChanged) {
        await insertActivity({
          workspaceId: project.workspace_id,
          projectId: project.id,
          taskId: task.id,
          actorId: user.id,
          action: "due_changed",
          field: "échéance",
          fromValue: task.due_date,
          toValue: dueDate,
        });
      }

      if (titleChanged) {
        await insertActivity({
          workspaceId: project.workspace_id,
          projectId: project.id,
          taskId: task.id,
          actorId: user.id,
          action: "renamed",
          field: "titre",
          toValue: title!.trim(),
        });
      }

      if (descriptionChanged) {
        await insertActivity({
          workspaceId: project.workspace_id,
          projectId: project.id,
          taskId: task.id,
          actorId: user.id,
          action: "described",
          field: "description",
        });
      }

      if (labelChanged) {
        await insertActivity({
          workspaceId: project.workspace_id,
          projectId: project.id,
          taskId: task.id,
          actorId: user.id,
          action: "updated",
          field: "libellés",
        });
      }
    });
  },

  async deleteTask(taskId: ID): Promise<void> {
    const user = await currentUser();
    const workspaceId = await workspaceForTask(taskId);
    await requireCapability(workspaceId, user, "task:delete");
    await getDb().prepare("delete from tasks where id = ?").run(taskId);
  },

  async addComment(taskId: ID, body: string): Promise<Comment> {
    const user = await currentUser();
    const db = await getDb();
    const task = await db
      .prepare("select * from tasks where id = ?")
      .get(taskId) as unknown as TaskRow | undefined;
    if (!task) throw new ApiError(404, "Tâche introuvable.");
    const project = await db
      .prepare("select * from projects where id = ?")
      .get(task.project_id) as unknown as ProjectRow | undefined;
    if (!project) throw new ApiError(404, "Projet introuvable.");
    await requireCapability(project.workspace_id, user, "comment:write");

    const trimmed =
      typeof body === "string" ? body.trim() : "";
    if (!trimmed) throw new ApiError(400, "Le commentaire est vide.");
    if (trimmed.length > LIMITS.comment) {
      throw new ApiError(400, "Le commentaire est trop long.");
    }

    const id = randomUUID();
    const timestamp = nowISO();

    await transaction(async () => {
      await db.prepare(
        `insert into comments (id, task_id, author_id, body, created_at, updated_at)
         values (?, ?, ?, ?, ?, ?)`,
      ).run(id, taskId, user.id, trimmed, timestamp, timestamp);

      await insertActivity({
        workspaceId: project.workspace_id,
        projectId: project.id,
        taskId,
        actorId: user.id,
        action: "commented",
      });

      const handles = Array.from(trimmed.matchAll(/@([A-Za-zÀ-ÿ-]+)/g)).map(
        (match) => match[1].toLowerCase(),
      );
      const members = await db
        .prepare(
          `select u.id, u.full_name
           from workspace_members m
           join users u on u.id = m.user_id
           where m.workspace_id = ?`,
        )
        .all(project.workspace_id) as unknown as Array<{
        id: string;
        full_name: string;
      }>;

      const mentioned = members.filter(
        (member) =>
          member.id !== user.id &&
          (handles.includes(member.full_name.split(" ")[0].toLowerCase()) ||
            handles.includes(member.full_name.replace(/\s/g, "").toLowerCase())),
      );

      for (const member of mentioned) {
        await insertNotification({
          workspaceId: project.workspace_id,
          recipientId: member.id,
          actorId: user.id,
          type: "mention",
          title: `${await memberName(user.id)} vous a mentionné dans « ${task.title} »`,
          body: trimmed.slice(0, 160),
          taskId,
          projectId: project.id,
        });
      }

      if (!mentioned.length && task.assignee_id && task.assignee_id !== user.id) {
        await insertNotification({
          workspaceId: project.workspace_id,
          recipientId: task.assignee_id,
          actorId: user.id,
          type: "comment",
          title: `${await memberName(user.id)} a commenté « ${task.title} »`,
          body: trimmed.slice(0, 160),
          taskId,
          projectId: project.id,
        });
      }
    });

    return {
      id,
      taskId,
      authorId: user.id,
      body: trimmed,
      createdAt: timestamp,
    };
  },

  async deleteComment(commentId: ID): Promise<void> {
    const user = await currentUser();
    const db = await getDb();
    const comment = await db
      .prepare("select * from comments where id = ?")
      .get(commentId) as unknown as CommentRow | undefined;
    if (!comment) return;
    const workspaceId = await workspaceForTask(comment.task_id);
    await requireMembership(workspaceId, user);
    if (comment.author_id !== user.id) {
      await requireCapability(workspaceId, user, "task:delete");
    }
    await db.prepare("delete from comments where id = ?").run(commentId);
  },

  async addAttachment(taskId: ID, file: File): Promise<Attachment> {
    const data = new Uint8Array(await file.arrayBuffer());
    return addAttachmentData(taskId, {
      name: file.name,
      mimeType: file.type || "application/octet-stream",
      size: file.size,
      data,
    });
  },

  async deleteAttachment(attachmentId: ID): Promise<void> {
    const user = await currentUser();
    const db = await getDb();
    const attachment = await db
      .prepare("select task_id from attachments where id = ?")
      .get(attachmentId) as unknown as { task_id: string } | undefined;
    if (!attachment) return;
    const workspaceId = await workspaceForTask(attachment.task_id);
    await requireCapability(workspaceId, user, "task:write");
    await db.prepare("delete from attachments where id = ?").run(attachmentId);
  },

  async markNotificationsRead(ids: ID[]): Promise<void> {
    const list = Array.isArray(ids)
      ? ids
          .filter((id): id is string => typeof id === "string")
          .slice(0, LIMITS.notificationIds)
      : [];
    if (!list.length) return;
    const user = await currentUser();
    await getDb()
      .prepare(
        `update notifications set read_at = ?
         where recipient_id = ? and id in (${placeholders(list.length)})`,
      )
      .run(nowISO(), user.id, ...list);
  },

  async markAllNotificationsRead(): Promise<void> {
    const user = await currentUser();
    await getDb()
      .prepare(
        "update notifications set read_at = ? where recipient_id = ? and read_at is null",
      )
      .run(nowISO(), user.id);
  },

  async updateAccount(
    patch: Partial<Pick<Member, "name" | "title" | "avatarColor">>,
  ): Promise<void> {
    const user = await currentUser();
    const record = (patch ?? {}) as {
      name?: unknown;
      title?: unknown;
      avatarColor?: unknown;
    };

    const fields: string[] = [];
    const values: Array<string | null> = [];

    if (record.name !== undefined) {
      fields.push("full_name = ?");
      values.push(requireString(record.name, "nom", 1, LIMITS.name));
    }
    if (record.title !== undefined) {
      fields.push("title = ?");
      values.push(
        optionalString(record.title, "fonction", LIMITS.shortText).trim() ||
          "Membre",
      );
    }
    if (record.avatarColor !== undefined) {
      fields.push("avatar_color = ?");
      values.push(
        optionalEnumValue(record.avatarColor, AVATAR_COLORS, "couleur", "indigo"),
      );
    }
    if (!fields.length) return;

    fields.push("updated_at = ?");
    values.push(nowISO(), user.id);
    await getDb()
      .prepare(`update users set ${fields.join(", ")} where id = ?`)
      .run(...values);
  },

  async addMember(workspaceId: ID, input: AddMemberInput): Promise<Member> {
    const user = await currentUser();
    await requireCapability(workspaceId, user, "member:manage");

    const username = requireUsername(input?.username);
    const role = optionalEnumValue(input?.role, ROLES, "rôle", "member");
    const db = getDb();

    const target = await db
      .prepare(
        `select id, email, username, full_name, title, avatar_color
         from users where lower(username) = ?`,
      )
      .get<{
        id: string;
        email: string;
        username: string;
        full_name: string;
        title: string;
        avatar_color: string;
      }>(username);

    if (!target) {
      throw new ApiError(404, "Aucun compte ne porte ce pseudo.");
    }
    if (target.id === user.id) {
      throw new ApiError(400, "Vous faites déjà partie de cet espace.");
    }

    const existing = await db
      .prepare(
        "select 1 as ok from workspace_members where workspace_id = ? and user_id = ?",
      )
      .get<{ ok: number }>(workspaceId, target.id);
    if (existing) {
      throw new ApiError(409, "Cette personne a déjà accès à l'espace.");
    }

    const workspace = await db
      .prepare("select name from workspaces where id = ?")
      .get<{ name: string }>(workspaceId);
    if (!workspace) throw new ApiError(404, "Espace de travail introuvable.");

    const timestamp = nowISO();
    await transaction(async () => {
      await db
        .prepare(
          `insert into workspace_members
             (id, workspace_id, user_id, role, joined_at)
           values (?, ?, ?, ?, ?)`,
        )
        .run(randomUUID(), workspaceId, target.id, role, timestamp);

      await insertNotification({
        workspaceId,
        recipientId: target.id,
        actorId: user.id,
        type: "system",
        title: `${await memberName(user.id)} vous a ajouté à « ${workspace.name} »`,
        body: `Rôle attribué : ${ROLE_META[role].label}.`,
      });
    });

    return {
      id: target.id,
      name: target.full_name,
      username: target.username,
      email: target.email,
      title: target.title,
      role,
      avatarColor: target.avatar_color,
      kind: "personal",
      managedBy: null,
      status: "active",
      joinedAt: timestamp,
    };
  },

  async updateMemberRole(
    workspaceId: ID,
    userId: ID,
    role: Role,
  ): Promise<void> {
    const user = await currentUser();
    const actorRole = await requireCapability(
      workspaceId,
      user,
      "member:manage",
    );
    const nextRole = enumValue(role, ROLES, "rôle");

    const target = await getDb()
      .prepare(
        "select role from workspace_members where workspace_id = ? and user_id = ?",
      )
      .get<{ role: Role }>(workspaceId, userId);
    if (!target) throw new ApiError(404, "Ce membre est introuvable.");

    if (target.role === "owner" && actorRole !== "owner") {
      throw new ApiError(403, "Seul un propriétaire peut modifier ce membre.");
    }
    if (target.role === "owner" && nextRole !== "owner") {
      await ensureAnotherOwner(workspaceId, userId);
    }

    await getDb()
      .prepare(
        "update workspace_members set role = ? where workspace_id = ? and user_id = ?",
      )
      .run(nextRole, workspaceId, userId);
  },

  async removeMember(workspaceId: ID, userId: ID): Promise<void> {
    const user = await currentUser();
    const actorRole = await requireCapability(
      workspaceId,
      user,
      "member:manage",
    );

    const target = await getDb()
      .prepare(
        "select role from workspace_members where workspace_id = ? and user_id = ?",
      )
      .get<{ role: Role }>(workspaceId, userId);
    if (!target) return;

    if (target.role === "owner") {
      if (actorRole !== "owner") {
        throw new ApiError(403, "Seul un propriétaire peut retirer un propriétaire.");
      }
      await ensureAnotherOwner(workspaceId, userId);
    }

    await getDb()
      .prepare(
        "delete from workspace_members where workspace_id = ? and user_id = ?",
      )
      .run(workspaceId, userId);
  },

  async listFriends(): Promise<FriendsOverview> {
    const user = await currentUser();
    const rows = await getDb()
      .prepare(
        `select f.id as friendship_id, f.status, f.requester_id, f.addressee_id,
                f.created_at, f.responded_at,
                u.id as user_id, u.full_name, u.email, u.avatar_color, u.kind
         from friendships f
         join users u on u.id = case
           when f.requester_id = ? then f.addressee_id
           else f.requester_id
         end
         where f.requester_id = ? or f.addressee_id = ?
         order by f.created_at desc`,
      )
      .all<{
        friendship_id: string;
        status: "pending" | "accepted";
        requester_id: string;
        addressee_id: string;
        created_at: string;
        responded_at: string | null;
        user_id: string;
        full_name: string;
        email: string;
        avatar_color: string;
        kind: "personal" | "team";
      }>(user.id, user.id, user.id);

    const overview: FriendsOverview = {
      friends: [],
      incoming: [],
      outgoing: [],
    };

    for (const row of rows) {
      if (row.status === "accepted") {
        const friend: Friend = {
          friendshipId: row.friendship_id,
          userId: row.user_id,
          name: row.full_name,
          email: row.email,
          avatarColor: row.avatar_color,
          kind: row.kind,
          since: row.responded_at ?? row.created_at,
        };
        overview.friends.push(friend);
        continue;
      }

      const request: FriendRequest = {
        friendshipId: row.friendship_id,
        userId: row.user_id,
        name: row.full_name,
        email: row.email,
        avatarColor: row.avatar_color,
        kind: row.kind,
        createdAt: row.created_at,
        direction: row.addressee_id === user.id ? "incoming" : "outgoing",
      };
      if (request.direction === "incoming") overview.incoming.push(request);
      else overview.outgoing.push(request);
    }

    return overview;
  },

  async searchUsers(query: string): Promise<UserSearchResult[]> {
    const user = await currentUser();
    const term = typeof query === "string" ? query.trim() : "";
    if (term.length < 2) return [];

    const db = await getDb();
    const lower = term.toLowerCase();
    const like = `%${lower}%`;
    const rows = await db
      .prepare(
        `select id, full_name, email, avatar_color, kind
         from users
         where kind = 'personal'
           and (lower(email) = ? or lower(full_name) like ? or lower(email) like ?)
         order by full_name asc
         limit 10`,
      )
      .all<{
        id: string;
        full_name: string;
        email: string;
        avatar_color: string;
        kind: "personal" | "team";
      }>(lower, like, like);

    const links = await db
      .prepare(
        `select id, requester_id, addressee_id, status
         from friendships
         where requester_id = ? or addressee_id = ?`,
      )
      .all<{
        id: string;
        requester_id: string;
        addressee_id: string;
        status: "pending" | "accepted";
      }>(user.id, user.id);

    const relationByUser = new Map<string, UserSearchResult["relation"]>();
    for (const link of links) {
      const other =
        link.requester_id === user.id ? link.addressee_id : link.requester_id;
      if (link.status === "accepted") relationByUser.set(other, "friend");
      else
        relationByUser.set(
          other,
          link.requester_id === user.id ? "outgoing" : "incoming",
        );
    }

    return rows.map((row) => ({
      id: row.id,
      name: row.full_name,
      email: row.email,
      avatarColor: row.avatar_color,
      kind: row.kind,
      relation:
        row.id === user.id ? "self" : (relationByUser.get(row.id) ?? "none"),
    }));
  },

  async sendFriendRequest(target: {
    userId?: ID;
    email?: string;
  }): Promise<void> {
    const user = await currentUser();
    const db = await getDb();
    const email =
      typeof target?.email === "string"
        ? target.email.trim().toLowerCase()
        : "";
    const userId = typeof target?.userId === "string" ? target.userId : "";

    if (!email && !userId) {
      throw new ApiError(400, "Indiquez une adresse email.");
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new ApiError(400, "Adresse email invalide.");
    }

    const targetRow = userId
      ? await db
          .prepare(
            "select id, full_name, kind from users where id = ? and kind = 'personal'",
          )
          .get<{ id: string; full_name: string; kind: string }>(userId)
      : await db
          .prepare(
            "select id, full_name, kind from users where lower(email) = ? and kind = 'personal'",
          )
          .get<{ id: string; full_name: string; kind: string }>(email);

    if (!targetRow) {
      throw new ApiError(404, "Aucun compte ne correspond à cette adresse.");
    }
    if (targetRow.id === user.id) {
      throw new ApiError(400, "Vous ne pouvez pas vous ajouter vous-même.");
    }

    const existing = await db
      .prepare(
        `select id, requester_id, addressee_id, status
         from friendships
         where (requester_id = ? and addressee_id = ?)
            or (requester_id = ? and addressee_id = ?)`,
      )
      .get<{
        id: string;
        requester_id: string;
        addressee_id: string;
        status: "pending" | "accepted";
      }>(user.id, targetRow.id, targetRow.id, user.id);

    if (existing) {
      if (existing.status === "accepted") {
        throw new ApiError(409, "Vous êtes déjà amis.");
      }
      if (existing.addressee_id === user.id) {
        // La personne nous avait déjà envoyé une demande : on l'accepte.
        await db
          .prepare(
            `update friendships set status = 'accepted', responded_at = ?
             where id = ?`,
          )
          .run(nowISO(), existing.id);
        return;
      }
      throw new ApiError(409, "Une demande est déjà en attente.");
    }

    await db
      .prepare(
        `insert into friendships
           (id, requester_id, addressee_id, status, created_at)
         values (?, ?, ?, 'pending', ?)`,
      )
      .run(randomUUID(), user.id, targetRow.id, nowISO());
  },

  async acceptFriendRequest(friendshipId: ID): Promise<void> {
    const user = await currentUser();
    const result = await getDb()
      .prepare(
        `update friendships set status = 'accepted', responded_at = ?
         where id = ? and addressee_id = ? and status = 'pending'`,
      )
      .run(nowISO(), friendshipId, user.id);
    if (!result.changes) {
      throw new ApiError(404, "Demande d'ami introuvable.");
    }
  },

  async declineFriendRequest(friendshipId: ID): Promise<void> {
    const user = await currentUser();
    await getDb()
      .prepare(
        `delete from friendships
         where id = ? and addressee_id = ? and status = 'pending'`,
      )
      .run(friendshipId, user.id);
  },

  async removeFriend(friendshipId: ID): Promise<void> {
    const user = await currentUser();
    await getDb()
      .prepare(
        `delete from friendships
         where id = ? and (requester_id = ? or addressee_id = ?)
           and status = 'accepted'`,
      )
      .run(friendshipId, user.id, user.id);
  },

  async inviteFriendToProject(projectId: ID, friendUserId: ID): Promise<void> {
    const user = await currentUser();
    const db = await getDb();
    const project = await db
      .prepare("select * from projects where id = ?")
      .get<ProjectRow & { workspace_id: string }>(projectId);
    if (!project) throw new ApiError(404, "Projet introuvable.");

    await requireCapability(project.workspace_id, user, "member:manage");

    const friendship = await db
      .prepare(
        `select id from friendships
         where status = 'accepted'
           and ((requester_id = ? and addressee_id = ?)
             or (requester_id = ? and addressee_id = ?))`,
      )
      .get(friendUserId, user.id, user.id, friendUserId);
    if (!friendship) {
      throw new ApiError(403, "Cette personne n'est pas dans vos amis.");
    }

    const inserted = await db
      .prepare(
        `insert into workspace_members
           (id, workspace_id, user_id, role, joined_at)
         values (?, ?, ?, 'member', ?)
         on conflict (workspace_id, user_id) do nothing`,
      )
      .run(randomUUID(), project.workspace_id, friendUserId, nowISO());

    if (inserted.changes > 0) {
      await insertNotification({
        workspaceId: project.workspace_id,
        recipientId: friendUserId,
        actorId: user.id,
        type: "system",
        title: `${await memberName(user.id)} vous a invité sur « ${project.name} »`,
        body: "Vous avez maintenant accès à tout l'espace de travail.",
        projectId: project.id,
      });
    }
  },

  async updateLabel(
    labelId: ID,
    patch: Partial<Pick<Label, "name" | "color">>,
  ): Promise<void> {
    const user = await currentUser();
    const label = await getDb()
      .prepare("select workspace_id from labels where id = ?")
      .get(labelId) as unknown as { workspace_id: string } | undefined;
    if (!label) throw new ApiError(404, "Libellé introuvable.");
    await requireCapability(label.workspace_id, user, "label:manage");

    const fields: string[] = [];
    const values: string[] = [];
    const cleanPatch = (patch ?? {}) as { name?: unknown; color?: unknown };
    if (cleanPatch.name !== undefined) {
      fields.push("name = ?");
      values.push(requireString(cleanPatch.name, "nom", 1, LIMITS.label));
    }
    if (cleanPatch.color !== undefined) {
      fields.push("color = ?");
      values.push(hexColor(cleanPatch.color, "couleur"));
    }
    if (!fields.length) return;
    values.push(labelId);
    try {
      await getDb()
        .prepare(`update labels set ${fields.join(", ")} where id = ?`)
        .run(...values);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ApiError(409, "Un libellé porte déjà ce nom.");
      }
      throw error;
    }
  },

  async createLabel(
    workspaceId: ID,
    name: string,
    color: string,
  ): Promise<Label> {
    const user = await currentUser();
    await requireCapability(workspaceId, user, "label:manage");
    const trimmed = requireString(name, "nom", 1, LIMITS.label);
    const safeColor = hexColor(color, "couleur");
    const id = randomUUID();
    try {
      await getDb()
        .prepare(
          "insert into labels (id, workspace_id, name, color) values (?, ?, ?, ?)",
        )
        .run(id, workspaceId, trimmed, safeColor);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ApiError(409, "Un libellé porte déjà ce nom.");
      }
      throw error;
    }
    return { id, workspaceId, name: trimmed, color: safeColor };
  },
};

export async function addAttachmentData(
  taskId: ID,
  input: {
    name: string;
    mimeType: string;
    size: number;
    data: Uint8Array;
  },
): Promise<Attachment> {
  const user = await currentUser();
  const data = input?.data;
  if (!(data instanceof Uint8Array)) {
    throw new ApiError(400, "Le fichier est invalide.");
  }
  if (data.byteLength > MAX_ATTACHMENT_BYTES) {
    throw new ApiError(413, "Le fichier dépasse la limite de 12 Mo.");
  }

  const db = await getDb();
  const task = await db
    .prepare("select * from tasks where id = ?")
    .get(taskId) as unknown as TaskRow | undefined;
  if (!task) throw new ApiError(404, "Tâche introuvable.");
  const project = await db
    .prepare("select * from projects where id = ?")
    .get(task.project_id) as unknown as ProjectRow | undefined;
  if (!project) throw new ApiError(404, "Projet introuvable.");
  await requireCapability(project.workspace_id, user, "task:write");

  const id = randomUUID();
  const timestamp = nowISO();
  const rawName = typeof input.name === "string" ? input.name : "";
  const safeName =
    rawName
      .replace(/[^\w.\-() ]+/g, "_")
      .slice(0, LIMITS.attachmentName) || "fichier";
  const mimeType = sanitizeMimeType(input.mimeType);
  const size = data.byteLength;

  await transaction(async () => {
    await db.prepare(
      `insert into attachments
         (id, task_id, name, mime_type, size_bytes, data, uploaded_by, created_at)
       values (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      taskId,
      safeName,
      mimeType,
      size,
      data,
      user.id,
      timestamp,
    );

    await insertActivity({
      workspaceId: project.workspace_id,
      projectId: project.id,
      taskId,
      actorId: user.id,
      action: "attached",
      toValue: safeName,
    });
  });

  return {
    id,
    taskId,
    name: safeName,
    mimeType,
    size,
    url: `/api/attachments/${id}`,
    uploadedById: user.id,
    createdAt: timestamp,
  };
}

export async function getAttachmentData(id: ID) {
  const user = await currentUser();
  const row = await getDb()
    .prepare(
      `select a.*, p.workspace_id
       from attachments a
       join tasks t on t.id = a.task_id
       join projects p on p.id = t.project_id
       where a.id = ?`,
    )
    .get<AttachmentRow & { workspace_id: string; data: Uint8Array }>(id);

  if (!row) throw new ApiError(404, "Fichier introuvable.");
  await requireMembership(row.workspace_id, user);

  return {
    name: row.name,
    mimeType: row.mime_type,
    size: Number(row.size_bytes),
    data: row.data,
  };
}
