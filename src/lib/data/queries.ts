"use client";

import { useCallback } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { repository } from "@/lib/data/repository";
import type {
  CreateProjectInput,
  CreateTaskInput,
  CreateWorkspaceInput,
  ID,
  Label,
  Member,
  Role,
  UpdateTaskInput,
  WorkspaceSnapshot,
} from "@/lib/types";

export const workspaceKeys = {
  list: ["workspaces"] as const,
  all: ["workspace"] as const,
  detail: (slug: string) => ["workspace", slug] as const,
};

export const friendKeys = {
  all: ["friends"] as const,
  search: (query: string) => ["friends", "search", query] as const,
};

export const taskThreadKeys = {
  all: ["taskThreads"] as const,
  detail: (taskId: string) => ["taskThreads", taskId] as const,
};

export function useWorkspacesQuery() {
  return useQuery({
    queryKey: workspaceKeys.list,
    queryFn: () => repository.listWorkspaces(),
    staleTime: 30_000,
    refetchInterval: 30_000,
  });
}

export function useWorkspaceQuery(slug: string) {
  return useQuery({
    queryKey: workspaceKeys.detail(slug),
    queryFn: () => repository.getSnapshot(slug),
    staleTime: 8_000,
    // Les changements arrivent par le flux d'événements ; ce rafraîchissement
    // n'est qu'un filet de sécurité si le flux est coupé.
    refetchInterval: 60_000,
    retry: 1,
  });
}

export function useTaskThreadsQuery(taskId: string | null) {
  return useQuery({
    queryKey: taskThreadKeys.detail(taskId ?? ""),
    queryFn: () => repository.getTaskThreads(taskId as string),
    enabled: Boolean(taskId),
    staleTime: 10_000,
  });
}

function useInvalidateWorkspace() {
  const queryClient = useQueryClient();
  return useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: workspaceKeys.all }),
      queryClient.invalidateQueries({ queryKey: workspaceKeys.list }),
      // Commentaires et pièces jointes vivent hors du snapshot : ils doivent
      // être rafraîchis séparément après chaque mutation.
      queryClient.invalidateQueries({ queryKey: taskThreadKeys.all }),
    ]);
  }, [queryClient]);
}

export function useCreateWorkspace() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateWorkspaceInput) => repository.createWorkspace(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: workspaceKeys.list });
    },
  });
}

export function useUpdateWorkspace() {
  const invalidate = useInvalidateWorkspace();
  return useMutation({
    mutationFn: ({
      workspaceId,
      patch,
    }: {
      workspaceId: ID;
      patch: { name?: string; logoColor?: string; plan?: "Free" | "Pro" | "Business" };
    }) => repository.updateWorkspace(workspaceId, patch),
    onSuccess: invalidate,
  });
}

export function useCreateProject() {
  const invalidate = useInvalidateWorkspace();
  return useMutation({
    mutationFn: (input: CreateProjectInput) => repository.createProject(input),
    onSuccess: invalidate,
  });
}

export function useUpdateProject() {
  const invalidate = useInvalidateWorkspace();
  return useMutation({
    mutationFn: ({
      projectId,
      patch,
    }: {
      projectId: ID;
      patch: Parameters<typeof repository.updateProject>[1];
    }) => repository.updateProject(projectId, patch),
    onSuccess: invalidate,
  });
}

export function useArchiveProject() {
  const invalidate = useInvalidateWorkspace();
  return useMutation({
    mutationFn: (projectId: ID) => repository.archiveProject(projectId),
    onSuccess: invalidate,
  });
}

export function useDeleteProject() {
  const invalidate = useInvalidateWorkspace();
  return useMutation({
    mutationFn: (projectId: ID) => repository.deleteProject(projectId),
    onSuccess: invalidate,
  });
}

export function useCreateTask() {
  const invalidate = useInvalidateWorkspace();
  return useMutation({
    mutationFn: (input: CreateTaskInput) => repository.createTask(input),
    onSuccess: invalidate,
  });
}

export function useUpdateTask() {
  const invalidate = useInvalidateWorkspace();
  return useMutation({
    mutationFn: (input: UpdateTaskInput) => repository.updateTask(input),
    onSuccess: invalidate,
  });
}

export function useMoveTask() {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateWorkspace();

  return useMutation({
    mutationFn: (input: UpdateTaskInput) => repository.updateTask(input),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: workspaceKeys.all });
      const previous = queryClient.getQueriesData<WorkspaceSnapshot>({
        queryKey: workspaceKeys.all,
      });

      queryClient.setQueriesData<WorkspaceSnapshot>(
        { queryKey: workspaceKeys.all },
        (snapshot) => {
          if (!snapshot) return snapshot;
          const task = snapshot.tasks.find((item) => item.id === input.taskId);
          if (!task) return snapshot;
          const targetStatus = snapshot.statuses.find(
            (status) => status.id === (input.statusId ?? task.statusId),
          );
          return {
            ...snapshot,
            tasks: snapshot.tasks.map((item) =>
              item.id === input.taskId
                ? {
                    ...item,
                    statusId: input.statusId ?? item.statusId,
                    position: input.position ?? item.position,
                    completedAt:
                      targetStatus?.category === "completed"
                        ? new Date().toISOString()
                        : null,
                    updatedAt: new Date().toISOString(),
                  }
                : item,
            ),
          };
        },
      );

      return { previous };
    },
    onError: (_error, _variables, context) => {
      context?.previous.forEach(([key, data]) => {
        queryClient.setQueryData(key, data);
      });
    },
    onSettled: () => {
      void invalidate();
    },
  });
}

export function useDeleteTask() {
  const invalidate = useInvalidateWorkspace();
  return useMutation({
    mutationFn: (taskId: ID) => repository.deleteTask(taskId),
    onSuccess: invalidate,
  });
}

export function useAddComment() {
  const invalidate = useInvalidateWorkspace();
  return useMutation({
    mutationFn: ({ taskId, body }: { taskId: ID; body: string }) =>
      repository.addComment(taskId, body),
    onSuccess: invalidate,
  });
}

export function useDeleteComment() {
  const invalidate = useInvalidateWorkspace();
  return useMutation({
    mutationFn: (commentId: ID) => repository.deleteComment(commentId),
    onSuccess: invalidate,
  });
}

export function useAddAttachment() {
  const invalidate = useInvalidateWorkspace();
  return useMutation({
    mutationFn: ({ taskId, file }: { taskId: ID; file: File }) =>
      repository.addAttachment(taskId, file),
    onSuccess: invalidate,
  });
}

export function useDeleteAttachment() {
  const invalidate = useInvalidateWorkspace();
  return useMutation({
    mutationFn: (attachmentId: ID) => repository.deleteAttachment(attachmentId),
    onSuccess: invalidate,
  });
}

export function useMarkNotificationsRead() {
  const invalidate = useInvalidateWorkspace();
  return useMutation({
    mutationFn: (ids: ID[]) => repository.markNotificationsRead(ids),
    onSuccess: invalidate,
  });
}

export function useMarkAllNotificationsRead() {
  const invalidate = useInvalidateWorkspace();
  return useMutation({
    mutationFn: () => repository.markAllNotificationsRead(),
    onSuccess: invalidate,
  });
}

export function useUpdateAccount() {
  const invalidate = useInvalidateWorkspace();
  return useMutation({
    mutationFn: (
      patch: Partial<Pick<Member, "name" | "title" | "avatarColor">>,
    ) => repository.updateAccount(patch),
    onSuccess: invalidate,
  });
}

export function useAddMember() {
  const invalidate = useInvalidateWorkspace();
  return useMutation({
    mutationFn: ({
      workspaceId,
      username,
      role,
    }: {
      workspaceId: ID;
      username: string;
      role: Role;
    }) => repository.addMember(workspaceId, { username, role }),
    onSuccess: invalidate,
  });
}

export function useUpdateMemberRole() {
  const invalidate = useInvalidateWorkspace();
  return useMutation({
    mutationFn: ({
      workspaceId,
      userId,
      role,
    }: {
      workspaceId: ID;
      userId: ID;
      role: Role;
    }) => repository.updateMemberRole(workspaceId, userId, role),
    onSuccess: invalidate,
  });
}

export function useRemoveMember() {
  const invalidate = useInvalidateWorkspace();
  return useMutation({
    mutationFn: ({
      workspaceId,
      userId,
    }: {
      workspaceId: ID;
      userId: ID;
    }) => repository.removeMember(workspaceId, userId),
    onSuccess: invalidate,
  });
}

export function useUpdateLabel() {
  const invalidate = useInvalidateWorkspace();
  return useMutation({
    mutationFn: ({
      labelId,
      patch,
    }: {
      labelId: ID;
      patch: Partial<Pick<Label, "name" | "color">>;
    }) => repository.updateLabel(labelId, patch),
    onSuccess: invalidate,
  });
}

export function useCreateLabel() {
  const invalidate = useInvalidateWorkspace();
  return useMutation({
    mutationFn: ({
      workspaceId,
      name,
      color,
    }: {
      workspaceId: ID;
      name: string;
      color: string;
    }) => repository.createLabel(workspaceId, name, color),
    onSuccess: invalidate,
  });
}

function useInvalidateFriends() {
  const queryClient = useQueryClient();
  return useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: friendKeys.all });
  }, [queryClient]);
}

export function useFriendsQuery() {
  return useQuery({
    queryKey: friendKeys.all,
    queryFn: () => repository.listFriends(),
    staleTime: 20_000,
    refetchInterval: 60_000,
  });
}

export function useUserSearchQuery(query: string) {
  return useQuery({
    queryKey: friendKeys.search(query),
    queryFn: () => repository.searchUsers(query),
    enabled: query.trim().length >= 2,
    staleTime: 10_000,
  });
}

export function useSendFriendRequest() {
  const invalidate = useInvalidateFriends();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (target: { userId?: ID; email?: string }) =>
      repository.sendFriendRequest(target),
    onSuccess: async () => {
      await Promise.all([
        invalidate(),
        queryClient.invalidateQueries({ queryKey: ["friends", "search"] }),
      ]);
    },
  });
}

export function useAcceptFriendRequest() {
  const invalidate = useInvalidateFriends();
  return useMutation({
    mutationFn: (friendshipId: ID) =>
      repository.acceptFriendRequest(friendshipId),
    onSuccess: invalidate,
  });
}

export function useDeclineFriendRequest() {
  const invalidate = useInvalidateFriends();
  return useMutation({
    mutationFn: (friendshipId: ID) =>
      repository.declineFriendRequest(friendshipId),
    onSuccess: invalidate,
  });
}

export function useRemoveFriend() {
  const invalidate = useInvalidateFriends();
  const invalidateWorkspace = useInvalidateWorkspace();
  return useMutation({
    mutationFn: (friendshipId: ID) => repository.removeFriend(friendshipId),
    onSuccess: async () => {
      await Promise.all([invalidate(), invalidateWorkspace()]);
    },
  });
}

export function useInviteFriendToProject() {
  const invalidate = useInvalidateWorkspace();
  return useMutation({
    mutationFn: ({
      projectId,
      userId,
    }: {
      projectId: ID;
      userId: ID;
    }) => repository.inviteFriendToProject(projectId, userId),
    onSuccess: invalidate,
  });
}


