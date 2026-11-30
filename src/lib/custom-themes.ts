export const CUSTOM_THEMES_STORAGE_KEY = "vela.theme.customThemes";
export const CUSTOM_THEMES_EVENT = "vela-custom-themes-change";

export type CustomThemeMode = "light" | "dark";

export type CustomThemeId = `custom-${string}`;

export interface CustomThemeSeed {
  background: string;
  card: string;
  foreground: string;
  accent: string;
}

export interface CustomThemeRecord {
  id: CustomThemeId;
  name: string;
  mode: CustomThemeMode;
  seed: CustomThemeSeed;
  tokens: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export const DEFAULT_CUSTOM_SEED: CustomThemeSeed = {
  background: "#faf8f2",
  card: "#ffffff",
  foreground: "#22201c",
  accent: "#b57614",
};

export const CUSTOM_SEED_PRESETS: Array<{
  id: string;
  name: string;
  mode: CustomThemeMode;
  seed: CustomThemeSeed;
}> = [
  {
    id: "gruvbox",
    name: "Gruvbox",
    mode: "dark",
    seed: {
      background: "#282828",
      card: "#32302f",
      foreground: "#ebdbb2",
      accent: "#fabd2f",
    },
  },
  {
    id: "nord",
    name: "Nord",
    mode: "dark",
    seed: {
      background: "#2e3440",
      card: "#3b4252",
      foreground: "#eceff4",
      accent: "#88c0d0",
    },
  },
  {
    id: "rose-pine",
    name: "Rosé Pine",
    mode: "dark",
    seed: {
      background: "#191724",
      card: "#1f1d2e",
      foreground: "#e0def4",
      accent: "#ebbcba",
    },
  },
  {
    id: "solarized",
    name: "Solarized",
    mode: "light",
    seed: {
      background: "#fdf6e3",
      card: "#fffbef",
      foreground: "#586e75",
      accent: "#b58900",
    },
  },
  {
    id: "mint",
    name: "Menthe",
    mode: "light",
    seed: {
      background: "#f3f8f4",
      card: "#ffffff",
      foreground: "#1f2d26",
      accent: "#2f9e6e",
    },
  },
];

/* -------------------------------------------------------------------------- */
/*  Couleurs                                                                  */
/* -------------------------------------------------------------------------- */

interface RGB {
  r: number;
  g: number;
  b: number;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function normalizeHexColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return /^#[0-9a-f]{6}$/i.test(trimmed) ? trimmed.toLowerCase() : null;
}

function hexToRgb(hex: string): RGB | null {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return null;
  const value = parseInt(match[1], 16);
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255,
  };
}

function rgbToHex({ r, g, b }: RGB) {
  const toHex = (channel: number) =>
    Math.round(clamp(channel, 0, 255))
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function mixHex(base: string, target: string, ratio: number) {
  const a = hexToRgb(base);
  const b = hexToRgb(target);
  if (!a || !b) return base;
  const t = clamp(ratio, 0, 1);
  return rgbToHex({
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  });
}

function rgba(hex: string, alpha: number) {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${clamp(alpha, 0, 1).toFixed(3)})`;
}

function rgbChannels(hex: string) {
  const rgb = hexToRgb(hex);
  return rgb ? `${rgb.r} ${rgb.g} ${rgb.b}` : "0 0 0";
}

function luminance(hex: string) {
  const rgb = hexToRgb(hex);
  if (!rgb) return 1;
  const channels = [rgb.r, rgb.g, rgb.b].map((channel) => {
    const value = channel / 255;
    return value <= 0.03928
      ? value / 12.92
      : Math.pow((value + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function readableOn(hex: string) {
  return luminance(hex) > 0.62 ? "#111116" : "#ffffff";
}

function lighten(hex: string, amount: number) {
  return mixHex(hex, "#ffffff", amount);
}

function darken(hex: string, amount: number) {
  return mixHex(hex, "#000000", amount);
}

/* -------------------------------------------------------------------------- */
/*  Génération de la palette                                                  */
/* -------------------------------------------------------------------------- */

export function buildThemeTokens(
  seed: CustomThemeSeed,
  mode: CustomThemeMode,
): Record<string, string> {
  const dark = mode === "dark";
  const background = normalizeHexColor(seed.background) ?? "#ffffff";
  const card = normalizeHexColor(seed.card) ?? background;
  const foreground = normalizeHexColor(seed.foreground) ?? "#111116";
  const accent = normalizeHexColor(seed.accent) ?? "#5b5bd6";

  const surface = mixHex(card, foreground, 0.04);
  const surfaceHover = mixHex(card, foreground, 0.08);
  const surfaceStrong = mixHex(card, foreground, 0.15);
  const muted = mixHex(card, foreground, 0.09);
  const mutedForeground = mixHex(foreground, card, 0.34);
  const subtle = mixHex(foreground, card, 0.52);
  const border = mixHex(card, foreground, 0.11);
  const borderStrong = mixHex(card, foreground, 0.2);
  const borderHover = mixHex(card, foreground, 0.31);
  const input = mixHex(card, foreground, 0.17);

  const primaryHover = dark ? lighten(accent, 0.16) : darken(accent, 0.14);
  const primarySoft = mixHex(accent, card, dark ? 0.84 : 0.9);

  const danger = dark ? "#f07a72" : "#e5534b";
  const success = dark ? "#4cc38a" : "#2f9e6e";
  const warning = dark ? "#e0a11b" : "#d98324";

  const sidebar = dark
    ? mixHex(background, "#000000", 0.3)
    : mixHex(background, card, 0.55);
  const inverseHover = dark
    ? mixHex(foreground, "#ffffff", 0.24)
    : mixHex(foreground, "#000000", 0.12);
  const code = dark
    ? mixHex(background, "#000000", 0.36)
    : mixHex(foreground, "#000000", 0.16);
  const codeForeground = dark ? foreground : lighten(background, 0.4);
  const scrollbar = borderHover;
  const scrollbarHover = mixHex(borderHover, foreground, 0.22);

  return {
    "--background": background,
    "--foreground": foreground,

    "--card": card,
    "--card-foreground": foreground,

    "--surface": surface,
    "--surface-hover": surfaceHover,
    "--surface-strong": surfaceStrong,

    "--muted": muted,
    "--muted-foreground": mutedForeground,
    "--subtle": subtle,

    "--border": border,
    "--border-strong": borderStrong,
    "--border-hover": borderHover,
    "--input": input,

    "--primary": accent,
    "--primary-hover": primaryHover,
    "--primary-soft": primarySoft,
    "--primary-foreground": readableOn(accent),

    "--accent": mixHex(card, foreground, 0.055),
    "--accent-foreground": foreground,

    "--danger": danger,
    "--danger-soft": mixHex(danger, card, 0.86),
    "--danger-foreground": readableOn(danger),
    "--danger-text": dark ? lighten(danger, 0.24) : darken(danger, 0.2),

    "--success": success,
    "--success-soft": mixHex(success, card, 0.86),
    "--success-text": dark ? lighten(success, 0.24) : darken(success, 0.2),

    "--warning": warning,
    "--warning-soft": mixHex(warning, card, 0.86),
    "--warning-text": dark ? lighten(warning, 0.2) : darken(warning, 0.22),

    "--sidebar": sidebar,
    "--sidebar-accent": surface,
    "--sidebar-border": border,

    "--ring": accent,
    "--overlay": dark ? "rgba(0, 0, 0, 0.62)" : rgba(foreground, 0.32),

    "--inverse": foreground,
    "--inverse-hover": inverseHover,
    "--inverse-foreground": background,
    "--tooltip": foreground,
    "--tooltip-foreground": background,
    "--code": code,
    "--code-foreground": codeForeground,
    "--scrollbar": scrollbar,
    "--scrollbar-hover": scrollbarHover,
    "--selection": mixHex(accent, card, dark ? 0.62 : 0.78),
    "--selection-foreground": dark ? lighten(foreground, 0.2) : foreground,
    "--shadow-rgb": rgbChannels(foreground),
    "--grid-line": rgba(foreground, dark ? 0.05 : 0.045),
    "--dot-color": rgba(foreground, dark ? 0.09 : 0.08),
  };
}

/* -------------------------------------------------------------------------- */
/*  Enregistrements                                                           */
/* -------------------------------------------------------------------------- */

export function createCustomThemeId(): CustomThemeId {
  return `custom-${Date.now().toString(36)}${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

function normalizeSeed(input: unknown): CustomThemeSeed | null {
  if (typeof input !== "object" || input === null) return null;
  const record = input as Record<string, unknown>;
  const background = normalizeHexColor(record.background);
  const card = normalizeHexColor(record.card);
  const foreground = normalizeHexColor(record.foreground);
  const accent = normalizeHexColor(record.accent);
  if (!background || !card || !foreground || !accent) return null;
  return { background, card, foreground, accent };
}

export function normalizeCustomTheme(
  input: unknown,
): CustomThemeRecord | null {
  if (typeof input !== "object" || input === null) return null;
  const record = input as Record<string, unknown>;
  if (typeof record.id !== "string" || !/^custom-[a-z0-9]{1,48}$/i.test(record.id)) {
    return null;
  }
  const name =
    typeof record.name === "string" ? record.name.trim().slice(0, 32) : "";
  if (name.length < 1) return null;
  const mode: CustomThemeMode = record.mode === "dark" ? "dark" : "light";
  const seed = normalizeSeed(record.seed);
  if (!seed) return null;
  const now = new Date().toISOString();
  return {
    id: record.id as CustomThemeId,
    name,
    mode,
    seed,
    tokens: buildThemeTokens(seed, mode),
    createdAt:
      typeof record.createdAt === "string" ? record.createdAt : now,
    updatedAt: typeof record.updatedAt === "string" ? record.updatedAt : now,
  };
}

export function parseCustomThemes(raw: string | null): CustomThemeRecord[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const result: CustomThemeRecord[] = [];
    for (const item of parsed) {
      const theme = normalizeCustomTheme(item);
      if (theme && !seen.has(theme.id)) {
        seen.add(theme.id);
        result.push(theme);
      }
    }
    return result;
  } catch {
    return [];
  }
}

export function createCustomTheme(input: {
  id?: string;
  name: string;
  mode: CustomThemeMode;
  seed: CustomThemeSeed;
}): CustomThemeRecord {
  const now = new Date().toISOString();
  return {
    id: (input.id as CustomThemeId | undefined) ?? createCustomThemeId(),
    name: input.name.trim().slice(0, 32) || "Mon thème",
    mode: input.mode,
    seed: input.seed,
    tokens: buildThemeTokens(input.seed, input.mode),
    createdAt: now,
    updatedAt: now,
  };
}

export function customThemeCss(themes: CustomThemeRecord[]) {
  return themes
    .map((theme) => {
      const declarations = Object.entries(theme.tokens)
        .map(([name, value]) => `${name}:${value}`)
        .join(";");
      return `[data-theme="${theme.id}"]{${declarations};color-scheme:${
        theme.mode === "dark" ? "dark" : "light"
      }}`;
    })
    .join("\n");
}

export const CUSTOM_THEMES_STYLE_ID = "vela-custom-themes";

export function applyCustomThemeStyles(themes: CustomThemeRecord[]) {
  if (typeof document === "undefined") return;
  let style = document.getElementById(
    CUSTOM_THEMES_STYLE_ID,
  ) as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement("style");
    style.id = CUSTOM_THEMES_STYLE_ID;
    document.head.appendChild(style);
  }
  const css = customThemeCss(themes);
  if (style.textContent !== css) style.textContent = css;
}

export function findCustomTheme(
  themes: CustomThemeRecord[],
  id: string | null | undefined,
) {
  if (!id) return undefined;
  return themes.find((theme) => theme.id === id);
}
