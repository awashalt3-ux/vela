import { addAttachmentData, serverRepository } from "@/lib/server/repo";
import { ApiError, errorResponse } from "@/lib/server/errors";
import { assertSameOrigin, isJsonRequest } from "@/lib/server/http";
import type { Role } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** 12 MB decoded + base64 overhead (~4/3) + JSON envelope. */
const MAX_BODY_BYTES = 18 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);

    if (!isJsonRequest(request)) {
      throw new ApiError(415, "Type de contenu non pris en charge.");
    }

    const contentLength = Number(request.headers.get("content-length") ?? 0);
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      throw new ApiError(413, "La requête est trop volumineuse.");
    }

    const body = (await request.json()) as {
      method?: unknown;
      args?: unknown;
    };

    if (typeof body !== "object" || body === null) {
      throw new ApiError(400, "Requête invalide.");
    }
    if (typeof body.method !== "string") {
      throw new ApiError(400, "Action invalide.");
    }
    if (body.args !== undefined && !Array.isArray(body.args)) {
      throw new ApiError(400, "Arguments invalides.");
    }

    const method = body.method;
    const args: unknown[] = Array.isArray(body.args) ? body.args : [];
    if (args.length > 20) {
      throw new ApiError(400, "Trop d'arguments.");
    }

    let result: unknown;
    switch (method) {
      case "listWorkspaces":
        result = await serverRepository.listWorkspaces();
        break;
      case "getSnapshot":
        result = await serverRepository.getSnapshot(String(args[0] ?? ""));
        break;
      case "createWorkspace":
        result = await serverRepository.createWorkspace(args[0] as never);
        break;
      case "updateWorkspace":
        result = await serverRepository.updateWorkspace(
          String(args[0] ?? ""),
          args[1] as never,
        );
        break;
      case "createProject":
        result = await serverRepository.createProject(args[0] as never);
        break;
      case "updateProject":
        result = await serverRepository.updateProject(
          String(args[0] ?? ""),
          args[1] as never,
        );
        break;
      case "archiveProject":
        result = await serverRepository.archiveProject(String(args[0] ?? ""));
        break;
      case "deleteProject":
        result = await serverRepository.deleteProject(String(args[0] ?? ""));
        break;
      case "createTask":
        result = await serverRepository.createTask(args[0] as never);
        break;
      case "updateTask":
        result = await serverRepository.updateTask(args[0] as never);
        break;
      case "deleteTask":
        result = await serverRepository.deleteTask(String(args[0] ?? ""));
        break;
      case "addComment":
        result = await serverRepository.addComment(
          String(args[0] ?? ""),
          String(args[1] ?? ""),
        );
        break;
      case "deleteComment":
        result = await serverRepository.deleteComment(String(args[0] ?? ""));
        break;
      case "addAttachment": {
        const taskId = String(args[0] ?? "");
        const file = args[1];
        if (typeof file !== "object" || file === null || Array.isArray(file)) {
          throw new ApiError(400, "Fichier invalide.");
        }
        const record = file as {
          name?: unknown;
          mimeType?: unknown;
          data?: unknown;
        };
        const data =
          typeof record.data === "string"
            ? Buffer.from(record.data, "base64")
            : Buffer.alloc(0);
        result = await addAttachmentData(taskId, {
          name: typeof record.name === "string" ? record.name : "fichier",
          mimeType:
            typeof record.mimeType === "string"
              ? record.mimeType
              : "application/octet-stream",
          size: data.length,
          data: new Uint8Array(data),
        });
        break;
      }
      case "deleteAttachment":
        result = await serverRepository.deleteAttachment(String(args[0] ?? ""));
        break;
      case "markNotificationsRead":
        result = await serverRepository.markNotificationsRead(
          Array.isArray(args[0]) ? (args[0] as string[]) : [],
        );
        break;
      case "markAllNotificationsRead":
        result = await serverRepository.markAllNotificationsRead();
        break;
      case "updateMemberRole":
        result = await serverRepository.updateMemberRole(
          String(args[0] ?? ""),
          String(args[1] ?? ""),
          String(args[2] ?? "member") as Role,
        );
        break;
      case "inviteMembers":
        result = await serverRepository.inviteMembers(
          String(args[0] ?? ""),
          args[1] as never,
        );
        break;
      case "listFriends":
        result = await serverRepository.listFriends();
        break;
      case "searchUsers":
        result = await serverRepository.searchUsers(String(args[0] ?? ""));
        break;
      case "sendFriendRequest":
        result = await serverRepository.sendFriendRequest(args[0] as never);
        break;
      case "acceptFriendRequest":
        result = await serverRepository.acceptFriendRequest(
          String(args[0] ?? ""),
        );
        break;
      case "declineFriendRequest":
        result = await serverRepository.declineFriendRequest(
          String(args[0] ?? ""),
        );
        break;
      case "removeFriend":
        result = await serverRepository.removeFriend(String(args[0] ?? ""));
        break;
      case "inviteFriendToProject":
        result = await serverRepository.inviteFriendToProject(
          String(args[0] ?? ""),
          String(args[1] ?? ""),
        );
        break;
      case "createTeamAccount":
        result = await serverRepository.createTeamAccount(
          String(args[0] ?? ""),
          args[1] as never,
        );
        break;
      case "updateTeamAccountPassword":
        result = await serverRepository.updateTeamAccountPassword(
          String(args[0] ?? ""),
          String(args[1] ?? ""),
        );
        break;
      case "updateLabel":
        result = await serverRepository.updateLabel(
          String(args[0] ?? ""),
          args[1] as never,
        );
        break;
      case "createLabel":
        result = await serverRepository.createLabel(
          String(args[0] ?? ""),
          String(args[1] ?? ""),
          String(args[2] ?? "#6366f1"),
        );
        break;
      default:
        throw new ApiError(400, "Action inconnue.");
    }

    return Response.json(
      { result: result ?? null },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
