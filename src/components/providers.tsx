"use client";

import { useState, type ReactNode } from "react";
import {
  MutationCache,
  QueryClient,
  QueryClientProvider,
} from "@tanstack/react-query";
import { Toaster, toast } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { ThemeBackdrop } from "@/components/theme/theme-backdrop";
import { ThemeManagerDialog } from "@/components/theme/theme-manager";

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            refetchOnWindowFocus: true,
          },
          mutations: {
            retry: 0,
          },
        },
        mutationCache: new MutationCache({
          onError: (error) => {
            toast.error("Action impossible", {
              description:
                error instanceof Error
                  ? error.message
                  : "Une erreur inattendue est survenue.",
            });
          },
        }),
      }),
  );

  return (
    <ThemeProvider>
      <ThemeBackdrop />
      <QueryClientProvider client={queryClient}>
        <TooltipProvider delayDuration={300} skipDelayDuration={120}>
          {children}
        </TooltipProvider>
        <ThemeManagerDialog />
        <Toaster
          position="bottom-right"
          offset={20}
          gap={8}
          duration={3800}
          toastOptions={{
            classNames: {
              toast:
                "!rounded-xl !border !border-border !bg-card !text-card-foreground !shadow-pop !py-3 !px-3.5 !gap-2.5",
              title: "!text-[13px] !font-medium !text-foreground",
              description:
                "!text-[12px] !text-muted-foreground !leading-relaxed",
              icon: "!size-4",
              closeButton:
                "!border-border !bg-card !text-muted-foreground hover:!text-foreground",
            },
          }}
        />
      </QueryClientProvider>
    </ThemeProvider>
  );
}
