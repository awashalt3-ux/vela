import type {
  AddMemberInput,
  Attachment,
  Comment,
  CreateProjectInput,
  CreateTaskInput,
  CreateWorkspaceInput,
  FriendsOverview,
  ID,
  Label,
  Member,
  Project,
  Repository,
  Role,
  Task,
  TaskThreads,
  UpdateTaskInput,
  UserSearchResult,
  Workspace,
  WorkspaceSnapshot,
  WorkspaceSummary,
} from "@/lib/types";

const MAX_ATTACHMENT_BYTES = 12 * 1024 * 1024;

async function call<T>(method: string, ...args: unknown[]): Promise<T> {
  const response = await fetch("/api/rpc", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ method, args }),
    credentials: "same-origin",
  });

  if (response.status === 401) {
    if (typeof window !== "undefined") {
      window.location.replace("/login");
    }
    throw new Error("Accès verrouillé. Saisissez le mot de passe.");
  }

  const payload = (await response.json().catch(() => ({}))) as {
    result?: T;
    error?: string;
  };

  if (!response.ok) {
    throw new Error(payload.error ?? "Action impossible.");
  }

  return payload.result as T;
}

async function fileToBase64(file: File) {
  if (file.size > MAX_ATTACHMENT_BYTES) {
    throw new Error("Le fichier dépasse la limite de 12 Mo.");
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(
      ...bytes.subarray(index, index + chunkSize),
    );
  }
  return btoa(binary);
}

export const repository: Repository = {
  listWorkspaces(): Promise<WorkspaceSummary[]> {
    return call("listWorkspaces");
  },

  getSnapshot(slug: string): Promise<WorkspaceSnapshot> {
    return call("getSnapshot", slug);
  },

  getTaskThreads(taskId: ID): Promise<TaskThreads> {
    return call("getTaskThreads", taskId);
  },

  createWorkspace(input: CreateWorkspaceInput): Promise<Workspace> {
    return call("createWorkspace", input);
  },

  updateWorkspace(
    workspaceId: ID,
    patch: Partial<Pick<Workspace, "name" | "logoColor" | "plan">>,
  ): Promise<void> {
    return call("updateWorkspace", workspaceId, patch);
  },

  createProject(input: CreateProjectInput): Promise<Project> {
    return call("createProject", input);
  },

  updateProject(
    projectId: ID,
    patch: Parameters<Repository["updateProject"]>[1],
  ): Promise<void> {
    return call("updateProject", projectId, patch);
  },

  archiveProject(projectId: ID): Promise<void> {
    return call("archiveProject", projectId);
  },

  deleteProject(projectId: ID): Promise<void> {
    return call("deleteProject", projectId);
  },

  createTask(input: CreateTaskInput): Promise<Task> {
    return call("createTask", input);
  },

  updateTask(input: UpdateTaskInput): Promise<void> {
    return call("updateTask", input);
  },

  deleteTask(taskId: ID): Promise<void> {
    return call("deleteTask", taskId);
  },

  addComment(taskId: ID, body: string): Promise<Comment> {
    return call("addComment", taskId, body);
  },

  deleteComment(commentId: ID): Promise<void> {
    return call("deleteComment", commentId);
  },

  async addAttachment(taskId: ID, file: File): Promise<Attachment> {
    const data = await fileToBase64(file);
    return call("addAttachment", taskId, {
      name: file.name,
      mimeType: file.type || "application/octet-stream",
      size: file.size,
      data,
    });
  },

  deleteAttachment(attachmentId: ID): Promise<void> {
    return call("deleteAttachment", attachmentId);
  },

  markNotificationsRead(ids: ID[]): Promise<void> {
    return call("markNotificationsRead", ids);
  },

  markAllNotificationsRead(): Promise<void> {
    return call("markAllNotificationsRead");
  },

  updateAccount(
    patch: Partial<Pick<Member, "name" | "title" | "avatarColor">>,
  ): Promise<void> {
    return call("updateAccount", patch);
  },

  addMember(workspaceId: ID, input: AddMemberInput): Promise<Member> {
    return call("addMember", workspaceId, input);
  },

  updateMemberRole(workspaceId: ID, userId: ID, role: Role): Promise<void> {
    return call("updateMemberRole", workspaceId, userId, role);
  },

  removeMember(workspaceId: ID, userId: ID): Promise<void> {
    return call("removeMember", workspaceId, userId);
  },

  listFriends(): Promise<FriendsOverview> {
    return call("listFriends");
  },

  searchUsers(query: string): Promise<UserSearchResult[]> {
    return call("searchUsers", query);
  },

  sendFriendRequest(target: { userId?: ID; email?: string }): Promise<void> {
    return call("sendFriendRequest", target);
  },

  acceptFriendRequest(friendshipId: ID): Promise<void> {
    return call("acceptFriendRequest", friendshipId);
  },

  declineFriendRequest(friendshipId: ID): Promise<void> {
    return call("declineFriendRequest", friendshipId);
  },

  removeFriend(friendshipId: ID): Promise<void> {
    return call("removeFriend", friendshipId);
  },

  inviteFriendToProject(projectId: ID, userId: ID): Promise<void> {
    return call("inviteFriendToProject", projectId, userId);
  },

  updateLabel(
    labelId: ID,
    patch: Partial<Pick<Label, "name" | "color">>,
  ): Promise<void> {
    return call("updateLabel", labelId, patch);
  },

  createLabel(
    workspaceId: ID,
    name: string,
    color: string,
  ): Promise<Label> {
    return call("createLabel", workspaceId, name, color);
  },
};
