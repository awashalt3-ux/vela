import {
  differenceInCalendarDays,
  endOfWeek,
  format,
  formatDistanceToNowStrict,
  isWithinInterval,
  parseISO,
  startOfDay,
} from "date-fns";
import { fr } from "date-fns/locale";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Priority, Role, StatusCategory, Task, TaskFilters } from "@/lib/types";

export { EMPTY_FILTERS } from "@/lib/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function uid(prefix = "id") {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${random}`;
}

export function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function projectKeyFromName(name: string) {
  const cleaned = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9 ]/g, " ")
    .trim();
  const word = cleaned.split(/\s+/)[0] ?? "PRJ";
  return word.slice(0, 3).toUpperCase().padEnd(3, "X");
}

export function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function pluralize(count: number, singular: string, plural?: string) {
  return `${count} ${count > 1 ? (plural ?? `${singular}s`) : singular}`;
}

/* -------------------------------------------------------------------------- */
/*  Date formatting                                                           */
/* -------------------------------------------------------------------------- */

export function toDate(value?: string | null) {
  if (!value) return null;
  try {
    const date = parseISO(value);
    // `parseISO` returns an Invalid Date instead of throwing for bad input;
    // letting it through crashes every date formatter.
    return Number.isNaN(date.getTime()) ? null : date;
  } catch {
    return null;
  }
}

export function formatDate(value?: string | null, pattern = "d MMM yyyy") {
  const date = toDate(value);
  if (!date) return "—";
  return format(date, pattern, { locale: fr });
}

export function formatDateInput(value?: string | null) {
  const date = toDate(value);
  if (!date) return "";
  return format(date, "yyyy-MM-dd");
}

export function formatDueDate(value?: string | null) {
  const date = toDate(value);
  if (!date) return "—";
  const diff = differenceInCalendarDays(startOfDay(date), startOfDay(new Date()));
  if (diff === 0) return "Aujourd'hui";
  if (diff === 1) return "Demain";
  if (diff === -1) return "Hier";
  if (date.getFullYear() === new Date().getFullYear()) {
    return format(date, "d MMM", { locale: fr });
  }
  return format(date, "d MMM yyyy", { locale: fr });
}

export function formatRelativeTime(value: string) {
  const date = toDate(value);
  if (!date) return "";
  const seconds = Math.abs(Date.now() - date.getTime()) / 1000;
  if (seconds < 45) return "à l'instant";
  const text = formatDistanceToNowStrict(date, {
    addSuffix: true,
    locale: fr,
  });
  return text
    .replace("heures", "h")
    .replace("heure", "h")
    .replace("minutes", "min")
    .replace("minute", "min")
    .replace("jours", "j")
    .replace("jour", "j")
    .replace("semaines", "sem.")
    .replace("semaine", "sem.")
    .replace("environ ", "~")
    .replace("moins d'une minute", "à l'instant");
}

export function isOverdue(task: Pick<Task, "dueDate" | "completedAt">) {
  if (!task.dueDate || task.completedAt) return false;
  const due = toDate(task.dueDate);
  if (!due) return false;
  return startOfDay(due).getTime() < startOfDay(new Date()).getTime();
}

export function isDueToday(task: Pick<Task, "dueDate">) {
  if (!task.dueDate) return false;
  const due = toDate(task.dueDate);
  if (!due) return false;
  return differenceInCalendarDays(startOfDay(due), startOfDay(new Date())) === 0;
}

export function isDueThisWeek(task: Pick<Task, "dueDate">) {
  if (!task.dueDate) return false;
  const due = toDate(task.dueDate);
  if (!due) return false;
  return isWithinInterval(due, {
    start: startOfDay(new Date()),
    end: endOfWeek(new Date(), { locale: fr }),
  });
}

export function dateInputToISO(value: string) {
  if (!value) return null;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day, 12, 0, 0).toISOString();
}

/* -------------------------------------------------------------------------- */
/*  Formatting                                                                */
/* -------------------------------------------------------------------------- */

export function formatBytes(bytes: number) {
  if (!bytes) return "0 Ko";
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} Mo`;
}

export function truncate(value: string, length = 80) {
  if (value.length <= length) return value;
  return `${value.slice(0, length).trim()}…`;
}

/* -------------------------------------------------------------------------- */
/*  Domain metadata                                                           */
/* -------------------------------------------------------------------------- */

export const PRIORITIES: Priority[] = [
  "urgent",
  "high",
  "medium",
  "low",
  "none",
];

export const PRIORITY_META: Record<
  Priority,
  { label: string; color: string; text: string; bg: string }
> = {
  urgent: {
    label: "Urgente",
    color: "#e5484d",
    text: "text-danger",
    bg: "bg-danger-soft",
  },
  high: {
    label: "Haute",
    color: "#d97706",
    text: "text-warning-text",
    bg: "bg-warning-soft",
  },
  medium: {
    label: "Moyenne",
    color: "#d5a021",
    text: "text-warning-text",
    bg: "bg-warning-soft",
  },
  low: {
    label: "Basse",
    color: "#8f919a",
    text: "text-muted-foreground",
    bg: "bg-muted",
  },
  none: {
    label: "Aucune",
    color: "#b1b3ba",
    text: "text-subtle",
    bg: "bg-muted",
  },
};

export const PRIORITY_ORDER: Record<Priority, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
  none: 4,
};

export const STATUS_META: Record<
  StatusCategory,
  { label: string; color: string }
> = {
  backlog: { label: "Backlog", color: "#8f919a" },
  unstarted: { label: "À faire", color: "#3b82f6" },
  started: { label: "En cours", color: "#e0a11b" },
  completed: { label: "Terminé", color: "#2f9e6e" },
  cancelled: { label: "Annulé", color: "#e5534b" },
};

export const ROLE_META: Record<
  Role,
  { label: string; description: string }
> = {
  owner: {
    label: "Propriétaire",
    description: "Contrôle total, y compris le nom et les membres de l'espace.",
  },
  admin: {
    label: "Administrateur",
    description: "Gère les projets, les tâches et les membres.",
  },
  member: {
    label: "Membre",
    description: "Crée et modifie les tâches et les commentaires.",
  },
  viewer: {
    label: "Lecteur",
    description: "Consultation seule : ne peut rien modifier.",
  },
};

export const ROLE_ORDER: Record<Role, number> = {
  owner: 0,
  admin: 1,
  member: 2,
  viewer: 3,
};

export type Capability =
  | "task:write"
  | "task:delete"
  | "comment:write"
  | "project:create"
  | "project:manage"
  | "label:manage"
  | "member:manage"
  | "workspace:manage";

/**
 * Une seule règle de permissions, partagée par le serveur et l'interface.
 * Le serveur reste l'autorité : l'interface ne fait que masquer ce qui sera
 * refusé.
 */
const ROLE_CAPABILITIES: Record<Role, Capability[]> = {
  owner: [
    "task:write",
    "task:delete",
    "comment:write",
    "project:create",
    "project:manage",
    "label:manage",
    "member:manage",
    "workspace:manage",
  ],
  admin: [
    "task:write",
    "task:delete",
    "comment:write",
    "project:create",
    "project:manage",
    "label:manage",
    "member:manage",
  ],
  member: ["task:write", "task:delete", "comment:write", "project:create"],
  viewer: [],
};

export function can(role: Role | undefined, capability: Capability) {
  if (!role) return false;
  return ROLE_CAPABILITIES[role].includes(capability);
}

export const PROJECT_COLORS = [
  "#6366f1",
  "#8b5cf6",
  "#ec4899",
  "#f43f5e",
  "#f59e0b",
  "#10b981",
  "#14b8a6",
  "#0ea5e9",
  "#64748b",
  "#1b1c20",
];

export const LABEL_COLORS = [
  "#6366f1",
  "#8b5cf6",
  "#ec4899",
  "#ef4444",
  "#f59e0b",
  "#10b981",
  "#14b8a6",
  "#3b82f6",
  "#64748b",
];

export const AVATAR_GRADIENTS: Record<string, string> = {
  indigo: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
  violet: "linear-gradient(135deg, #8b5cf6 0%, #d946ef 100%)",
  rose: "linear-gradient(135deg, #f43f5e 0%, #ec4899 100%)",
  amber: "linear-gradient(135deg, #f59e0b 0%, #f97316 100%)",
  emerald: "linear-gradient(135deg, #10b981 0%, #14b8a6 100%)",
  blue: "linear-gradient(135deg, #0ea5e9 0%, #6366f1 100%)",
  teal: "linear-gradient(135deg, #0d9488 0%, #06b6d4 100%)",
  slate: "linear-gradient(135deg, #64748b 0%, #475569 100%)",
  plum: "linear-gradient(135deg, #a855f7 0%, #6366f1 100%)",
};

export function avatarGradient(key: string) {
  return AVATAR_GRADIENTS[key] ?? AVATAR_GRADIENTS.indigo;
}

/* -------------------------------------------------------------------------- */
/*  Filtering & sorting                                                       */
/* -------------------------------------------------------------------------- */

export function hasActiveFilters(filters: TaskFilters) {
  return Boolean(
    filters.query ||
      filters.assigneeIds.length ||
      filters.priorities.length ||
      filters.labelIds.length ||
      filters.statusIds.length ||
      filters.due,
  );
}

export function countActiveFilters(filters: TaskFilters) {
  let count = 0;
  if (filters.assigneeIds.length) count++;
  if (filters.priorities.length) count++;
  if (filters.labelIds.length) count++;
  if (filters.statusIds.length) count++;
  if (filters.due) count++;
  return count;
}

export function filterTasks(tasks: Task[], filters: TaskFilters) {
  const query = filters.query.trim().toLowerCase();
  return tasks.filter((task) => {
    if (query) {
      const haystack = `${task.title} ${task.identifier} ${task.description}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    if (
      filters.assigneeIds.length &&
      !filters.assigneeIds.includes(task.assigneeId ?? "")
    ) {
      return false;
    }
    if (filters.priorities.length && !filters.priorities.includes(task.priority)) {
      return false;
    }
    if (
      filters.labelIds.length &&
      !filters.labelIds.some((id) => task.labelIds.includes(id))
    ) {
      return false;
    }
    if (filters.statusIds.length && !filters.statusIds.includes(task.statusId)) {
      return false;
    }
    if (filters.due) {
      if (filters.due === "none" && task.dueDate) return false;
      if (filters.due === "overdue" && !isOverdue(task)) return false;
      if (filters.due === "today" && !isDueToday(task)) return false;
      if (filters.due === "week" && !isDueThisWeek(task)) return false;
    }
    return true;
  });
}

export function sortByPosition(tasks: Task[]) {
  return [...tasks].sort((a, b) => a.position - b.position);
}

export function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return (
    tag === "input" ||
    tag === "textarea" ||
    tag === "select" ||
    target.isContentEditable
  );
}

export function getGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return "Bonjour";
  if (hour < 18) return "Bon après-midi";
  return "Bonsoir";
}
