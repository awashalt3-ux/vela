"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { LogoMark, Wordmark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function UnlockScreen() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (!password) {
      setError("Saisissez le mot de passe de l'espace.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/gate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        throw new Error(payload.error ?? "Mot de passe incorrect.");
      }

      router.replace("/");
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Une erreur est survenue.",
      );
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-svh items-center justify-center overflow-hidden bg-surface px-5 py-12">
      <div className="pointer-events-none absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_center,black_10%,transparent_65%)]" />
      <div className="pointer-events-none absolute left-1/2 top-0 h-[360px] w-[620px] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />

      <div className="relative w-full max-w-[400px] animate-page-in">
        <div className="mb-5 flex justify-center">
          <Wordmark markSize={28} />
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 shadow-dialog sm:p-7">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-md border border-border bg-surface text-primary">
              <Lock className="size-3.5" />
            </span>
            <span className="text-[10.5px] font-medium uppercase tracking-[0.08em] text-subtle">
              Accès protégé
            </span>
          </div>

          <h1 className="mt-4 text-[23px] font-semibold leading-tight tracking-[-0.035em] text-foreground">
            Entrez dans l&apos;espace
          </h1>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">
            Tout le monde partage le même espace de travail. Un seul mot de
            passe suffit pour y accéder.
          </p>

          {error ? (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-[11px] leading-relaxed text-danger-text">
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
              {error}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="mt-5 space-y-3">
            <div>
              <Label htmlFor="access-password">Mot de passe</Label>
              <div className="relative mt-1">
                <Lock className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-subtle" />
                <Input
                  id="access-password"
                  autoFocus
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Mot de passe de l'espace"
                  autoComplete="current-password"
                  className="h-9 pl-8 pr-9"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-1 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded text-subtle transition hover:bg-surface-hover hover:text-foreground"
                  aria-label={
                    showPassword
                      ? "Masquer le mot de passe"
                      : "Afficher le mot de passe"
                  }
                >
                  {showPassword ? (
                    <EyeOff className="size-3.5" />
                  ) : (
                    <Eye className="size-3.5" />
                  )}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              className="h-9 w-full"
              disabled={loading || !password}
            >
              {loading ? <Loader2 className="size-4 animate-spin" /> : null}
              Entrer
              {!loading ? <ArrowRight className="size-3.5" /> : null}
            </Button>
          </form>

          <div className="mt-5 flex items-start gap-2 border-t border-border pt-3 text-[10.5px] leading-relaxed text-subtle">
            <ShieldCheck className="mt-0.5 size-3 shrink-0" />
            Une fois déverrouillé, vous pourrez créer et changer de profil pour
            vos tâches.
          </div>
        </div>

        <div className="mt-5 flex items-center justify-center gap-1.5 text-[10px] text-subtle">
          <LogoMark size={14} />
          Vela · espace partagé
        </div>
      </div>
    </div>
  );
}
