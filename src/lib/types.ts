export type ID = string;

export type Priority = "urgent" | "high" | "medium" | "low" | "none";

export type Role = "owner" | "admin" | "member" | "viewer";

export type AccountKind = "personal" | "team";

export type FriendRelation =
  | "self"
  | "none"
  | "friend"
  | "incoming"
  | "outgoing";

export type StatusCategory =
  | "backlog"
  | "unstarted"
  | "started"
  | "completed"
  | "cancelled";

export type ProjectStatus = "active" | "paused" | "archived";

export type ProjectIconName =
  | "globe"
  | "smartphone"
  | "palette"
  | "megaphone"
  | "layers"
  | "sparkles"
  | "rocket"
  | "camera";

export type NotificationType =
  | "assignment"
  | "comment"
  | "mention"
  | "status"
  | "due"
  | "system";

export type ActivityAction =
  | "created"
  | "moved"
  | "assigned"
  | "priority_changed"
  | "due_changed"
  | "renamed"
  | "described"
  | "commented"
  | "attached"
  | "completed"
  | "updated";

export interface Workspace {
  id: ID;
  name: string;
  slug: string;
  plan: "Free" | "Pro" | "Business";
  logoColor: string;
  createdAt: string;
}

export interface WorkspaceSummary extends Workspace {
  role: Role;
  memberCount: number;
  projectCount: number;
}

export interface Member {
  id: ID;
  name: string;
  username: string | null;
  email: string;
  title: string;
  role: Role;
  avatarColor: string;
  kind: AccountKind;
  managedBy?: ID | null;
  status: "active" | "invited";
  joinedAt: string;
}

export interface Friend {
  friendshipId: ID;
  userId: ID;
  name: string;
  email: string;
  avatarColor: string;
  kind: AccountKind;
  since: string;
}

export interface FriendRequest {
  friendshipId: ID;
  userId: ID;
  name: string;
  email: string;
  avatarColor: string;
  kind: AccountKind;
  createdAt: string;
  direction: "incoming" | "outgoing";
}

export interface FriendsOverview {
  friends: Friend[];
  incoming: FriendRequest[];
  outgoing: FriendRequest[];
}

export interface UserSearchResult {
  id: ID;
  name: string;
  email: string;
  avatarColor: string;
  kind: AccountKind;
  relation: FriendRelation;
}

export interface ProfileInput {
  name: string;
  title?: string;
  avatarColor?: string;
}

export interface AddMemberInput {
  username: string;
  role: Role;
}

export interface Project {
  id: ID;
  workspaceId: ID;
  name: string;
  slug: string;
  key: string;
  description: string;
  icon: ProjectIconName;
  color: string;
  status: ProjectStatus;
  leadId: ID | null;
  targetDate?: string | null;
  createdAt: string;
}

export interface Status {
  id: ID;
  workspaceId: ID;
  name: string;
  category: StatusCategory;
  color: string;
  position: number;
}

export interface Label {
  id: ID;
  workspaceId: ID;
  name: string;
  color: string;
}

export interface Task {
  id: ID;
  projectId: ID;
  /** Tâche parente quand il s'agit d'une sous-tâche (un seul niveau). */
  parentId: ID | null;
  identifier: string;
  title: string;
  description: string;
  statusId: ID;
  priority: Priority;
  assigneeId: ID | null;
  createdById: ID;
  startDate?: string | null;
  dueDate?: string | null;
  completedAt?: string | null;
  position: number;
  labelIds: ID[];
  /** Nombre de commentaires ; les commentaires eux-mêmes sont chargés à la demande. */
  commentCount: number;
  /** Nombre de pièces jointes, chargées à la demande comme les commentaires. */
  attachmentCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Comment {
  id: ID;
  taskId: ID;
  authorId: ID;
  body: string;
  createdAt: string;
}

export interface Attachment {
  id: ID;
  taskId: ID;
  name: string;
  mimeType: string;
  size: number;
  url?: string;
  storagePath?: string;
  uploadedById: ID;
  createdAt: string;
}

export interface Activity {
  id: ID;
  workspaceId: ID;
  projectId?: ID | null;
  taskId?: ID | null;
  actorId: ID;
  action: ActivityAction;
  field?: string | null;
  fromValue?: string | null;
  toValue?: string | null;
  createdAt: string;
}

export interface NotificationItem {
  id: ID;
  workspaceId: ID;
  recipientId: ID;
  actorId: ID;
  type: NotificationType;
  title: string;
  body?: string | null;
  taskId?: ID | null;
  projectId?: ID | null;
  readAt?: string | null;
  createdAt: string;
}

export interface WorkspaceSnapshot {
  workspace: Workspace;
  currentUserId: ID;
  members: Member[];
  projects: Project[];
  statuses: Status[];
  labels: Label[];
  tasks: Task[];
  activities: Activity[];
  notifications: NotificationItem[];
}

/**
 * Contenu volumineux d'une tâche, chargé uniquement quand elle est ouverte.
 * L'inclure dans le snapshot obligerait chaque client à retélécharger tous les
 * commentaires de l'espace à chaque rafraîchissement.
 */
export interface TaskThreads {
  comments: Comment[];
  attachments: Attachment[];
}

export interface ProjectBundle {
  project: Project;
  tasks: Task[];
  comments: Comment[];
  attachments: Attachment[];
}

export interface TaskFilters {
  query: string;
  assigneeIds: ID[];
  priorities: Priority[];
  labelIds: ID[];
  statusIds: ID[];
  due: "overdue" | "today" | "week" | "none" | null;
}

export const EMPTY_FILTERS: TaskFilters = {
  query: "",
  assigneeIds: [],
  priorities: [],
  labelIds: [],
  statusIds: [],
  due: null,
};

export interface CreateTaskInput {
  projectId: ID;
  parentId?: ID | null;
  title: string;
  description?: string;
  statusId: ID;
  priority: Priority;
  assigneeId?: ID | null;
  startDate?: string | null;
  dueDate?: string | null;
  labelIds?: ID[];
}

export interface UpdateTaskInput {
  taskId: ID;
  /**
   * Horodatage de la version sur laquelle l'utilisateur travaille. S'il ne
   * correspond plus, la tâche a été modifiée entre-temps et l'écriture est
   * refusée (409) pour ne pas écraser le travail d'un autre profil.
   */
  expectedUpdatedAt?: string | null;
  title?: string;
  description?: string;
  statusId?: ID;
  priority?: Priority;
  assigneeId?: ID | null;
  startDate?: string | null;
  dueDate?: string | null;
  labelIds?: ID[];
  position?: number;
}

export interface CreateProjectInput {
  workspaceId: ID;
  name: string;
  description?: string;
  icon: ProjectIconName;
  color: string;
  leadId?: ID | null;
  targetDate?: string | null;
}

export interface CreateWorkspaceInput {
  name: string;
}

export interface Repository {
  listWorkspaces(): Promise<WorkspaceSummary[]>;
  getSnapshot(slug: string): Promise<WorkspaceSnapshot>;
  getTaskThreads(taskId: ID): Promise<TaskThreads>;
  createWorkspace(input: CreateWorkspaceInput): Promise<Workspace>;
  updateWorkspace(
    workspaceId: ID,
    patch: Partial<Pick<Workspace, "name" | "logoColor" | "plan">>,
  ): Promise<void>;
  createProject(input: CreateProjectInput): Promise<Project>;
  updateProject(
    projectId: ID,
    patch: Partial<
      Pick<
        Project,
        "name" | "description" | "icon" | "color" | "leadId" | "status" | "targetDate"
      >
    >,
  ): Promise<void>;
  archiveProject(projectId: ID): Promise<void>;
  deleteProject(projectId: ID): Promise<void>;
  createTask(input: CreateTaskInput): Promise<Task>;
  updateTask(input: UpdateTaskInput): Promise<void>;
  deleteTask(taskId: ID): Promise<void>;
  addComment(taskId: ID, body: string): Promise<Comment>;
  deleteComment(commentId: ID): Promise<void>;
  addAttachment(taskId: ID, file: File): Promise<Attachment>;
  deleteAttachment(attachmentId: ID): Promise<void>;
  markNotificationsRead(ids: ID[]): Promise<void>;
  markAllNotificationsRead(): Promise<void>;
  /** Met à jour le compte connecté (nom affiché, fonction, couleur). */
  updateAccount(
    patch: Partial<Pick<Member, "name" | "title" | "avatarColor">>,
  ): Promise<void>;
  /** Ajoute un compte à l'espace par son pseudo, avec un rôle. */
  addMember(workspaceId: ID, input: AddMemberInput): Promise<Member>;
  updateMemberRole(workspaceId: ID, userId: ID, role: Role): Promise<void>;
  removeMember(workspaceId: ID, userId: ID): Promise<void>;  listFriends(): Promise<FriendsOverview>;
  searchUsers(query: string): Promise<UserSearchResult[]>;
  sendFriendRequest(target: { userId?: ID; email?: string }): Promise<void>;
  acceptFriendRequest(friendshipId: ID): Promise<void>;
  declineFriendRequest(friendshipId: ID): Promise<void>;
  removeFriend(friendshipId: ID): Promise<void>;
  inviteFriendToProject(projectId: ID, userId: ID): Promise<void>;
  updateLabel(labelId: ID, patch: Partial<Pick<Label, "name" | "color">>): Promise<void>;
  createLabel(workspaceId: ID, name: string, color: string): Promise<Label>;
}
