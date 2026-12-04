import { addAttachmentData, serverRepository } from "@/lib/server/repo";
import { ApiError } from "@/lib/server/errors";
import type { Repository } from "@/lib/types";

type Handler = (args: unknown[]) => Promise<unknown>;

const str = (value: unknown) => (typeof value === "string" ? value : "");

/**
 * Table de correspondance entre l'API RPC et le dépôt.
 *
 * `satisfies` garantit qu'aucune méthode de `Repository` n'est oubliée : en
 * ajouter une sans l'exposer ici casse la compilation, au lieu d'échouer à
 * l'exécution sur « Action inconnue ».
 */
export const handlers = {
  listWorkspaces: () => serverRepository.listWorkspaces(),
  getSnapshot: ([slug]) => serverRepository.getSnapshot(str(slug)),
  getTaskThreads: ([taskId]) => serverRepository.getTaskThreads(str(taskId)),
  createWorkspace: ([input]) => serverRepository.createWorkspace(input as never),
  updateWorkspace: ([workspaceId, patch]) =>
    serverRepository.updateWorkspace(str(workspaceId), patch as never),
  createProject: ([input]) => serverRepository.createProject(input as never),
  updateProject: ([projectId, patch]) =>
    serverRepository.updateProject(str(projectId), patch as never),
  archiveProject: ([projectId]) =>
    serverRepository.archiveProject(str(projectId)),
  deleteProject: ([projectId]) => serverRepository.deleteProject(str(projectId)),
  createTask: ([input]) => serverRepository.createTask(input as never),
  updateTask: ([input]) => serverRepository.updateTask(input as never),
  deleteTask: ([taskId]) => serverRepository.deleteTask(str(taskId)),
  addComment: ([taskId, body]) =>
    serverRepository.addComment(str(taskId), str(body)),
  deleteComment: ([commentId]) =>
    serverRepository.deleteComment(str(commentId)),
  addAttachment: ([taskId, file]) => {
    if (typeof file !== "object" || file === null || Array.isArray(file)) {
      throw new ApiError(400, "Fichier invalide.");
    }
    const record = file as {
      name?: unknown;
      mimeType?: unknown;
      data?: unknown;
    };
    if (typeof record.data !== "string") {
      throw new ApiError(400, "Fichier invalide.");
    }
    const data = Buffer.from(record.data, "base64");
    if (!data.length) throw new ApiError(400, "Le fichier est vide.");
    return addAttachmentData(str(taskId), {
      name: typeof record.name === "string" ? record.name : "fichier",
      mimeType:
        typeof record.mimeType === "string"
          ? record.mimeType
          : "application/octet-stream",
      size: data.length,
      data: new Uint8Array(data),
    });
  },
  deleteAttachment: ([attachmentId]) =>
    serverRepository.deleteAttachment(str(attachmentId)),
  markNotificationsRead: ([ids]) =>
    serverRepository.markNotificationsRead(Array.isArray(ids) ? (ids as string[]) : []),
  markAllNotificationsRead: () => serverRepository.markAllNotificationsRead(),
  updateAccount: ([patch]) => serverRepository.updateAccount(patch as never),
  addMember: ([workspaceId, input]) =>
    serverRepository.addMember(str(workspaceId), input as never),
  updateMemberRole: ([workspaceId, userId, role]) =>
    serverRepository.updateMemberRole(str(workspaceId), str(userId), role as never),
  removeMember: ([workspaceId, userId]) =>
    serverRepository.removeMember(str(workspaceId), str(userId)),
  listFriends: () => serverRepository.listFriends(),
  searchUsers: ([query]) => serverRepository.searchUsers(str(query)),
  sendFriendRequest: ([target]) =>
    serverRepository.sendFriendRequest(target as never),
  acceptFriendRequest: ([friendshipId]) =>
    serverRepository.acceptFriendRequest(str(friendshipId)),
  declineFriendRequest: ([friendshipId]) =>
    serverRepository.declineFriendRequest(str(friendshipId)),
  removeFriend: ([friendshipId]) =>
    serverRepository.removeFriend(str(friendshipId)),
  inviteFriendToProject: ([projectId, userId]) =>
    serverRepository.inviteFriendToProject(str(projectId), str(userId)),
  updateLabel: ([labelId, patch]) =>
    serverRepository.updateLabel(str(labelId), patch as never),
  createLabel: ([workspaceId, name, color]) =>
    serverRepository.createLabel(str(workspaceId), str(name), str(color)),
} satisfies { [K in keyof Repository]: Handler };

export type RpcMethod = keyof typeof handlers;

/**
 * Actions qui modifient les données : elles réveillent les autres clients.
 * Les méthodes absentes de cette liste ne sont que des lectures.
 */
const MUTATING_METHODS = new Set<RpcMethod>([
  "createWorkspace",
  "updateWorkspace",
  "createProject",
  "updateProject",
  "archiveProject",
  "deleteProject",
  "createTask",
  "updateTask",
  "deleteTask",
  "addComment",
  "deleteComment",
  "addAttachment",
  "deleteAttachment",
  "markNotificationsRead",
  "markAllNotificationsRead",
  "sendFriendRequest",
  "acceptFriendRequest",
  "declineFriendRequest",
  "removeFriend",
  "inviteFriendToProject",
  "updateLabel",
  "updateAccount",
  "addMember",
  "updateMemberRole",
  "removeMember",
  "createLabel",
]);

export function isRpcMethod(method: string): method is RpcMethod {
  return Object.hasOwn(handlers, method);
}

export function mutates(method: RpcMethod) {
  return MUTATING_METHODS.has(method);
}
