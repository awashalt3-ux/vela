"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Loader2, LogOut, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useCreateWorkspace } from "@/lib/data/queries";
import { Wordmark } from "@/components/brand/logo";
import { WorkspaceGlyph } from "@/components/common/workspace-glyph";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function OnboardingScreen() {
  const router = useRouter();
  const createWorkspace = useCreateWorkspace();
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (name.trim().length < 2 || loading) return;
    setLoading(true);
    try {
      const workspace = await createWorkspace.mutateAsync({
        name: name.trim(),
      });
      toast.success("Votre espace est prêt", {
        description: "Créez votre premier projet pour démarrer.",
      });
      router.replace(`/w/${workspace.slug}`);
    } catch {
      setLoading(false);
    }
  }

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  }

  return (
    <div className="relative flex min-h-svh flex-col items-center justify-center overflow-hidden bg-surface px-5 py-12">
      <div className="pointer-events-none absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_center,black_15%,transparent_70%)]" />
      <div className="pointer-events-none absolute left-1/2 top-0 h-[360px] w-[600px] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />

      <div className="relative mb-6">
        <Wordmark markSize={28} />
      </div>

      <div className="relative w-full max-w-[440px] rounded-2xl border border-border bg-card p-6 shadow-dialog sm:p-7">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2 py-0.5 text-[9.5px] font-medium text-primary">
          <Sparkles className="size-3" />
          UN DERNIER PAS
        </span>
        <h1 className="mt-3 text-[22px] font-semibold tracking-[-0.03em]">
          Créez votre espace de travail
        </h1>
        <p className="mt-1.5 text-[12px] leading-relaxed text-muted-foreground">
          Tout commence ici : projets, équipe et rituels réunis dans un espace
          qui vous ressemble.
        </p>

        <form onSubmit={handleSubmit} className="mt-5">
          <Label htmlFor="onboarding-name">Nom de l&apos;espace</Label>
          <div className="mt-1.5 flex items-center gap-2">
            <WorkspaceGlyph name={name || "V"} color="#5b5bd6" size={38} />
            <Input
              id="onboarding-name"
              autoFocus
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ex. Atelier Horizon"
              className="h-9 text-[13px]"
            />
          </div>

          <div className="mt-4 space-y-2">
            {[
              "Un Kanban fluide et des vues liste & calendrier",
              "Des rôles clairs pour toute votre équipe",
              "Des statuts et libellés prêts à l'emploi",
            ].map((item) => (
              <div
                key={item}
                className="flex items-start gap-2 text-[11px] leading-relaxed text-muted-foreground"
              >
                <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-success-soft">
                  <Check
                    className="size-2.5 text-success-text"
                    strokeWidth={3}
                  />
                </span>
                {item}
              </div>
            ))}
          </div>

          <Button
            type="submit"
            className="mt-5 h-9 w-full"
            disabled={name.trim().length < 2 || loading}
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : null}
            Créer mon espace
            {!loading ? <ArrowRight className="size-3.5" /> : null}
          </Button>
        </form>

        <div className="mt-5 flex items-center justify-between border-t border-border pt-3">
          <span className="text-[10px] text-subtle">
            Votre espace sera prêt immédiatement.
          </span>
          <button
            onClick={signOut}
            className="flex items-center gap-1 text-[10px] font-medium text-subtle transition hover:text-foreground"
          >
            <LogOut className="size-3" />
            Se déconnecter
          </button>
        </div>
      </div>
    </div>
  );
}
