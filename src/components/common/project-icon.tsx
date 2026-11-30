import {
  Camera,
  Globe2,
  Layers3,
  Megaphone,
  Palette,
  Rocket,
  Smartphone,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import type { Project, ProjectIconName } from "@/lib/types";
import { cn } from "@/lib/utils";

export const PROJECT_ICONS: Record<ProjectIconName, LucideIcon> = {
  globe: Globe2,
  smartphone: Smartphone,
  palette: Palette,
  megaphone: Megaphone,
  layers: Layers3,
  sparkles: Sparkles,
  rocket: Rocket,
  camera: Camera,
};

export const PROJECT_ICON_OPTIONS: Array<{
  value: ProjectIconName;
  label: string;
  icon: LucideIcon;
}> = [
  { value: "globe", label: "Web", icon: Globe2 },
  { value: "smartphone", label: "Mobile", icon: Smartphone },
  { value: "palette", label: "Design", icon: Palette },
  { value: "megaphone", label: "Marketing", icon: Megaphone },
  { value: "layers", label: "Produit", icon: Layers3 },
  { value: "sparkles", label: "Créatif", icon: Sparkles },
  { value: "rocket", label: "Lancement", icon: Rocket },
  { value: "camera", label: "Média", icon: Camera },
];

export function ProjectIcon({
  project,
  size = 22,
  className,
}: {
  project: Pick<Project, "icon" | "color" | "name">;
  size?: number;
  className?: string;
}) {
  const Icon = PROJECT_ICONS[project.icon] ?? Layers3;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-[6px] text-white",
        className,
      )}
      style={{
        width: size,
        height: size,
        background: `linear-gradient(145deg, ${project.color} 0%, ${project.color}dd 100%)`,
        boxShadow:
          "inset 0 0 0 1px rgba(255,255,255,0.16), 0 1px 2px rgb(var(--shadow-rgb)/0.12)",
      }}
      title={project.name}
    >
      <Icon
        style={{ width: size * 0.56, height: size * 0.56 }}
        strokeWidth={2}
      />
    </span>
  );
}

export function ProjectGlyph({
  icon,
  color,
  size = 32,
  className,
}: {
  icon: ProjectIconName;
  color: string;
  size?: number;
  className?: string;
}) {
  const Icon = PROJECT_ICONS[icon] ?? Layers3;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-[8px] text-white",
        className,
      )}
      style={{
        width: size,
        height: size,
        background: `linear-gradient(145deg, ${color} 0%, ${color}dd 100%)`,
        boxShadow:
          "inset 0 0 0 1px rgba(255,255,255,0.16), 0 1px 2px rgb(var(--shadow-rgb)/0.12)",
      }}
    >
      <Icon
        style={{ width: size * 0.52, height: size * 0.52 }}
        strokeWidth={2}
      />
    </span>
  );
}
