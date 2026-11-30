export const CUSTOMIZATION_STORAGE_KEY = "vela.theme.customization";
export const CUSTOMIZATION_EVENT = "vela-theme-customization-change";

export type BackdropKind = "none" | "gradient" | "image";

export type BackdropPosition = "center" | "top" | "bottom";

export type LogoMode = "workspace" | "mark" | "custom";

export type LogoShape = "rounded" | "circle" | "square";

export interface BackdropGradient {
  id: string;
  name: string;
  css: string;
  swatch: string;
}

export interface BackdropSettings {
  kind: BackdropKind;
  gradient: string;
  image: string | null;
  blur: number;
  dim: number;
  saturate: number;
  position: BackdropPosition;
}

export interface LogoCustomization {
  mode: LogoMode;
  image: string | null;
  name: string;
  shape: LogoShape;
}

export interface ThemeCustomization {
  version: 1;
  accent: string | null;
  radius: number;
  glass: number;
  glassBlur: number;
  sidebarTransparent: boolean;
  backdrop: BackdropSettings;
  logo: LogoCustomization;
}

export const ACCENT_PRESETS: Array<{ name: string; value: string }> = [
  { name: "Indigo", value: "#5b5bd6" },
  { name: "Violet", value: "#8b5cf6" },
  { name: "Bleu", value: "#3b82f6" },
  { name: "Cyan", value: "#06b6d4" },
  { name: "Émeraude", value: "#10b981" },
  { name: "Lime", value: "#84cc16" },
  { name: "Ambre", value: "#f59e0b" },
  { name: "Orange", value: "#f97316" },
  { name: "Rose", value: "#f43f5e" },
  { name: "Rubis", value: "#e11d48" },
  { name: "Fuchsia", value: "#d946ef" },
  { name: "Ardoise", value: "#64748b" },
];

export const BACKDROP_GRADIENTS: BackdropGradient[] = [
  {
    id: "aurora",
    name: "Aurore",
    css: "linear-gradient(135deg, #0f172a 0%, #312e81 34%, #6d28d9 66%, #be185d 100%)",
    swatch: "linear-gradient(135deg, #312e81, #6d28d9, #be185d)",
  },
  {
    id: "ocean",
    name: "Océan",
    css: "radial-gradient(120% 120% at 12% 8%, #38bdf8 0%, #0f766e 38%, #082f49 72%, #0b1220 100%)",
    swatch: "linear-gradient(135deg, #38bdf8, #0f766e, #0b1220)",
  },
  {
    id: "ember",
    name: "Braise",
    css: "radial-gradient(110% 110% at 80% 10%, #fb923c 0%, #b91c1c 42%, #431407 78%, #111014 100%)",
    swatch: "linear-gradient(135deg, #fb923c, #b91c1c, #111014)",
  },
  {
    id: "forest",
    name: "Forêt",
    css: "radial-gradient(120% 120% at 20% 10%, #4ade80 0%, #15803d 36%, #052e16 74%, #0a0f0c 100%)",
    swatch: "linear-gradient(135deg, #4ade80, #15803d, #0a0f0c)",
  },
  {
    id: "dusk",
    name: "Crépuscule",
    css: "linear-gradient(160deg, #1e1b4b 0%, #4c1d95 30%, #9d174d 62%, #f59e0b 100%)",
    swatch: "linear-gradient(160deg, #1e1b4b, #9d174d, #f59e0b)",
  },
  {
    id: "graphite",
    name: "Graphite",
    css: "radial-gradient(120% 120% at 50% 0%, #3f3f46 0%, #18181b 45%, #09090b 100%)",
    swatch: "linear-gradient(135deg, #52525b, #18181b)",
  },
  {
    id: "mist",
    name: "Brume",
    css: "radial-gradient(120% 120% at 25% 15%, #e2e8f0 0%, #a5b4fc 38%, #c7d2fe 62%, #eef2ff 100%)",
    swatch: "linear-gradient(135deg, #e2e8f0, #a5b4fc, #eef2ff)",
  },
];

export const DEFAULT_CUSTOMIZATION: ThemeCustomization = {
  version: 1,
  accent: null,
  radius: 8,
  glass: 82,
  glassBlur: 10,
  sidebarTransparent: false,
  backdrop: {
    kind: "none",
    gradient: "aurora",
    image: null,
    blur: 0,
    dim: 34,
    saturate: 108,
    position: "center",
  },
  logo: {
    mode: "workspace",
    image: null,
    name: "",
    shape: "rounded",
  },
};

const RADIUS_MIN = 0;
const RADIUS_MAX = 22;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeNumber(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
) {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return clamp(Math.round(parsed * 100) / 100, min, max);
}

function normalizeHexColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return /^#[0-9a-f]{6}$/i.test(trimmed) ? trimmed.toLowerCase() : null;
}

function normalizeImage(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (
    /^data:image\/(png|jpe?g|webp|gif|avif);base64,/i.test(trimmed) ||
    /^https?:\/\//i.test(trimmed) ||
    trimmed.startsWith("/")
  ) {
    return trimmed;
  }
  return null;
}

export function normalizeCustomization(input: unknown): ThemeCustomization {
  if (!isRecord(input)) return DEFAULT_CUSTOMIZATION;

  const backdropInput = isRecord(input.backdrop) ? input.backdrop : {};
  const logoInput = isRecord(input.logo) ? input.logo : {};

  const gradientId = BACKDROP_GRADIENTS.some(
    (gradient) => gradient.id === backdropInput.gradient,
  )
    ? (backdropInput.gradient as string)
    : DEFAULT_CUSTOMIZATION.backdrop.gradient;

  const kind: BackdropKind =
    backdropInput.kind === "gradient" || backdropInput.kind === "image"
      ? backdropInput.kind
      : "none";

  const mode: LogoMode =
    logoInput.mode === "custom" || logoInput.mode === "mark"
      ? logoInput.mode
      : "workspace";

  const shape: LogoShape =
    logoInput.shape === "circle" || logoInput.shape === "square"
      ? logoInput.shape
      : "rounded";

  const position: BackdropPosition =
    backdropInput.position === "top" || backdropInput.position === "bottom"
      ? backdropInput.position
      : "center";

  return {
    version: 1,
    accent: normalizeHexColor(input.accent),
    radius: normalizeNumber(
      input.radius,
      DEFAULT_CUSTOMIZATION.radius,
      RADIUS_MIN,
      RADIUS_MAX,
    ),
    glass: normalizeNumber(input.glass, DEFAULT_CUSTOMIZATION.glass, 40, 100),
    glassBlur: normalizeNumber(
      input.glassBlur,
      DEFAULT_CUSTOMIZATION.glassBlur,
      0,
      28,
    ),
    sidebarTransparent: input.sidebarTransparent === true,
    backdrop: {
      kind,
      gradient: gradientId,
      image: normalizeImage(backdropInput.image),
      blur: normalizeNumber(backdropInput.blur, 0, 0, 40),
      dim: normalizeNumber(
        backdropInput.dim,
        DEFAULT_CUSTOMIZATION.backdrop.dim,
        0,
        85,
      ),
      saturate: normalizeNumber(
        backdropInput.saturate,
        DEFAULT_CUSTOMIZATION.backdrop.saturate,
        40,
        160,
      ),
      position,
    },
    logo: {
      mode,
      image: normalizeImage(logoInput.image),
      name:
        typeof logoInput.name === "string"
          ? logoInput.name.slice(0, 24)
          : "",
      shape,
    },
  };
}

export function parseCustomization(raw: string | null): ThemeCustomization {
  if (!raw) return DEFAULT_CUSTOMIZATION;
  try {
    return normalizeCustomization(JSON.parse(raw));
  } catch {
    return DEFAULT_CUSTOMIZATION;
  }
}

export function serializeCustomization(customization: ThemeCustomization) {
  return JSON.stringify(customization);
}

export function gradientById(id: string): BackdropGradient {
  return (
    BACKDROP_GRADIENTS.find((gradient) => gradient.id === id) ??
    BACKDROP_GRADIENTS[0]
  );
}

export function isCustomizationActive(customization: ThemeCustomization) {
  return (
    customization.accent !== null ||
    customization.radius !== DEFAULT_CUSTOMIZATION.radius ||
    customization.backdrop.kind !== "none" ||
    customization.logo.mode !== "workspace"
  );
}

export function backdropLayer(customization: ThemeCustomization):
  | { type: "gradient"; value: string }
  | { type: "image"; value: string }
  | null {
  if (customization.backdrop.kind === "gradient") {
    return {
      type: "gradient",
      value: gradientById(customization.backdrop.gradient).css,
    };
  }
  if (customization.backdrop.kind === "image" && customization.backdrop.image) {
    return {
      type: "image",
      value: customization.backdrop.image,
    };
  }
  return null;
}

/* -------------------------------------------------------------------------- */
/*  Couleurs                                                                  */
/* -------------------------------------------------------------------------- */

interface RGB {
  r: number;
  g: number;
  b: number;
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

export function mixColors(base: string, target: string, ratio: number) {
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

function relativeLuminance(hex: string) {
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

function readThemeTokens(theme: string) {
  const probe = document.createElement("div");
  probe.setAttribute("data-theme", theme);
  probe.setAttribute(
    "style",
    "position:absolute;left:-9999px;top:0;width:0;height:0;overflow:hidden;visibility:hidden;pointer-events:none",
  );
  document.body.appendChild(probe);
  const computed = getComputedStyle(probe);
  const read = (name: string) => computed.getPropertyValue(name).trim();
  const tokens = {
    background: read("--background"),
    card: read("--card"),
    surface: read("--surface"),
    surfaceHover: read("--surface-hover"),
    surfaceStrong: read("--surface-strong"),
    muted: read("--muted"),
    border: read("--border"),
    borderStrong: read("--border-strong"),
    input: read("--input"),
    sidebar: read("--sidebar"),
    sidebarAccent: read("--sidebar-accent"),
    selection: read("--selection"),
  };
  probe.remove();
  return tokens;
}

const MANAGED_VARIABLES = [
  "--background",
  "--card",
  "--surface",
  "--surface-hover",
  "--surface-strong",
  "--muted",
  "--border",
  "--border-strong",
  "--input",
  "--sidebar",
  "--sidebar-accent",
  "--primary",
  "--primary-hover",
  "--primary-soft",
  "--primary-foreground",
  "--ring",
  "--selection",
  "--selection-foreground",
  "--radius-sm",
  "--radius-md",
  "--radius-lg",
  "--radius-xl",
  "--radius-2xl",
  "--radius-3xl",
  "--glass-blur",
];

export function applyThemeCustomization(
  theme: string,
  customization: ThemeCustomization,
  dark: boolean,
) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  for (const variable of MANAGED_VARIABLES) {
    root.style.removeProperty(variable);
  }
  root.removeAttribute("data-backdrop");

  if (customization.accent) {
    const accent = customization.accent;
    const hover = dark
      ? mixColors(accent, "#ffffff", 0.16)
      : mixColors(accent, "#000000", 0.14);
    const soft = dark
      ? mixColors(accent, "#0d0d12", 0.78)
      : mixColors(accent, "#ffffff", 0.88);
    const foreground =
      relativeLuminance(accent) > 0.62 ? "#111116" : "#ffffff";
    root.style.setProperty("--primary", accent);
    root.style.setProperty("--primary-hover", hover);
    root.style.setProperty("--primary-soft", soft);
    root.style.setProperty("--primary-foreground", foreground);
    root.style.setProperty("--ring", accent);
    root.style.setProperty(
      "--selection",
      dark ? mixColors(accent, "#0d0d12", 0.52) : mixColors(accent, "#ffffff", 0.72),
    );
    root.style.setProperty(
      "--selection-foreground",
      dark ? "#f6f5ff" : mixColors(accent, "#000000", 0.55),
    );
  }

  if (customization.radius !== DEFAULT_CUSTOMIZATION.radius) {
    const scale = customization.radius / DEFAULT_CUSTOMIZATION.radius;
    root.style.setProperty("--radius-sm", `${(0.25 * scale).toFixed(3)}rem`);
    root.style.setProperty("--radius-md", `${(0.375 * scale).toFixed(3)}rem`);
    root.style.setProperty("--radius-lg", `${(0.5 * scale).toFixed(3)}rem`);
    root.style.setProperty("--radius-xl", `${(0.75 * scale).toFixed(3)}rem`);
    root.style.setProperty("--radius-2xl", `${(1 * scale).toFixed(3)}rem`);
    root.style.setProperty("--radius-3xl", `${(1.5 * scale).toFixed(3)}rem`);
  }

  if (customization.backdrop.kind === "none") {
    return;
  }

  const base = readThemeTokens(theme);
  const alpha = clamp(customization.glass / 100, 0.4, 1);

  root.setAttribute("data-backdrop", customization.backdrop.kind);
  root.style.setProperty("--glass-blur", `${customization.glassBlur}px`);
  root.style.setProperty("--background", "transparent");
  root.style.setProperty("--card", rgba(base.card, alpha));
  root.style.setProperty("--surface", rgba(base.surface, alpha * 0.94));
  root.style.setProperty(
    "--surface-hover",
    rgba(base.surfaceHover, Math.min(1, alpha + 0.08)),
  );
  root.style.setProperty(
    "--surface-strong",
    rgba(base.surfaceStrong, Math.min(1, alpha + 0.14)),
  );
  root.style.setProperty("--muted", rgba(base.muted, Math.min(1, alpha + 0.04)));
  root.style.setProperty(
    "--border",
    rgba(base.border, Math.min(1, alpha + 0.16)),
  );
  root.style.setProperty(
    "--border-strong",
    rgba(base.borderStrong, Math.min(1, alpha + 0.26)),
  );
  root.style.setProperty(
    "--input",
    rgba(base.input, Math.min(1, alpha + 0.2)),
  );
  root.style.setProperty(
    "--sidebar",
    rgba(
      base.sidebar,
      customization.sidebarTransparent
        ? alpha * 0.48
        : Math.min(1, alpha + 0.12),
    ),
  );
  root.style.setProperty(
    "--sidebar-accent",
    rgba(base.sidebarAccent, Math.min(1, alpha + 0.06)),
  );
  root.style.setProperty(
    "--selection",
    rgba(base.selection, Math.min(1, alpha + 0.12)),
  );
}

/* -------------------------------------------------------------------------- */
/*  Fichiers                                                                  */
/* -------------------------------------------------------------------------- */

export async function imageFileToDataUrl(
  file: File,
  maxDimension: number,
  options: { quality?: number; type?: "image/jpeg" | "image/png" } = {},
): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Merci de choisir un fichier image.");
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error("L'image ne doit pas dépasser 12 Mo.");
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Lecture du fichier impossible."));
    reader.readAsDataURL(file);
  });

  if (file.type === "image/svg+xml") return dataUrl;

  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error("Image illisible."));
    element.src = dataUrl;
  });

  const scale = Math.min(
    1,
    maxDimension / Math.max(image.width || 1, image.height || 1),
  );
  if (scale === 1 && file.size < 700 * 1024) return dataUrl;

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round((image.width || 1) * scale));
  canvas.height = Math.max(1, Math.round((image.height || 1) * scale));
  const context = canvas.getContext("2d");
  if (!context) return dataUrl;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  const type = options.type ?? "image/jpeg";
  return canvas.toDataURL(type, options.quality ?? 0.84);
}

export function logoShapeClass(shape: LogoShape) {
  if (shape === "circle") return "rounded-full";
  if (shape === "square") return "rounded-none";
  return "rounded-[22%]";
}
