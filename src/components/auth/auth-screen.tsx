"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, UserRound } from "lucide-react";
import { LogoMark, Wordmark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Mode = "login" | "register";

export function AuthScreen() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [identifier, setIdentifier] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    const payload =
      mode === "login"
        ? { action: "login", identifier, password }
        : {
            action: "register",
            email,
            username,
            password,
            fullName: fullName || username,
          };

    try {
      const response = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = (await response.json().catch(() => ({}))) as {
        error?: string;
        /** Présent seulement quand `VELA_DEBUG=1` côté serveur. */
        detail?: string;
      };
      if (!response.ok) {
        throw new Error(
          result.detail
            ? `${result.error ?? "Action impossible."} (${result.detail})`
            : (result.error ?? "Action impossible."),
        );
      }

      router.replace("/");
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Une erreur est survenue.",
      );
      setLoading(false);
    }
  }

  const isLogin = mode === "login";

  return (
    <div className="relative flex min-h-svh items-center justify-center overflow-hidden bg-surface px-5 py-12">
      <div className="pointer-events-none absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_at_center,black_10%,transparent_65%)]" />
      <div className="pointer-events-none absolute left-1/2 top-0 h-[360px] w-[620px] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />

      <div className="relative w-full max-w-[420px] animate-page-in">
        <div className="mb-5 flex justify-center">
          <Wordmark markSize={28} />
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 shadow-dialog sm:p-7">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-md border border-border bg-surface text-primary">
              <Lock className="size-3.5" />
            </span>
            <span className="text-[10.5px] font-medium uppercase tracking-[0.08em] text-subtle">
              {isLogin ? "Connexion" : "Création de compte"}
            </span>
          </div>

          <h1 className="mt-4 text-[23px] font-semibold leading-tight tracking-[-0.035em] text-foreground">
            {isLogin ? "Ravi de vous revoir" : "Créez votre compte"}
          </h1>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">
            {isLogin
              ? "Connectez-vous avec votre email ou votre pseudo. La session reste ouverte sur cet appareil."
              : "Un email, un pseudo et un mot de passe. Votre espace de travail est créé automatiquement."}
          </p>

          {error ? (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-[11px] leading-relaxed text-danger-text">
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
              {error}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="mt-5 space-y-3">
            {isLogin ? (
              <div>
                <Label htmlFor="auth-identifier">Email ou pseudo</Label>
                <div className="relative mt-1">
                  <Mail className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-subtle" />
                  <Input
                    id="auth-identifier"
                    autoFocus
                    value={identifier}
                    onChange={(event) => setIdentifier(event.target.value)}
                    placeholder="vous@exemple.com"
                    autoComplete="username"
                    className="h-9 pl-8"
                  />
                </div>
              </div>
            ) : (
              <>
                <div>
                  <Label htmlFor="auth-email">Email</Label>
                  <div className="relative mt-1">
                    <Mail className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-subtle" />
                    <Input
                      id="auth-email"
                      autoFocus
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="vous@exemple.com"
                      autoComplete="email"
                      className="h-9 pl-8"
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="auth-username">Pseudo</Label>
                  <div className="relative mt-1">
                    <UserRound className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-subtle" />
                    <Input
                      id="auth-username"
                      value={username}
                      onChange={(event) => setUsername(event.target.value)}
                      placeholder="camille"
                      autoComplete="username"
                      className="h-9 pl-8"
                    />
                  </div>
                  <p className="mt-1 text-[10px] text-subtle">
                    C&apos;est ce pseudo que les autres utiliseront pour vous
                    ajouter à leur espace.
                  </p>
                </div>
                <div>
                  <Label htmlFor="auth-fullname">Nom affiché (facultatif)</Label>
                  <Input
                    id="auth-fullname"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    placeholder="Camille Martin"
                    autoComplete="name"
                    className="mt-1 h-9"
                  />
                </div>
              </>
            )}

            <div>
              <Label htmlFor="auth-password">Mot de passe</Label>
              <div className="relative mt-1">
                <Lock className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-subtle" />
                <Input
                  id="auth-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="8 caractères minimum"
                  autoComplete={isLogin ? "current-password" : "new-password"}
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

            <Button type="submit" className="h-9 w-full" disabled={loading}>
              {loading ? <Loader2 className="size-4 animate-spin" /> : null}
              {isLogin ? "Se connecter" : "Créer mon compte"}
              {!loading ? <ArrowRight className="size-3.5" /> : null}
            </Button>
          </form>

          <button
            type="button"
            onClick={() => switchMode(isLogin ? "register" : "login")}
            className="mt-4 w-full rounded-lg border border-border bg-surface px-3 py-2 text-[11.5px] font-medium text-muted-foreground transition hover:bg-surface-hover hover:text-foreground"
          >
            {isLogin
              ? "Pas encore de compte ? En créer un"
              : "J'ai déjà un compte"}
          </button>
        </div>

        <div className="mt-5 flex items-center justify-center gap-1.5 text-[10px] text-subtle">
          <LogoMark size={14} />
          Vela · espaces de travail partagés
        </div>
      </div>
    </div>
  );
}
