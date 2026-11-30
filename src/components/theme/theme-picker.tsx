"use client";

import { Check, Monitor, Moon, Palette, Pencil, Plus, Sun } from "lucide-react";
import { useTheme } from "@/components/theme/theme-provider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  THEMES,
  type ThemeMode,
} from "@/lib/themes";
import { isCustomizationActive } from "@/lib/theme-customization";
import { cn } from "@/lib/utils";

export function ThemeGrid({ className }: { className?: string }) {
  const { theme, setTheme, customThemes, openThemeEditor } = useTheme();

  return (
    <div className={cn("grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3", className)}>
      {THEMES.map((item) => {
        const active = theme === item.id;
        return (
          <ThemeCard
            key={item.id}
            id={item.id}
            mode={item.mode}
            name={item.name}
            description={item.description}
            accent={item.accent}
            active={active}
            onSelect={() => setTheme(item.id)}
          />
        );
      })}

      {customThemes.map((item) => {
        const active = theme === item.id;
        return (
          <ThemeCard
            key={item.id}
            id={item.id}
            mode={item.mode}
            name={item.name}
            description={
              item.mode === "dark"
                ? "Thème personnalisé sombre."
                : "Thème personnalisé clair."
            }
            accent={item.seed.accent}
            active={active}
            badge="Perso"
            onSelect={() => setTheme(item.id)}
            onEdit={() => openThemeEditor(item.id)}
          />
        );
      })}

      <button
        type="button"
        onClick={() => openThemeEditor(null)}
        className="group flex min-h-[128px] flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border-strong bg-surface/40 px-3 py-4 text-center transition hover:border-primary/45 hover:bg-primary-soft/25"
      >
        <span className="flex size-8 items-center justify-center rounded-lg border border-border-strong bg-card text-subtle shadow-card transition group-hover:text-primary">
          <Plus className="size-4" strokeWidth={2} />
        </span>
        <span className="text-[11.5px] font-medium">Créer un thème</span>
        <span className="text-[10px] leading-relaxed text-subtle">
          Fond, cartes, texte et accent.
        </span>
      </button>
    </div>
  );
}

function ThemeCard({
  id,
  mode,
  name,
  description,
  accent,
  active,
  badge,
  onSelect,
  onEdit,
}: {
  id: string;
  mode: ThemeMode;
  name: string;
  description: string;
  accent: string;
  active: boolean;
  badge?: string;
  onSelect: () => void;
  onEdit?: () => void;
}) {
  return (
    <div
      className={cn(
        "group relative flex flex-col rounded-xl border p-2.5 text-left transition",
        active
          ? "border-primary/45 bg-primary/[0.035] ring-2 ring-primary/15"
          : "border-border bg-card hover:border-border-strong hover:shadow-card",
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={active}
        className="absolute inset-0 z-0 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring/35"
        aria-label={`Appliquer le thème ${name}`}
      />
      <ThemePreview id={id} mode={mode} />
      <div className="mt-2.5 flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[11.5px] font-medium">
            {name}
            {mode === "system" ? (
              <Monitor className="size-3 text-subtle" strokeWidth={1.8} />
            ) : null}
            {badge ? (
              <span className="rounded bg-accent px-1 py-0.5 text-[8.5px] font-semibold uppercase tracking-[0.04em] text-subtle">
                {badge}
              </span>
            ) : null}
          </p>
          <p className="mt-0.5 text-[10px] leading-relaxed text-subtle">
            {description}
          </p>
        </div>
        <span
          className="mt-0.5 size-2.5 shrink-0 rounded-full ring-2 ring-card"
          style={{ backgroundColor: accent }}
          aria-hidden="true"
        />
      </div>

      {onEdit ? (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onEdit();
          }}
          className="absolute bottom-2 right-2 z-10 flex size-5 items-center justify-center rounded-md text-subtle opacity-0 transition hover:bg-surface-hover hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100"
          aria-label={`Modifier le thème ${name}`}
        >
          <Pencil className="size-3" />
        </button>
      ) : null}

      {active ? (
        <span className="pointer-events-none absolute right-2 top-2 z-10 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-card">
          <Check className="size-2.5" strokeWidth={3} />
        </span>
      ) : null}
    </div>
  );
}

export function ThemeMenu() {
  const {
    theme,
    resolvedIsDark,
    setTheme,
    customization,
    customThemes,
    setThemeManagerOpen,
  } = useTheme();
  const Icon = theme === "system" ? Monitor : resolvedIsDark ? Moon : Sun;
  const customized = isCustomizationActive(customization);

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <button
              className="relative flex size-8 items-center justify-center rounded-lg text-muted-foreground outline-none transition hover:bg-surface-hover hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30"
              aria-label="Apparence"
            >
              <Icon className="size-4" strokeWidth={1.8} />
              {customized ? (
                <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-primary ring-2 ring-card" />
              ) : null}
            </button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>Apparence</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" sideOffset={8} className="w-[236px]">
        <DropdownMenuLabel>Apparence</DropdownMenuLabel>
        {THEMES.map((item) => (
          <DropdownMenuItem
            key={item.id}
            onSelect={() => setTheme(item.id)}
            className="gap-2"
          >
            <span
              className="size-2.5 shrink-0 rounded-full ring-1 ring-foreground/10"
              style={{ backgroundColor: item.accent }}
            />
            <span className="flex-1">{item.name}</span>
            {theme === item.id ? (
              <Check className="size-3.5 text-primary" strokeWidth={2.4} />
            ) : null}
          </DropdownMenuItem>
        ))}
        {customThemes.length ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Mes thèmes</DropdownMenuLabel>
            {customThemes.map((item) => (
              <DropdownMenuItem
                key={item.id}
                onSelect={() => setTheme(item.id)}
                className="gap-2"
              >
                <span
                  className="size-2.5 shrink-0 rounded-full ring-1 ring-foreground/10"
                  style={{ backgroundColor: item.seed.accent }}
                />
                <span className="flex-1 truncate">{item.name}</span>
                {theme === item.id ? (
                  <Check className="size-3.5 text-primary" strokeWidth={2.4} />
                ) : null}
              </DropdownMenuItem>
            ))}
          </>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() => setThemeManagerOpen(true)}
          className="gap-2"
        >
          <Palette className="size-3.5 text-subtle" />
          <span className="flex-1">Personnaliser…</span>
          {customized ? (
            <span className="size-1.5 rounded-full bg-primary" />
          ) : null}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <div className="px-2 py-1.5 text-[10px] leading-relaxed text-subtle">
          {theme === "system"
            ? `Suit votre appareil · ${resolvedIsDark ? "sombre" : "clair"}`
            : "Thème enregistré sur cet appareil."}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ThemePreview({
  id,
  mode,
}: {
  id: string;
  mode: ThemeMode;
}) {
  if (mode === "system") {
    return (
      <div className="grid h-[72px] grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border">
        <div data-theme="light" className="bg-background p-1.5">
          <MiniPreview />
        </div>
        <div data-theme="dark" className="bg-background p-1.5">
          <MiniPreview />
        </div>
      </div>
    );
  }

  return (
    <div
      data-theme={id}
      className="h-[72px] overflow-hidden rounded-lg border border-border bg-background p-1.5"
    >
      <MiniPreview />
    </div>
  );
}

function MiniPreview() {
  return (
    <div className="flex h-full gap-1.5">
      <div className="flex w-[26px] shrink-0 flex-col gap-1 rounded-md bg-sidebar p-1">
        <div className="flex items-center gap-1">
          <span className="size-2 rounded-[2px] bg-primary" />
          <span className="h-1 w-2.5 rounded-full bg-foreground/35" />
        </div>
        <span className="mt-0.5 h-1 w-full rounded-full bg-sidebar-accent" />
        <span className="h-1 w-4/5 rounded-full bg-sidebar-accent" />
        <span className="h-1 w-2/3 rounded-full bg-sidebar-accent" />
        <span className="mt-auto h-1 w-full rounded-full bg-primary/45" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-center gap-1">
          <span className="h-1.5 w-10 rounded-full bg-foreground/55" />
          <span className="ml-auto h-2 w-6 rounded-full bg-primary" />
        </div>
        <div className="grid flex-1 grid-cols-2 gap-1">
          {[0, 1].map((column) => (
            <div
              key={column}
              className="flex flex-col gap-1 rounded-[4px] bg-surface p-1"
            >
              <span className="h-1 w-4 rounded-full bg-foreground/35" />
              <div className="rounded-[3px] border border-border bg-card p-1 shadow-card">
                <span className="block h-1 w-full rounded-full bg-foreground/50" />
                <span className="mt-1 block h-1 w-3/4 rounded-full bg-subtle/45" />
                <div className="mt-1 flex gap-1">
                  <span className="h-1 w-3 rounded-full bg-primary/65" />
                  <span className="h-1 w-2 rounded-full bg-success/60" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
