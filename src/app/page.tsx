"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { LogoMark } from "@/components/brand/logo";
import { repository } from "@/lib/data/repository";

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;

    async function resolveWorkspace() {
      try {
        const workspaces = await repository.listWorkspaces();
        if (cancelled) return;
        if (workspaces.length > 0) {
          router.replace(`/w/${workspaces[0].slug}`);
        } else {
          router.replace("/onboarding");
        }
      } catch {
        if (!cancelled) router.replace("/login");
      }
    }

    void resolveWorkspace();
    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <div className="relative flex min-h-svh items-center justify-center overflow-hidden bg-surface">
      <div className="pointer-events-none absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_center,black_10%,transparent_65%)]" />
      <div className="relative flex flex-col items-center">
        <div className="animate-pop">
          <LogoMark size={42} />
        </div>
        <div className="mt-5 h-[3px] w-24 overflow-hidden rounded-full bg-surface-strong">
          <div className="h-full w-1/2 animate-[vela-pulse-dot_1.4s_ease-in-out_infinite] rounded-full bg-primary/60" />
        </div>
        <p className="mt-4 text-[12px] text-subtle">
          Ouverture de votre espace de travail…
        </p>
      </div>
    </div>
  );
}
