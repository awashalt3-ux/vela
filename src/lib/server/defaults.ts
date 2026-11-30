import type { StatusCategory } from "@/lib/types";

export const DEFAULT_STATUSES: Array<
  [name: string, category: StatusCategory, color: string, position: number]
> = [
  ["Backlog", "backlog", "#8f919a", 0],
  ["À faire", "unstarted", "#3b82f6", 1],
  ["En cours", "started", "#e0a11b", 2],
  ["En revue", "started", "#8b5cf6", 3],
  ["Terminé", "completed", "#2f9e6e", 4],
];

export const DEFAULT_LABELS: Array<[name: string, color: string]> = [
  ["Design", "#8b5cf6"],
  ["Frontend", "#3b82f6"],
  ["Bug", "#ef4444"],
  ["Recherche", "#14b8a6"],
  ["Contenu", "#f59e0b"],
  ["Infra", "#64748b"],
];

export const AVATAR_COLORS = [
  "indigo",
  "violet",
  "rose",
  "amber",
  "emerald",
  "blue",
  "teal",
  "slate",
  "plum",
] as const;

export type AvatarColor = (typeof AVATAR_COLORS)[number];
