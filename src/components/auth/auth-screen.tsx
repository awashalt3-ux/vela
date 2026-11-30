"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Sparkles,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { Wordmark, LogoMark } from "@/components/brand/logo";
import { UserAvatar } from "@/components/common/user-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function AuthScreen({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSignup = mode === "signup";

  useEffect(() => {
    let active = true;
    void fetch("/api/auth/session").then((response) => {
      if (active && response.ok) {
        router.replace("/");
      }
    });
    return () => {
      active = false;
    };
  }, [router]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (!email.trim() || password.length < 6) {
      setError(
        "Renseignez un email valide et un mot de passe d'au moins 6 caractères.",
      );
      return;
    }
    if (isSignup && fullName.trim().length < 2) {
      setError("Indiquez votre nom complet.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(
        isSignup ? "/api/auth/signup" : "/api/auth/login",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            isSignup
              ? {
                  fullName: fullName.trim(),
                  email: email.trim(),
                  password,
                }
              : { email: email.trim(), password },
          ),
        },
      );
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) {
        throw new Error(payload.error ?? "Une erreur est survenue.");
      }

      toast.success(isSignup ? "Bienvenue sur Vela" : "Ravi de vous revoir");
      router.replace("/");
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Une erreur est survenue.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-svh bg-card">
      <div className="flex w-full flex-col lg:w-[48%]">
        <div className="flex h-16 shrink-0 items-center justify-between px-6 lg:px-10">
          <Link
            href="/"
            className="rounded outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
          >
            <Wordmark markSize={26} />
          </Link>
          <span className="text-[10.5px] text-subtle">
            {isSignup ? "Déjà un compte ?" : "Pas encore de compte ?"}{" "}
            <Link
              href={isSignup ? "/login" : "/signup"}
              className="font-medium text-foreground transition hover:text-primary"
            >
              {isSignup ? "Se connecter" : "Créer un compte"}
            </Link>
          </span>
        </div>

        <div className="flex flex-1 items-center justify-center px-6 pb-16">
          <div className="w-full max-w-[360px] animate-page-in">
            <div className="flex items-center gap-2">
              <div className="flex size-7 items-center justify-center rounded-md border border-border bg-surface">
                {isSignup ? (
                  <Sparkles className="size-3.5 text-primary" />
                ) : (
                  <LogoMark size={18} className="rounded-[5px]" />
                )}
              </div>
              <span className="text-[10.5px] font-medium uppercase tracking-[0.08em] text-subtle">
                {isSignup ? "Nouvel espace" : "Connexion"}
              </span>
            </div>
            <h1 className="mt-4 text-[26px] font-semibold leading-tight tracking-[-0.035em] text-foreground">
              {isSignup ? "Créez votre espace" : "Ravi de vous revoir"}
            </h1>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">
              {isSignup
                ? "Centralisez vos projets et faites avancer votre équipe, sans friction."
                : "Connectez-vous pour retrouver vos projets et votre équipe."}
            </p>

            {error ? (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-danger/20 bg-danger-soft px-3 py-2 text-[11px] leading-relaxed text-danger-text">
                <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
                {error}
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="mt-5 space-y-3">
              {isSignup ? (
                <div>
                  <Label htmlFor="full-name">Nom complet</Label>
                  <div className="relative mt-1">
                    <UserRound className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-subtle" />
                    <Input
                      id="full-name"
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      placeholder="Camille Laurent"
                      autoComplete="name"
                      className="h-9 pl-8"
                    />
                  </div>
                </div>
              ) : null}
              <div>
                <Label htmlFor="email">Adresse email</Label>
                <div className="relative mt-1">
                  <Mail className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-subtle" />
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="vous@entreprise.fr"
                    autoComplete="email"
                    className="h-9 pl-8"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="password">Mot de passe</Label>
                <div className="relative mt-1">
                  <Lock className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-subtle" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder={
                      isSignup
                        ? "6 caractères minimum"
                        : "Votre mot de passe"
                    }
                    autoComplete={
                      isSignup ? "new-password" : "current-password"
                    }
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
                className="mt-1 h-9 w-full"
                disabled={loading}
              >
                {loading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : null}
                {isSignup ? "Créer mon compte" : "Se connecter"}
                {!loading ? <ArrowRight className="size-3.5" /> : null}
              </Button>
            </form>

            {isSignup ? (
              <p className="mt-3 text-center text-[10px] leading-relaxed text-subtle">
                En créant un compte, vous acceptez les conditions
                d&apos;utilisation et la politique de confidentialité de Vela.
              </p>
            ) : null}
          </div>
        </div>

        <div className="shrink-0 px-6 py-5 text-[10px] text-subtle lg:px-10">
          © 2026 Vela. Conçu pour les équipes qui livrent.
        </div>
      </div>

      <MarketingPanel />
    </div>
  );
}

function MarketingPanel() {
  return (
    <div className="relative hidden overflow-hidden bg-[#141419] lg:flex lg:w-[52%] lg:flex-col lg:justify-between">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(99,102,241,0.28),transparent_55%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,rgba(139,92,246,0.16),transparent_50%)]" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.055]"
        style={{
          backgroundImage:
            "linear-gradient(to right, white 1px, transparent 1px), linear-gradient(to bottom, white 1px, transparent 1px)",
          backgroundSize: "56px 56px",
          maskImage:
            "radial-gradient(ellipse at center, black 20%, transparent 75%)",
        }}
      />

      <div className="relative z-10 flex items-center justify-between px-10 pt-8 xl:px-14">
        <div className="flex items-center gap-2">
          <LogoMark size={24} />
          <span className="text-[14px] font-semibold tracking-[-0.04em] text-white">
            vela
          </span>
        </div>
        <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[9.5px] font-medium text-white/45">
          Gestion de projet, sans friction
        </span>
      </div>

      <div className="relative z-10 flex flex-1 flex-col justify-center px-10 py-8 xl:px-14">
        <p className="text-[9.5px] font-medium uppercase tracking-[0.16em] text-white/35">
          Conçu pour les équipes qui livrent
        </p>
        <h2 className="mt-3 max-w-[470px] text-[31px] font-semibold leading-[1.14] tracking-[-0.035em] text-white">
          Le calme, à l&apos;échelle de votre équipe.
        </h2>
        <p className="mt-3 max-w-[410px] text-[12.5px] leading-relaxed text-white/45">
          Projets, tâches et rituels réunis dans un espace qui reste rapide,
          lisible et agréable — même quand tout s&apos;accélère.
        </p>
        <ProductMock />
      </div>

      <div className="relative z-10 flex items-center justify-between px-10 pb-8 xl:px-14">
        <div className="flex items-center gap-2.5">
          <div className="flex -space-x-1.5">
            {[
              { name: "Thomas Dubois", avatarColor: "amber", status: "active" as const },
              { name: "Inès Benali", avatarColor: "rose", status: "active" as const },
              { name: "Lucas Moreau", avatarColor: "blue", status: "active" as const },
              { name: "Sofia Rossi", avatarColor: "emerald", status: "active" as const },
            ].map((member) => (
              <UserAvatar
                key={member.name}
                member={member}
                size={22}
                ring
              />
            ))}
          </div>
          <span className="text-[10.5px] text-white/40">
            Adopté par 2 000+ équipes produit
          </span>
        </div>
        <span className="text-[10px] text-white/20">vela.app</span>
      </div>
    </div>
  );
}

function ProductMock() {
  const columns = [
    {
      label: "À faire",
      color: "#3b82f6",
      cards: [
        { title: "Audit accessibilité WCAG AA", label: "Recherche", labelColor: "#14b8a6" },
        { title: "Optimiser le LCP produit", label: "Frontend", labelColor: "#3b82f6" },
      ],
    },
    {
      label: "En cours",
      color: "#e0a11b",
      cards: [
        { title: "Refonte de la page d'accueil", label: "Design", labelColor: "#8b5cf6" },
        { title: "Onboarding en 3 écrans", label: "Produit", labelColor: "#6366f1" },
      ],
    },
    {
      label: "Terminé",
      color: "#2f9e6e",
      cards: [
        { title: "Palette accessible daltoniens", label: "Marque", labelColor: "#ec4899" },
        { title: "Migration des redirections", label: "Infra", labelColor: "#64748b" },
      ],
    },
  ];

  return (
    <div className="relative mt-8">
      <div className="pointer-events-none absolute -inset-10 rounded-[40px] bg-primary/20 blur-3xl" />
      <div className="relative w-full max-w-[490px] -rotate-[1.2deg] rounded-2xl border border-white/[0.12] bg-white/[0.06] p-2 shadow-[0_50px_100px_-30px_rgba(0,0,0,0.7)] backdrop-blur-xl">
        <div className="overflow-hidden rounded-xl bg-surface">
          <div className="flex h-9 items-center gap-2 border-b border-border bg-card px-2.5">
            <span
              className="flex size-4 items-center justify-center rounded-[4px] text-white"
              style={{ backgroundColor: "#6366f1" }}
            >
              <svg width="8" height="8" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 3a9 9 0 1 0 9 9M12 3v9h9"
                  stroke="white"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span className="text-[8px] font-semibold text-foreground">
              Refonte du site web
            </span>
            <span className="rounded bg-accent px-1 py-0.5 text-[6.5px] font-medium text-subtle">
              WEB
            </span>
            <span className="ml-auto flex -space-x-1">
              {["#f59e0b", "#f43f5e", "#0ea5e9"].map((color) => (
                <span
                  key={color}
                  className="size-[13px] rounded-full ring-[1.5px] ring-card"
                  style={{
                    background: `linear-gradient(135deg, ${color}, ${color}cc)`,
                  }}
                />
              ))}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 p-2">
            {columns.map((column) => (
              <div key={column.label} className="rounded-md bg-surface p-1">
                <div className="flex items-center gap-1 px-0.5 pb-1">
                  <span
                    className="size-[4px] rounded-full"
                    style={{ backgroundColor: column.color }}
                  />
                  <span className="text-[6.5px] font-semibold text-muted-foreground">
                    {column.label}
                  </span>
                  <span className="text-[5.5px] text-subtle">2</span>
                </div>
                <div className="flex flex-col gap-1">
                  {column.cards.map((card) => (
                    <div
                      key={card.title}
                      className="rounded-[4px] border border-border bg-card p-1.5 shadow-[0_1px_1px_rgba(0,0,0,0.03)]"
                    >
                      <div className="flex items-center gap-0.5">
                        <span className="text-[5px] font-medium text-subtle">
                          WEB-{142 + column.cards.indexOf(card)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[6.5px] font-medium leading-[1.35] text-foreground">
                        {card.title}
                      </p>
                      <div className="mt-1 flex items-center gap-0.5">
                        <span
                          className="h-[5px] w-4 rounded-full opacity-20"
                          style={{ backgroundColor: card.labelColor }}
                        />
                        <span
                          className="text-[4.8px] font-medium"
                          style={{ color: card.labelColor }}
                        >
                          {card.label}
                        </span>
                        <span className="ml-auto size-[9px] rounded-full bg-border" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="absolute -bottom-7 -right-2 hidden w-[218px] rounded-xl border border-white/15 bg-[#22232b]/95 p-2.5 shadow-[0_20px_40px_-10px_rgba(0,0,0,0.6)] backdrop-blur-xl sm:block">
        <div className="flex items-start gap-2">
          <UserAvatar
            member={{ name: "Inès Benali", avatarColor: "rose", status: "active" }}
            size={22}
          />
          <div className="min-w-0 flex-1">
            <p className="text-[8.5px] font-medium leading-snug text-white/85">
              Inès vous a mentionné·e
            </p>
            <p className="mt-0.5 text-[7.5px] leading-relaxed text-white/40">
              « @Camille la v3 des maquettes est prête pour la revue. »
            </p>
            <span className="mt-1 block text-[6.5px] text-white/25">
              il y a 3 min · WEB-142
            </span>
          </div>
          <span className="mt-1 size-1 rounded-full bg-primary" />
        </div>
      </div>
    </div>
  );
}

