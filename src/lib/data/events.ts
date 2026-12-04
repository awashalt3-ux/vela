"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { workspaceKeys } from "@/lib/data/queries";

/**
 * Abonne l'onglet au flux de modifications du serveur (`/api/events`).
 *
 * Le rafraîchissement périodique du snapshot reste en filet de sécurité, mais
 * espacé : c'est cet événement qui rend les changements des autres profils
 * visibles immédiatement, sans que chaque onglet interroge la base en continu.
 */
export function useWorkspaceEvents() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const source = new EventSource("/api/events");

    source.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as { version?: unknown };
        if (typeof payload.version !== "number") return;
      } catch {
        return;
      }
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.all });
    };

    return () => source.close();
  }, [queryClient]);
}
