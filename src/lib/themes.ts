import { CUSTOM_THEMES_STORAGE_KEY } from "@/lib/custom-themes";

export const THEME_STORAGE_KEY = "vela.theme";

export type ThemeMode = "light" | "dark" | "system";

export type BuiltinThemeId =
  | "system"
  | "light"
  | "dark"
  | "frost"
  | "catppuccin-latte"
  | "catppuccin-frappe"
  | "catppuccin-macchiato"
  | "catppuccin-mocha"
  | "nord"
  | "gruvbox-dark"
  | "gruvbox-light";

export type ThemeId = BuiltinThemeId | `custom-${string}`;

export interface ThemeDefinition {
  id: BuiltinThemeId;
  name: string;
  description: string;
  mode: ThemeMode;
  accent: string;
  background: string;
}

export const THEMES: ThemeDefinition[] = [
  {
    id: "system",
    name: "Système",
    description: "Suit automatiquement le thème clair ou sombre de votre appareil.",
    mode: "system",
    accent: "#5b5bd6",
    background: "#fafafb",
  },
  {
    id: "light",
    name: "Clair",
    description: "Un fond blanc net et des accents indigo sobres.",
    mode: "light",
    accent: "#5b5bd6",
    background: "#ffffff",
  },
  {
    id: "dark",
    name: "Sombre",
    description: "Un gris profond et neutre, pensé pour les longues sessions.",
    mode: "dark",
    accent: "#818cf8",
    background: "#0f1013",
  },
  {
    id: "frost",
    name: "Frost",
    description: "Des brumes glacées, des bleus polaires et une lumière douce.",
    mode: "light",
    accent: "#3f7fa8",
    background: "#eef4f8",
  },
  {
    id: "catppuccin-latte",
    name: "Catppuccin Latte",
    description: "La déclinaison claire et crème de Catppuccin.",
    mode: "light",
    accent: "#8839ef",
    background: "#eff1f5",
  },
  {
    id: "catppuccin-frappe",
    name: "Catppuccin Frappé",
    description: "Catppuccin frais et doux, entre clarté et profondeur.",
    mode: "dark",
    accent: "#babbf1",
    background: "#292c3c",
  },
  {
    id: "catppuccin-macchiato",
    name: "Catppuccin Macchiato",
    description: "Un Catppuccin plus dense, aux tons bleutés.",
    mode: "dark",
    accent: "#b7bdf8",
    background: "#1e2030",
  },
  {
    id: "catppuccin-mocha",
    name: "Catppuccin Mocha",
    description: "Le Catppuccin sombre iconique, chaud et enveloppant.",
    mode: "dark",
    accent: "#cba6f7",
    background: "#181825",
  },
  {
    id: "nord",
    name: "Nord",
    description: "La palette arctique bleu-gris inspirée de Nord.",
    mode: "dark",
    accent: "#88c0d0",
    background: "#2e3440",
  },
  {
    id: "gruvbox-dark",
    name: "Gruvbox Dark",
    description: "Le Classique Gruvbox : gris chauds, jaune doux et orange.",
    mode: "dark",
    accent: "#fabd2f",
    background: "#282828",
  },
  {
    id: "gruvbox-light",
    name: "Gruvbox Light",
    description: "La variante papier de Gruvbox, crème et terre cuite.",
    mode: "light",
    accent: "#af3a03",
    background: "#fbf1c7",
  },
];

export const THEME_IDS = THEMES.map((theme) => theme.id);

const DARK_THEME_IDS = THEMES.filter((theme) => theme.mode === "dark").map(
  (theme) => theme.id,
);

export const DEFAULT_THEME_ID: ThemeId = "system";

export const THEME_COLORS: Record<Exclude<BuiltinThemeId, "system">, string> = {
  light: "#ffffff",
  dark: "#0f1013",
  frost: "#eef4f8",
  "catppuccin-latte": "#e6e9ef",
  "catppuccin-frappe": "#292c3c",
  "catppuccin-macchiato": "#1e2030",
  "catppuccin-mocha": "#181825",
  nord: "#2e3440",
  "gruvbox-dark": "#282828",
  "gruvbox-light": "#fbf1c7",
};

export function isThemeId(value: string | null | undefined): value is ThemeId {
  return Boolean(
    value &&
      (THEME_IDS.includes(value as BuiltinThemeId) ||
        value.startsWith("custom-")),
  );
}

export function isDarkTheme(theme: string | null | undefined): boolean {
  return Boolean(theme && DARK_THEME_IDS.includes(theme as BuiltinThemeId));
}

export const THEME_INIT_SCRIPT = `(function(){try{
var themeKey="${THEME_STORAGE_KEY}",customKey="${CUSTOM_THEMES_STORAGE_KEY}";
var read=function(k){try{return window.localStorage.getItem(k)}catch(e){return null}};
var theme=read(themeKey)||"${DEFAULT_THEME_ID}";
var custom=[];try{var raw=read(customKey);if(raw)custom=JSON.parse(raw)}catch(e){}
if(!custom||typeof custom.length!=="number")custom=[];
var ids=${JSON.stringify(THEME_IDS)};
var darkIds=${JSON.stringify(DARK_THEME_IDS)};
var colors=${JSON.stringify(THEME_COLORS)};
var match=null;
for(var i=0;i<custom.length;i++){var item=custom[i];if(item&&item.id===theme){match=item;break}}
if(ids.indexOf(theme)===-1&&!match){theme="${DEFAULT_THEME_ID}"}
if(custom.length){
var css="";
for(var j=0;j<custom.length;j++){
var t=custom[j];if(!t||typeof t.id!=="string"||!t.tokens)continue;
css+='[data-theme="'+t.id+'"]{';
for(var name in t.tokens){if(Object.prototype.hasOwnProperty.call(t.tokens,name)){css+=name+":"+t.tokens[name]+";"}}
css+="color-scheme:"+(t.mode==="dark"?"dark":"light")+"}";
}
var style=document.getElementById("vela-custom-themes");
if(!style){style=document.createElement("style");style.id="vela-custom-themes";document.head.appendChild(style)}
style.textContent=css;
}
var dark=false;
if(theme==="system"){dark=window.matchMedia("(prefers-color-scheme: dark)").matches}
else if(match){dark=match.mode==="dark"}
else{dark=darkIds.indexOf(theme)!==-1}
var resolved=theme==="system"?(dark?"dark":"light"):theme;
var root=document.documentElement;
root.setAttribute("data-theme",resolved);
root.setAttribute("data-theme-preference",theme);
root.setAttribute("data-color-scheme",dark?"dark":"light");
root.style.colorScheme=dark?"dark":"light";
var color=match&&match.tokens?match.tokens["--background"]:colors[resolved];
var meta=document.querySelector('meta[name="theme-color"]');
if(meta){meta.setAttribute("content",color||"#ffffff")}
}catch(e){}})();`;
