"use client";

import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  ArrowLeft,
  Check,
  ClipboardCopy,
  Image as ImageIcon,
  Layers,
  Loader2,
  Palette,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { useTheme } from "@/components/theme/theme-provider";
import { ThemeGrid } from "@/components/theme/theme-picker";
import { LogoMark } from "@/components/brand/logo";
import { WorkspaceGlyph } from "@/components/common/workspace-glyph";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  ACCENT_PRESETS,
  BACKDROP_GRADIENTS,
  imageFileToDataUrl,
  isCustomizationActive,
  logoShapeClass,
  type BackdropKind,
  type BackdropSettings,
  type LogoMode,
  type LogoShape,
} from "@/lib/theme-customization";
import {
  CUSTOM_SEED_PRESETS,
  DEFAULT_CUSTOM_SEED,
  buildThemeTokens,
  createCustomTheme,
  normalizeHexColor,
  type CustomThemeMode,
  type CustomThemeSeed,
} from "@/lib/custom-themes";
import { cn } from "@/lib/utils";

type Section = "theme" | "backdrop" | "surfaces" | "logo";

const SECTIONS: Array<{
  value: Section;
  label: string;
  icon: typeof Palette;
}> = [
  { value: "theme", label: "Thème", icon: Palette },
  { value: "backdrop", label: "Fond d'écran", icon: ImageIcon },
  { value: "surfaces", label: "Surfaces", icon: Layers },
  { value: "logo", label: "Logo & marque", icon: Sparkles },
];

export function ThemeManagerDialog() {
  const {
    themeManagerOpen,
    setThemeManagerOpen,
    customization,
    updateCustomization,
    resetCustomization,
    themeEditorRequest,
    closeThemeEditor,
  } = useTheme();
  const [section, setSection] = useState<Section>("theme");
  const [backdropBusy, setBackdropBusy] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const [urlDraft, setUrlDraft] = useState("");
  const backdropInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  function patchBackdrop(patch: Partial<BackdropSettings>) {
    updateCustomization((current) => ({
      ...current,
      backdrop: { ...current.backdrop, ...patch },
    }));
  }

  function setBackdropKind(kind: BackdropKind) {
    patchBackdrop({ kind });
  }

  async function handleBackdropFile(file: File | null | undefined) {
    if (!file) return;
    setBackdropBusy(true);
    try {
      const dataUrl = await imageFileToDataUrl(file, 2400, {
        quality: 0.85,
        type: "image/jpeg",
      });
      patchBackdrop({ image: dataUrl, kind: "image" });
      toast.success("Fond d'écran appliqué");
    } catch (error) {
      toast.error("Image impossible à charger", {
        description:
          error instanceof Error ? error.message : "Essayez un autre fichier.",
      });
    } finally {
      setBackdropBusy(false);
      if (backdropInputRef.current) backdropInputRef.current.value = "";
    }
  }

  async function handleLogoFile(file: File | null | undefined) {
    if (!file) return;
    setLogoBusy(true);
    try {
      const dataUrl = await imageFileToDataUrl(file, 320, {
        type: file.type === "image/svg+xml" ? undefined : "image/png",
      });
      updateCustomization((current) => ({
        ...current,
        logo: { ...current.logo, image: dataUrl, mode: "custom" },
      }));
      toast.success("Logo importé");
    } catch (error) {
      toast.error("Logo impossible à charger", {
        description:
          error instanceof Error ? error.message : "Essayez un autre fichier.",
      });
    } finally {
      setLogoBusy(false);
      if (logoInputRef.current) logoInputRef.current.value = "";
    }
  }

  function applyImageUrl() {
    const value = urlDraft.trim();
    if (!value) return;
    if (!/^(https?:\/\/|\/)/i.test(value)) {
      toast.error("URL invalide", {
        description: "Utilisez une adresse https:// ou un chemin local.",
      });
      return;
    }
    patchBackdrop({ image: value, kind: "image" });
    setUrlDraft("");
    toast.success("Fond d'écran appliqué");
  }

  async function copyCustomization() {
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(customization, null, 2),
      );
      toast.success("Configuration copiée", {
        description: "Le JSON du thème est dans le presse-papiers.",
      });
    } catch {
      toast.error("Copie impossible");
    }
  }

  return (
    <Dialog
      open={themeManagerOpen}
      onOpenChange={(open) => {
        setThemeManagerOpen(open);
        if (!open) closeThemeEditor();
      }}
    >
      <DialogContent className="max-w-[780px] gap-0 overflow-hidden p-0">
        <div className="flex items-start gap-3 border-b border-border px-5 py-4 pr-12">
          <span
            className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl text-white shadow-card"
            style={{
              background: `linear-gradient(145deg, ${
                customization.accent ?? "#5b5bd6"
              }, ${customization.accent ?? "#5b5bd6"}c4)`,
            }}
          >
            <Palette className="size-4" strokeWidth={1.9} />
          </span>
          <DialogHeader className="min-w-0 p-0">
            <DialogTitle>Gestionnaire de thème</DialogTitle>
            <DialogDescription className="mt-0.5">
              Composez une ambiance sur mesure : fond d&apos;écran, accent,
              transparence et identité. Réglages enregistrés sur cet appareil.
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="grid md:grid-cols-[168px_minmax(0,1fr)]">
          <nav className="flex gap-1 overflow-x-auto border-b border-border p-2 scrollbar-none md:flex-col md:overflow-visible md:border-b-0 md:border-r">
            {SECTIONS.map((item) => {
              const Icon = item.icon;
              const active = section === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => {
                    if (themeEditorRequest) closeThemeEditor();
                    setSection(item.value);
                  }}
                  className={cn(
                    "flex h-8 shrink-0 items-center gap-2 rounded-md px-2.5 text-left text-[11.5px] font-medium transition",
                    active
                      ? "bg-accent text-foreground"
                      : "text-muted-foreground hover:bg-surface-hover hover:text-foreground",
                  )}
                >
                  <Icon
                    className={cn(
                      "size-3.5",
                      active ? "text-foreground" : "text-subtle",
                    )}
                    strokeWidth={1.9}
                  />
                  {item.label}
                </button>
              );
            })}
            <div className="mt-auto hidden px-2.5 pt-3 md:block">
              <p className="text-[10px] leading-relaxed text-subtle">
                {isCustomizationActive(customization)
                  ? "Personnalisation active"
                  : "Thème d'origine"}
              </p>
            </div>
          </nav>

          <div className="max-h-[60svh] overflow-y-auto px-5 py-4">
            {themeEditorRequest ? (
              <ThemeEditorPanel
                key={themeEditorRequest.nonce}
                target={themeEditorRequest.target}
                onClose={closeThemeEditor}
              />
            ) : null}
            {!themeEditorRequest && section === "theme" ? (
              <div className="animate-pop">
                <SectionTitle
                  title="Ambiance de base"
                  description="Palettes incluses ou vos propres thèmes. L'accent reste ajustable."
                />
                <ThemeGrid />
                <div className="mt-5 rounded-xl border border-border bg-surface/60 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11.5px] font-medium">
                        Couleur d&apos;accent
                      </p>
                      <p className="text-[10px] text-subtle">
                        Boutons, liens, focus et éléments actifs.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateCustomization((current) => ({
                          ...current,
                          accent: null,
                        }))
                      }
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-[10px] font-medium transition",
                        customization.accent === null
                          ? "border-primary/30 bg-primary-soft text-primary"
                          : "border-border text-muted-foreground hover:border-border-hover hover:text-foreground",
                      )}
                    >
                      Auto
                    </button>
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    {ACCENT_PRESETS.map((preset) => {
                      const active =
                        customization.accent === preset.value.toLowerCase();
                      return (
                        <button
                          key={preset.value}
                          type="button"
                          title={preset.name}
                          aria-label={preset.name}
                          aria-pressed={active}
                          onClick={() =>
                            updateCustomization((current) => ({
                              ...current,
                              accent: preset.value.toLowerCase(),
                            }))
                          }
                          className={cn(
                            "flex size-6 items-center justify-center rounded-full ring-1 ring-foreground/10 transition hover:scale-110",
                            active &&
                              "ring-2 ring-foreground/45 ring-offset-2 ring-offset-surface",
                          )}
                          style={{ backgroundColor: preset.value }}
                        >
                          {active ? (
                            <Check
                              className="size-3 text-white drop-shadow"
                              strokeWidth={3}
                            />
                          ) : null}
                        </button>
                      );
                    })}
                    <label
                      className="relative flex size-6 cursor-pointer items-center justify-center overflow-hidden rounded-full ring-1 ring-border-strong transition hover:scale-110"
                      title="Couleur personnalisée"
                      style={{
                        background:
                          "conic-gradient(#f43f5e, #f59e0b, #84cc16, #06b6d4, #5b5bd6, #d946ef, #f43f5e)",
                      }}
                    >
                      <input
                        type="color"
                        aria-label="Couleur personnalisée"
                        value={customization.accent ?? "#5b5bd6"}
                        onChange={(event) =>
                          updateCustomization((current) => ({
                            ...current,
                            accent: event.target.value.toLowerCase(),
                          }))
                        }
                        className="absolute inset-0 cursor-pointer opacity-0"
                      />
                      <span className="size-2 rounded-full bg-white/95 shadow" />
                    </label>
                  </div>
                </div>
              </div>
            ) : null}

            {section === "backdrop" ? (
              <div className="animate-pop">
                <SectionTitle
                  title="Fond d'écran"
                  description="Un dégradé intégré ou votre propre image, derrière les surfaces translucides."
                />
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { value: "none", label: "Aucun" },
                      { value: "gradient", label: "Dégradé" },
                      { value: "image", label: "Image" },
                    ] as Array<{ value: BackdropKind; label: string }>
                  ).map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setBackdropKind(item.value)}
                      className={cn(
                        "flex h-8 items-center justify-center rounded-lg border text-[11px] font-medium transition",
                        customization.backdrop.kind === item.value
                          ? "border-primary/45 bg-primary-soft/70 text-primary"
                          : "border-border bg-card text-muted-foreground hover:border-border-strong hover:text-foreground",
                      )}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {customization.backdrop.kind === "gradient" ? (
                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {BACKDROP_GRADIENTS.map((gradient) => {
                      const active =
                        customization.backdrop.gradient === gradient.id;
                      return (
                        <button
                          key={gradient.id}
                          type="button"
                          onClick={() =>
                            patchBackdrop({ gradient: gradient.id })
                          }
                          className={cn(
                            "group relative overflow-hidden rounded-lg border text-left transition",
                            active
                              ? "border-primary/50 ring-2 ring-primary/20"
                              : "border-border hover:border-border-strong",
                          )}
                        >
                          <span
                            className="block h-14 w-full"
                            style={{ background: gradient.swatch }}
                          />
                          <span className="flex items-center justify-between px-2 py-1.5 text-[10.5px] font-medium">
                            {gradient.name}
                            {active ? (
                              <Check
                                className="size-3 text-primary"
                                strokeWidth={2.6}
                              />
                            ) : null}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                {customization.backdrop.kind === "image" ? (
                  <div className="mt-4 space-y-3">
                    {customization.backdrop.image ? (
                      <div className="overflow-hidden rounded-xl border border-border">
                        <div
                          className="h-28 w-full bg-cover bg-center"
                          style={{
                            backgroundImage: `url(${JSON.stringify(
                              customization.backdrop.image,
                            )})`,
                          }}
                        />
                        <div className="flex items-center justify-between gap-2 border-t border-border bg-surface/70 px-3 py-2">
                          <span className="truncate text-[10px] text-subtle">
                            {customization.backdrop.image.startsWith(
                              "data:",
                            )
                              ? "Image importée"
                              : customization.backdrop.image}
                          </span>
                          <button
                            type="button"
                            onClick={() => patchBackdrop({ image: null })}
                            className="flex items-center gap-1 text-[10.5px] font-medium text-danger transition hover:opacity-80"
                          >
                            <Trash2 className="size-3" />
                            Retirer
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => backdropInputRef.current?.click()}
                        className="flex h-28 w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border-strong bg-surface/60 text-subtle transition hover:border-primary/40 hover:text-foreground"
                      >
                        {backdropBusy ? (
                          <Loader2 className="size-5 animate-spin" />
                        ) : (
                          <Upload className="size-5" strokeWidth={1.7} />
                        )}
                        <span className="text-[11px] font-medium">
                          Importer une image
                        </span>
                        <span className="text-[9.5px]">
                          JPG, PNG, WebP ou SVG · 12 Mo max
                        </span>
                      </button>
                    )}
                    <input
                      ref={backdropInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(event) =>
                        void handleBackdropFile(event.target.files?.[0])
                      }
                    />
                    <div className="flex gap-2">
                      <Input
                        value={urlDraft}
                        onChange={(event) => setUrlDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            applyImageUrl();
                          }
                        }}
                        placeholder="https://images.exemple.com/fond.jpg"
                        className="h-8 text-[11.5px]"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={applyImageUrl}
                        disabled={!urlDraft.trim()}
                      >
                        Utiliser
                      </Button>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[11px] font-medium">
                        Cadrage
                      </span>
                      <div className="flex gap-1">
                        {(
                          [
                            { value: "top", label: "Haut" },
                            { value: "center", label: "Centre" },
                            { value: "bottom", label: "Bas" },
                          ] as const
                        ).map((item) => (
                          <button
                            key={item.value}
                            type="button"
                            onClick={() =>
                              patchBackdrop({ position: item.value })
                            }
                            className={cn(
                              "h-6 rounded-md px-2 text-[10.5px] font-medium transition",
                              customization.backdrop.position === item.value
                                ? "bg-accent text-foreground"
                                : "text-muted-foreground hover:bg-surface-hover",
                            )}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : null}

                {customization.backdrop.kind !== "none" ? (
                  <div className="mt-4 space-y-4 rounded-xl border border-border bg-surface/60 p-3.5">
                    <RangeControl
                      label="Flou de l'image"
                      value={customization.backdrop.blur}
                      min={0}
                      max={40}
                      suffix=" px"
                      onChange={(value) => patchBackdrop({ blur: value })}
                    />
                    <RangeControl
                      label="Voile"
                      value={customization.backdrop.dim}
                      min={0}
                      max={85}
                      suffix=" %"
                      hint="Assombrit l'image pour garder le texte lisible."
                      onChange={(value) => patchBackdrop({ dim: value })}
                    />
                    <RangeControl
                      label="Saturation"
                      value={customization.backdrop.saturate}
                      min={40}
                      max={160}
                      step={5}
                      suffix=" %"
                      onChange={(value) => patchBackdrop({ saturate: value })}
                    />
                  </div>
                ) : (
                  <p className="mt-4 rounded-lg border border-dashed border-border bg-surface/50 px-3 py-2.5 text-[10.5px] leading-relaxed text-subtle">
                    Sans fond d&apos;écran, l&apos;interface conserve ses
                    surfaces opaques. Choisissez un dégradé ou une image pour
                    activer l&apos;effet verre.
                  </p>
                )}
              </div>
            ) : null}

            {section === "surfaces" ? (
              <div className="animate-pop">
                <SectionTitle
                  title="Surfaces & profondeur"
                  description="Réglez la transparence du verre et la douceur des angles."
                />
                <div className="space-y-4 rounded-xl border border-border bg-surface/60 p-3.5">
                  <RangeControl
                    label="Opacité des surfaces"
                    value={customization.glass}
                    min={40}
                    max={100}
                    suffix=" %"
                    hint="Visible lorsque le fond d'écran est activé."
                    onChange={(value) =>
                      updateCustomization((current) => ({
                        ...current,
                        glass: value,
                      }))
                    }
                  />
                  <RangeControl
                    label="Flou du verre"
                    value={customization.glassBlur}
                    min={0}
                    max={28}
                    suffix=" px"
                    onChange={(value) =>
                      updateCustomization((current) => ({
                        ...current,
                        glassBlur: value,
                      }))
                    }
                  />
                  <div className="flex items-center justify-between gap-3 border-t border-border/70 pt-3">
                    <div>
                      <p className="text-[11.5px] font-medium">
                        Barre latérale translucide
                      </p>
                      <p className="text-[10px] text-subtle">
                        Laisse davantage apparaître le fond d&apos;écran.
                      </p>
                    </div>
                    <Switch
                      checked={customization.sidebarTransparent}
                      onCheckedChange={(checked) =>
                        updateCustomization((current) => ({
                          ...current,
                          sidebarTransparent: checked,
                        }))
                      }
                    />
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-border bg-surface/60 p-3.5">
                  <RangeControl
                    label="Arrondi des angles"
                    value={customization.radius}
                    min={0}
                    max={22}
                    suffix=" px"
                    onChange={(value) =>
                      updateCustomization((current) => ({
                        ...current,
                        radius: value,
                      }))
                    }
                  />
                  <div className="mt-3 flex items-end gap-2">
                    {[6, 10, 14, 18].map((height) => (
                      <div
                        key={height}
                        className="flex-1 border border-border-strong bg-card"
                        style={{
                          height,
                          borderRadius: Math.max(
                            0,
                            (customization.radius / 8) * 4,
                          ),
                          backgroundColor: customization.accent ?? undefined,
                          opacity: 0.25 + height / 40,
                        }}
                      />
                    ))}
                    <span className="text-[10px] text-subtle">
                      Aperçu · {customization.radius} px
                    </span>
                  </div>
                </div>
              </div>
            ) : null}

            {section === "logo" ? (
              <div className="animate-pop">
                <SectionTitle
                  title="Logo & marque"
                  description="Remplacez l'emblème affiché dans la navigation et les écrans d'accueil."
                />
                <div className="grid gap-2 sm:grid-cols-3">
                  {(
                    [
                      {
                        value: "workspace",
                        label: "Espace",
                        description: "Emblème du workspace",
                      },
                      {
                        value: "mark",
                        label: "Vela",
                        description: "Marque d'origine",
                      },
                      {
                        value: "custom",
                        label: "Personnalisé",
                        description: "Votre propre logo",
                      },
                    ] as Array<{
                      value: LogoMode;
                      label: string;
                      description: string;
                    }>
                  ).map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() =>
                        updateCustomization((current) => ({
                          ...current,
                          logo: { ...current.logo, mode: item.value },
                        }))
                      }
                      className={cn(
                        "rounded-xl border px-3 py-2.5 text-left transition",
                        customization.logo.mode === item.value
                          ? "border-primary/45 bg-primary-soft/50 ring-1 ring-primary/15"
                          : "border-border bg-card hover:border-border-strong",
                      )}
                    >
                      <p className="text-[11.5px] font-medium">{item.label}</p>
                      <p className="mt-0.5 text-[10px] leading-relaxed text-subtle">
                        {item.description}
                      </p>
                    </button>
                  ))}
                </div>

                {customization.logo.mode === "custom" ? (
                  <div className="mt-4 rounded-xl border border-border bg-surface/60 p-3.5">
                    <div className="flex items-center gap-3">
                      <LogoPreview size={44} />
                      <div className="min-w-0 flex-1">
                        <p className="text-[11.5px] font-medium">Logo</p>
                        <p className="text-[10px] text-subtle">
                          PNG ou SVG avec transparence, 320 px recommandé.
                        </p>
                        <div className="mt-1.5 flex gap-1.5">
                          <Button
                            type="button"
                            size="xs"
                            variant="secondary"
                            onClick={() => logoInputRef.current?.click()}
                            disabled={logoBusy}
                          >
                            {logoBusy ? (
                              <Loader2 className="size-3 animate-spin" />
                            ) : (
                              <Upload className="size-3" />
                            )}
                            Importer
                          </Button>
                          {customization.logo.image ? (
                            <Button
                              type="button"
                              size="xs"
                              variant="ghost"
                              onClick={() =>
                                updateCustomization((current) => ({
                                  ...current,
                                  logo: { ...current.logo, image: null },
                                }))
                              }
                            >
                              <Trash2 className="size-3" />
                              Retirer
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(event) =>
                        void handleLogoFile(event.target.files?.[0])
                      }
                    />
                    <div className="mt-3 flex items-center justify-between gap-3 border-t border-border/70 pt-3">
                      <span className="text-[11.5px] font-medium">
                        Forme du logo
                      </span>
                      <div className="flex gap-1">
                        {(
                          [
                            { value: "rounded", label: "Arrondi" },
                            { value: "circle", label: "Cercle" },
                            { value: "square", label: "Carré" },
                          ] as Array<{ value: LogoShape; label: string }>
                        ).map((item) => (
                          <button
                            key={item.value}
                            type="button"
                            onClick={() =>
                              updateCustomization((current) => ({
                                ...current,
                                logo: { ...current.logo, shape: item.value },
                              }))
                            }
                            className={cn(
                              "h-6 rounded-md px-2 text-[10.5px] font-medium transition",
                              customization.logo.shape === item.value
                                ? "bg-accent text-foreground"
                                : "text-muted-foreground hover:bg-surface-hover",
                            )}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : null}

                <div className="mt-4 rounded-xl border border-border bg-surface/60 p-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11.5px] font-medium">
                        Nom de la marque
                      </p>
                      <p className="text-[10px] text-subtle">
                        Affiché sur les écrans de connexion et d&apos;accueil.
                      </p>
                    </div>
                    <Input
                      value={customization.logo.name}
                      onChange={(event) =>
                        updateCustomization((current) => ({
                          ...current,
                          logo: {
                            ...current.logo,
                            name: event.target.value.slice(0, 24),
                          },
                        }))
                      }
                      placeholder="vela"
                      className="h-8 w-[160px] text-[12px]"
                    />
                  </div>
                  <div className="mt-3 flex items-center gap-2.5 rounded-lg border border-border bg-card px-3 py-2.5">
                    <LogoPreview size={26} />
                    <span className="text-[15px] font-semibold tracking-[-0.045em]">
                      {customization.logo.name.trim() || "vela"}
                    </span>
                    <span className="ml-auto text-[9.5px] uppercase tracking-[0.08em] text-subtle">
                      Aperçu
                    </span>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {themeEditorRequest ? null : (
          <DialogFooter className="justify-between gap-2 sm:justify-between">
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  resetCustomization();
                  toast.success("Personnalisation réinitialisée");
                }}
                disabled={!isCustomizationActive(customization)}
              >
                <RotateCcw className="size-3.5" />
                Réinitialiser
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => void copyCustomization()}
              >
                <ClipboardCopy className="size-3.5" />
                Copier
              </Button>
            </div>
            <Button
              type="button"
              size="sm"
              variant="primary"
              onClick={() => setThemeManagerOpen(false)}
            >
              Terminé
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}

function SectionTitle({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="mb-3">
      <h3 className="text-[12.5px] font-semibold">{title}</h3>
      <p className="mt-0.5 text-[10.5px] leading-relaxed text-subtle">
        {description}
      </p>
    </div>
  );
}

const DARK_CUSTOM_SEED: CustomThemeSeed = {
  background: "#1b1c22",
  card: "#24262d",
  foreground: "#e9e9ed",
  accent: "#8b8bf0",
};

const COLOR_FIELDS: Array<{ key: keyof CustomThemeSeed; label: string }> = [
  { key: "background", label: "Fond" },
  { key: "card", label: "Cartes" },
  { key: "foreground", label: "Texte" },
  { key: "accent", label: "Accent" },
];

function ThemeEditorPanel({
  target,
  onClose,
}: {
  target: string | null;
  onClose: () => void;
}) {
  const {
    customThemes,
    resolvedTheme,
    resolvedIsDark,
    customization,
    saveCustomTheme,
    deleteCustomTheme,
    theme,
    setTheme,
  } = useTheme();
  const existing = target
    ? customThemes.find((item) => item.id === target)
    : undefined;
  const fallback = resolvedIsDark ? DARK_CUSTOM_SEED : DEFAULT_CUSTOM_SEED;

  const [name, setName] = useState(existing?.name ?? "Mon thème");
  const [mode, setMode] = useState<CustomThemeMode>(
    existing?.mode ?? (resolvedIsDark ? "dark" : "light"),
  );
  const [seed, setSeed] = useState<CustomThemeSeed>(
    existing?.seed ?? {
      ...fallback,
      accent: customization.accent ?? fallback.accent,
    },
  );

  const tokens = useMemo(() => buildThemeTokens(seed, mode), [seed, mode]);
  const canSave = name.trim().length > 0;

  function adoptCurrentTheme() {
    const probe = document.createElement("div");
    probe.setAttribute("data-theme", resolvedTheme);
    probe.setAttribute(
      "style",
      "position:absolute;left:-9999px;top:0;width:0;height:0;visibility:hidden;pointer-events:none",
    );
    document.body.appendChild(probe);
    const computed = getComputedStyle(probe);
    const background = normalizeHexColor(
      computed.getPropertyValue("--background"),
    );
    const card = normalizeHexColor(computed.getPropertyValue("--card"));
    const foreground = normalizeHexColor(
      computed.getPropertyValue("--foreground"),
    );
    const accent = normalizeHexColor(computed.getPropertyValue("--primary"));
    probe.remove();
    if (background && card && foreground && accent) {
      setSeed({ background, card, foreground, accent });
      setMode(resolvedIsDark ? "dark" : "light");
    }
  }

  function save() {
    if (!canSave) return;
    const record = createCustomTheme({
      id: existing?.id,
      name: name.trim(),
      mode,
      seed,
    });
    saveCustomTheme(record);
    setTheme(record.id);
    toast.success(existing ? "Thème mis à jour" : "Thème créé", {
      description: `« ${record.name} » est maintenant appliqué.`,
    });
    onClose();
  }

  function remove() {
    if (!existing) return;
    const wasActive = theme === existing.id;
    deleteCustomTheme(existing.id);
    toast.success(`« ${existing.name} » supprimé`, {
      action: {
        label: "Annuler",
        onClick: () => {
          saveCustomTheme(existing);
          if (wasActive) setTheme(existing.id);
        },
      },
    });
    onClose();
  }

  return (
    <div className="animate-pop">
      <div className="mb-3 flex items-start gap-2">
        <button
          type="button"
          onClick={onClose}
          className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition hover:bg-surface-hover hover:text-foreground"
          aria-label="Retour aux thèmes"
        >
          <ArrowLeft className="size-3.5" />
        </button>
        <div className="min-w-0">
          <h3 className="text-[12.5px] font-semibold">
            {existing ? "Modifier le thème" : "Nouveau thème"}
          </h3>
          <p className="mt-0.5 text-[10.5px] leading-relaxed text-subtle">
            Les bordures, survols et couleurs sémantiques sont dérivés
            automatiquement de vos quatre couleurs.
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px]">
        <div>
          <span className="mb-1 block text-[10.5px] font-medium text-subtle">
            Nom du thème
          </span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value.slice(0, 32))}
            placeholder="Ex. Atelier, Forêt, Néon…"
            className="h-8 w-full rounded-lg border border-border-strong bg-card px-2.5 text-[12px] text-foreground outline-none transition hover:border-border-hover focus-visible:border-primary/60 focus-visible:ring-2 focus-visible:ring-ring/20"
          />
        </div>
        <div>
          <span className="mb-1 block text-[10.5px] font-medium text-subtle">
            Mode
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { value: "light", label: "Clair" },
                { value: "dark", label: "Sombre" },
              ] as Array<{ value: CustomThemeMode; label: string }>
            ).map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setMode(item.value)}
                className={cn(
                  "h-8 rounded-lg border text-[11px] font-medium transition",
                  mode === item.value
                    ? "border-primary/45 bg-primary-soft/70 text-primary"
                    : "border-border bg-card text-muted-foreground hover:border-border-strong hover:text-foreground",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {COLOR_FIELDS.map((field) => (
          <label
            key={field.key}
            className="cursor-pointer rounded-lg border border-border bg-card p-2 transition hover:border-border-strong"
          >
            <span className="mb-1.5 block text-[10px] font-medium text-subtle">
              {field.label}
            </span>
            <span className="flex items-center gap-1.5">
              <span
                className="relative size-7 shrink-0 overflow-hidden rounded-md ring-1 ring-foreground/10"
                style={{ backgroundColor: seed[field.key] }}
              >
                <input
                  type="color"
                  aria-label={field.label}
                  value={seed[field.key]}
                  onChange={(event) =>
                    setSeed((current) => ({
                      ...current,
                      [field.key]: event.target.value.toLowerCase(),
                    }))
                  }
                  className="absolute inset-0 size-full cursor-pointer opacity-0"
                />
              </span>
              <span className="truncate font-mono text-[9px] text-muted-foreground">
                {seed[field.key]}
              </span>
            </span>
          </label>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] text-subtle">Palettes :</span>
        {CUSTOM_SEED_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => {
              setMode(preset.mode);
              setSeed(preset.seed);
            }}
            className="rounded-full border border-border bg-card px-2 py-0.5 text-[10px] font-medium text-muted-foreground transition hover:border-border-strong hover:text-foreground"
          >
            {preset.name}
          </button>
        ))}
        <button
          type="button"
          onClick={adoptCurrentTheme}
          className="ml-auto rounded-full border border-border bg-card px-2 py-0.5 text-[10px] font-medium text-muted-foreground transition hover:border-primary/40 hover:text-primary"
        >
          Reprendre le thème actuel
        </button>
      </div>

      <div
        className="mt-4 overflow-hidden rounded-xl border border-border"
        style={tokens as unknown as CSSProperties}
      >
        <div className="bg-background p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="size-3 rounded-[3px] bg-primary" />
              <span className="h-1.5 w-20 rounded-full bg-foreground/55" />
            </div>
            <span className="rounded-md bg-primary px-2 py-1 text-[9px] font-semibold text-primary-foreground">
              Créer
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-lg bg-surface p-2">
              <div className="rounded-md border border-border bg-card p-2">
                <span className="block h-1.5 w-4/5 rounded-full bg-foreground/55" />
                <span className="mt-1 block h-1 w-3/5 rounded-full bg-muted-foreground/70" />
                <div className="mt-2 flex gap-1">
                  <span className="rounded bg-primary/15 px-1.5 py-0.5 text-[8px] font-medium text-primary">
                    Étiquette
                  </span>
                  <span className="rounded bg-success/15 px-1.5 py-0.5 text-[8px] font-medium text-success">
                    Fait
                  </span>
                </div>
              </div>
            </div>
            <div className="rounded-lg bg-surface p-2">
              <span className="block h-1 w-3/5 rounded-full bg-muted-foreground/60" />
              <div className="mt-2 space-y-1.5">
                <div className="rounded-md border border-border bg-card px-2 py-1.5 text-[9px] text-muted-foreground">
                  Carte
                </div>
                <div className="rounded-md bg-primary-soft px-2 py-1.5 text-[9px] font-medium text-primary">
                  Sélection
                </div>
              </div>
            </div>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span className="size-2 rounded-full bg-danger" />
            <span className="size-2 rounded-full bg-warning" />
            <span className="size-2 rounded-full bg-success" />
            <span className="ml-auto text-[9px] text-subtle">
              Aperçu du thème
            </span>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3">
        <Button
          type="button"
          size="sm"
          variant="primary"
          onClick={save}
          disabled={!canSave}
        >
          <Save className="size-3.5" />
          {existing ? "Mettre à jour" : "Créer le thème"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onClose}>
          Annuler
        </Button>
        {existing ? (
          <Button
            type="button"
            size="sm"
            variant="danger-ghost"
            className="ml-auto"
            onClick={remove}
          >
            <Trash2 className="size-3.5" />
            Supprimer
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function RangeControl({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = "",
  hint,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  hint?: ReactNode;
  onChange: (value: number) => void;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[11.5px] font-medium">{label}</span>
        <span className="rounded bg-card px-1.5 py-0.5 text-[10px] tabular-nums text-muted-foreground ring-1 ring-border">
          {value}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        className="vela-range mt-2 w-full"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-label={label}
      />
      {hint ? (
        <p className="mt-1 text-[9.5px] leading-relaxed text-subtle">{hint}</p>
      ) : null}
    </div>
  );
}

function LogoPreview({ size }: { size: number }) {
  const { customization } = useTheme();
  const { logo } = customization;
  const accent = customization.accent ?? "#5b5bd6";

  if (logo.mode === "custom" && logo.image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={logo.image}
        alt=""
        aria-hidden="true"
        className={cn(
          "shrink-0 object-cover ring-1 ring-foreground/10",
          logoShapeClass(logo.shape),
        )}
        style={{ width: size, height: size }}
      />
    );
  }

  if (logo.mode === "mark") {
    return <LogoMark size={size} />;
  }

  return (
    <WorkspaceGlyph
      name={logo.name.trim() || "Vela"}
      color={accent}
      size={size}
    />
  );
}
