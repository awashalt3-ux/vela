"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  DEFAULT_THEME_ID,
  THEME_COLORS,
  THEME_STORAGE_KEY,
  isDarkTheme,
  isThemeId,
  type BuiltinThemeId,
  type ThemeId,
} from "@/lib/themes";
import {
  CUSTOMIZATION_EVENT,
  CUSTOMIZATION_STORAGE_KEY,
  DEFAULT_CUSTOMIZATION,
  applyThemeCustomization,
  normalizeCustomization,
  parseCustomization,
  serializeCustomization,
  type ThemeCustomization,
} from "@/lib/theme-customization";
import {
  CUSTOM_THEMES_EVENT,
  CUSTOM_THEMES_STORAGE_KEY,
  applyCustomThemeStyles,
  findCustomTheme,
  normalizeCustomTheme,
  parseCustomThemes,
  type CustomThemeRecord,
} from "@/lib/custom-themes";

type ResolvedThemeId = string;

interface ThemeEditorRequest {
  target: string | null;
  nonce: number;
}

interface ThemeContextValue {
  theme: ThemeId;
  resolvedTheme: ResolvedThemeId;
  resolvedIsDark: boolean;
  setTheme: (theme: ThemeId) => void;
  customization: ThemeCustomization;
  setCustomization: (next: ThemeCustomization) => void;
  updateCustomization: (
    updater: (current: ThemeCustomization) => ThemeCustomization,
  ) => void;
  resetCustomization: () => void;
  customThemes: CustomThemeRecord[];
  saveCustomTheme: (theme: CustomThemeRecord) => void;
  deleteCustomTheme: (id: string) => void;
  themeEditorRequest: ThemeEditorRequest | null;
  openThemeEditor: (target?: string | null) => void;
  closeThemeEditor: () => void;
  themeManagerOpen: boolean;
  setThemeManagerOpen: (open: boolean) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const THEME_CHANGE_EVENT = "vela-theme-change";
const DARK_QUERY = "(prefers-color-scheme: dark)";

function subscribeTheme(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(THEME_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(THEME_CHANGE_EVENT, onChange);
  };
}

function getThemeSnapshot(): ThemeId {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeId(stored) ? stored : DEFAULT_THEME_ID;
  } catch {
    return DEFAULT_THEME_ID;
  }
}

function getThemeServerSnapshot(): ThemeId {
  return DEFAULT_THEME_ID;
}

let cachedCustomizationRaw: string | null | undefined;
let cachedCustomization: ThemeCustomization = DEFAULT_CUSTOMIZATION;

function subscribeCustomization(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === CUSTOMIZATION_STORAGE_KEY) {
      cachedCustomizationRaw = undefined;
      onChange();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CUSTOMIZATION_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CUSTOMIZATION_EVENT, onChange);
  };
}

function getCustomizationSnapshot(): ThemeCustomization {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(CUSTOMIZATION_STORAGE_KEY);
  } catch {
    raw = null;
  }
  if (raw === cachedCustomizationRaw) return cachedCustomization;
  cachedCustomizationRaw = raw;
  cachedCustomization = parseCustomization(raw);
  return cachedCustomization;
}

function getCustomizationServerSnapshot(): ThemeCustomization {
  return DEFAULT_CUSTOMIZATION;
}

let cachedCustomThemesRaw: string | null | undefined;
let cachedCustomThemes: CustomThemeRecord[] = [];
const EMPTY_CUSTOM_THEMES: CustomThemeRecord[] = [];

function subscribeCustomThemes(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === CUSTOM_THEMES_STORAGE_KEY) {
      cachedCustomThemesRaw = undefined;
      onChange();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CUSTOM_THEMES_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CUSTOM_THEMES_EVENT, onChange);
  };
}

function getCustomThemesSnapshot(): CustomThemeRecord[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(CUSTOM_THEMES_STORAGE_KEY);
  } catch {
    raw = null;
  }
  if (raw === cachedCustomThemesRaw) return cachedCustomThemes;
  cachedCustomThemesRaw = raw;
  cachedCustomThemes = parseCustomThemes(raw);
  return cachedCustomThemes;
}

function getCustomThemesServerSnapshot(): CustomThemeRecord[] {
  return EMPTY_CUSTOM_THEMES;
}

function subscribeSystemTheme(onChange: () => void) {
  const media = window.matchMedia(DARK_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function getSystemThemeSnapshot() {
  return window.matchMedia(DARK_QUERY).matches;
}

function getSystemThemeServerSnapshot() {
  return false;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme doit être utilisé dans ThemeProvider.");
  }
  return context;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getThemeSnapshot,
    getThemeServerSnapshot,
  );
  const customization = useSyncExternalStore(
    subscribeCustomization,
    getCustomizationSnapshot,
    getCustomizationServerSnapshot,
  );
  const customThemes = useSyncExternalStore(
    subscribeCustomThemes,
    getCustomThemesSnapshot,
    getCustomThemesServerSnapshot,
  );
  const systemDark = useSyncExternalStore(
    subscribeSystemTheme,
    getSystemThemeSnapshot,
    getSystemThemeServerSnapshot,
  );
  const [themeManagerOpen, setThemeManagerOpen] = useState(false);
  const [themeEditorRequest, setThemeEditorRequest] =
    useState<ThemeEditorRequest | null>(null);

  const activeCustom = findCustomTheme(customThemes, theme);
  const staleCustom =
    theme.startsWith("custom-") && activeCustom === undefined;

  const resolvedTheme: ResolvedThemeId = staleCustom
    ? systemDark
      ? "dark"
      : "light"
    : theme === "system"
      ? systemDark
        ? "dark"
        : "light"
      : theme;

  const resolvedIsDark = staleCustom
    ? systemDark
    : theme === "system"
      ? systemDark
      : activeCustom
        ? activeCustom.mode === "dark"
        : isDarkTheme(theme);

  useEffect(() => {
    applyCustomThemeStyles(customThemes);
    const root = document.documentElement;
    root.setAttribute("data-theme", resolvedTheme);
    root.setAttribute("data-theme-preference", theme);
    root.setAttribute("data-color-scheme", resolvedIsDark ? "dark" : "light");
    root.style.colorScheme = resolvedIsDark ? "dark" : "light";
    applyThemeCustomization(resolvedTheme, customization, resolvedIsDark);

    const meta = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]',
    );
    if (meta) {
      const baseColor =
        THEME_COLORS[resolvedTheme as Exclude<BuiltinThemeId, "system">] ??
        THEME_COLORS.light;
      meta.content =
        customization.accent ??
        activeCustom?.tokens["--background"] ??
        baseColor;
    }
  }, [
    resolvedTheme,
    resolvedIsDark,
    theme,
    customization,
    customThemes,
    activeCustom,
  ]);

  const setTheme = useCallback((next: ThemeId) => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Local storage can be unavailable in private modes.
    }
    const custom = findCustomTheme(getCustomThemesSnapshot(), next);
    const dark =
      next === "system"
        ? window.matchMedia(DARK_QUERY).matches
        : custom
          ? custom.mode === "dark"
          : isDarkTheme(next);
    const resolved = next === "system" ? (dark ? "dark" : "light") : next;
    const root = document.documentElement;
    root.setAttribute("data-theme", resolved);
    root.setAttribute("data-theme-preference", next);
    root.setAttribute("data-color-scheme", dark ? "dark" : "light");
    root.style.colorScheme = dark ? "dark" : "light";
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
  }, []);

  const setCustomization = useCallback((next: ThemeCustomization) => {
    const normalized = normalizeCustomization(next);
    cachedCustomizationRaw = serializeCustomization(normalized);
    cachedCustomization = normalized;
    try {
      window.localStorage.setItem(
        CUSTOMIZATION_STORAGE_KEY,
        cachedCustomizationRaw,
      );
    } catch {
      // Local storage can be unavailable or full.
    }
    window.dispatchEvent(new Event(CUSTOMIZATION_EVENT));
  }, []);

  const updateCustomization = useCallback(
    (updater: (current: ThemeCustomization) => ThemeCustomization) => {
      setCustomization(updater(getCustomizationSnapshot()));
    },
    [setCustomization],
  );

  const resetCustomization = useCallback(() => {
    setCustomization(DEFAULT_CUSTOMIZATION);
  }, [setCustomization]);

  const persistCustomThemes = useCallback((next: CustomThemeRecord[]) => {
    const raw = JSON.stringify(next);
    cachedCustomThemesRaw = raw;
    cachedCustomThemes = next;
    try {
      window.localStorage.setItem(CUSTOM_THEMES_STORAGE_KEY, raw);
    } catch {
      // Local storage can be unavailable or full.
    }
    window.dispatchEvent(new Event(CUSTOM_THEMES_EVENT));
  }, []);

  const saveCustomTheme = useCallback(
    (record: CustomThemeRecord) => {
      const normalized = normalizeCustomTheme(record);
      if (!normalized) return;
      const current = getCustomThemesSnapshot();
      const exists = current.some((item) => item.id === normalized.id);
      persistCustomThemes(
        exists
          ? current.map((item) =>
              item.id === normalized.id ? normalized : item,
            )
          : [...current, normalized],
      );
    },
    [persistCustomThemes],
  );

  const deleteCustomTheme = useCallback(
    (id: string) => {
      const next = getCustomThemesSnapshot().filter(
        (item) => item.id !== id,
      );
      persistCustomThemes(next);
      if (theme === id) setTheme(DEFAULT_THEME_ID);
    },
    [persistCustomThemes, setTheme, theme],
  );

  const openThemeEditor = useCallback((target: string | null = null) => {
    setThemeManagerOpen(true);
    setThemeEditorRequest({ target, nonce: Date.now() });
  }, []);

  const closeThemeEditor = useCallback(() => {
    setThemeEditorRequest(null);
  }, []);

  const value = useMemo(
    () => ({
      theme,
      resolvedTheme,
      resolvedIsDark,
      setTheme,
      customization,
      setCustomization,
      updateCustomization,
      resetCustomization,
      customThemes,
      saveCustomTheme,
      deleteCustomTheme,
      themeEditorRequest,
      openThemeEditor,
      closeThemeEditor,
      themeManagerOpen,
      setThemeManagerOpen,
    }),
    [
      theme,
      resolvedTheme,
      resolvedIsDark,
      setTheme,
      customization,
      setCustomization,
      updateCustomization,
      resetCustomization,
      customThemes,
      saveCustomTheme,
      deleteCustomTheme,
      themeEditorRequest,
      openThemeEditor,
      closeThemeEditor,
      themeManagerOpen,
    ],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
