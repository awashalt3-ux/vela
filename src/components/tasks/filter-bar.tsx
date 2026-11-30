"use client";

import { Check, Search, SlidersHorizontal, X } from "lucide-react";
import type { TaskFilters } from "@/lib/types";
import {
  EMPTY_FILTERS,
  PRIORITIES,
  PRIORITY_META,
  cn,
  countActiveFilters,
  hasActiveFilters,
} from "@/lib/utils";
import { useWorkspace } from "@/components/workspace-provider";
import { PriorityIcon, StatusIcon } from "@/components/common/icons";
import { UserAvatar } from "@/components/common/user-avatar";
import { LabelDot, LabelPill } from "@/components/common/label-pill";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export function SearchInput({
  filters,
  onChange,
}: {
  filters: TaskFilters;
  onChange: (next: TaskFilters) => void;
}) {
  return (
    <div className="relative w-[190px] max-w-full shrink">
      <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-subtle" strokeWidth={1.9} />
      <Input
        value={filters.query}
        onChange={(event) =>
          onChange({ ...filters, query: event.target.value })
        }
        placeholder="Rechercher…"
        className="h-7 border-border bg-card pl-7 pr-6 text-[11.5px] shadow-none"
        aria-label="Rechercher une tâche"
      />
      {filters.query ? (
        <button
          onClick={() => onChange({ ...filters, query: "" })}
          className="absolute right-1 top-1/2 flex size-5 -translate-y-1/2 items-center justify-center rounded text-subtle transition hover:bg-surface-hover hover:text-foreground"
          aria-label="Effacer la recherche"
        >
          <X className="size-3" />
        </button>
      ) : null}
    </div>
  );
}

export function FilterButton({
  filters,
  onChange,
}: {
  filters: TaskFilters;
  onChange: (next: TaskFilters) => void;
}) {
  const { activeMembers, labels, statuses } = useWorkspace();
  const count = countActiveFilters(filters);

  function toggle<K extends keyof TaskFilters>(
    key: K,
    value: TaskFilters[K] extends Array<infer T> ? T : never,
  ) {
    const current = filters[key] as unknown as string[];
    if (!Array.isArray(current)) return;
    const next = current.includes(value as unknown as string)
      ? current.filter((item) => item !== value)
      : [...current, value as unknown as string];
    onChange({ ...filters, [key]: next } as TaskFilters);
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          className={cn(
            "flex h-7 items-center gap-1.5 rounded-md border border-border bg-card px-2 text-[11.5px] font-medium text-muted-foreground transition hover:border-border-strong hover:text-foreground",
            count > 0 && "border-primary/25 bg-primary-soft/60 text-primary hover:text-primary",
          )}
        >
          <SlidersHorizontal className="size-3.5" strokeWidth={1.9} />
          <span className="hidden sm:inline">Filtres</span>
          {count > 0 ? (
            <span className="flex size-4 items-center justify-center rounded bg-primary/12 text-[9.5px] font-semibold">
              {count}
            </span>
          ) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[330px] overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
          <span className="text-[12px] font-semibold">Filtres</span>
          {hasActiveFilters(filters) ? (
            <button
              onClick={() => onChange({ ...EMPTY_FILTERS, query: filters.query })}
              className="text-[10.5px] font-medium text-subtle transition hover:text-foreground"
            >
              Tout effacer
            </button>
          ) : null}
        </div>
        <div className="max-h-[420px] overflow-y-auto p-2">
          <FilterSection label="Assignés">
            {activeMembers.map((member) => {
              const checked = filters.assigneeIds.includes(member.id);
              return (
                <FilterCheckRow
                  key={member.id}
                  checked={checked}
                  onClick={() => toggle("assigneeIds", member.id as never)}
                >
                  <UserAvatar member={member} size={19} />
                  <span className="truncate">{member.name}</span>
                </FilterCheckRow>
              );
            })}
          </FilterSection>

          <FilterSection label="Priorité">
            {PRIORITIES.filter((priority) => priority !== "none").map(
              (priority) => {
                const checked = filters.priorities.includes(priority);
                return (
                  <FilterCheckRow
                    key={priority}
                    checked={checked}
                    onClick={() => toggle("priorities", priority as never)}
                  >
                    <PriorityIcon priority={priority} />
                    <span>{PRIORITY_META[priority].label}</span>
                  </FilterCheckRow>
                );
              },
            )}
          </FilterSection>

          <FilterSection label="Libellés">
            <div className="flex flex-wrap gap-1.5 pb-1">
              {labels.map((label) => {
                const checked = filters.labelIds.includes(label.id);
                return (
                  <button
                    key={label.id}
                    onClick={() => toggle("labelIds", label.id as never)}
                    className={cn(
                      "inline-flex h-[23px] items-center gap-1.5 rounded-full border px-2 text-[10.5px] font-medium transition",
                      checked
                        ? "border-transparent bg-accent text-foreground"
                        : "border-border bg-card text-subtle hover:border-border-strong hover:text-foreground",
                    )}
                  >
                    {checked ? (
                      <Check className="size-2.5 text-primary" strokeWidth={3} />
                    ) : (
                      <LabelDot color={label.color} />
                    )}
                    {label.name}
                  </button>
                );
              })}
            </div>
          </FilterSection>

          <FilterSection label="Statut">
            {statuses.map((status) => {
              const checked = filters.statusIds.includes(status.id);
              return (
                <FilterCheckRow
                  key={status.id}
                  checked={checked}
                  onClick={() => toggle("statusIds", status.id as never)}
                >
                  <StatusIcon status={status} />
                  <span>{status.name}</span>
                </FilterCheckRow>
              );
            })}
          </FilterSection>

          <FilterSection label="Échéance">
            {[
              { value: "overdue", label: "En retard" },
              { value: "today", label: "Aujourd'hui" },
              { value: "week", label: "Cette semaine" },
              { value: "none", label: "Sans échéance" },
            ].map((option) => {
              const checked = filters.due === option.value;
              return (
                <FilterCheckRow
                  key={option.value}
                  checked={checked}
                  onClick={() =>
                    onChange({
                      ...filters,
                      due: checked
                        ? null
                        : (option.value as TaskFilters["due"]),
                    })
                  }
                >
                  <span>{option.label}</span>
                </FilterCheckRow>
              );
            })}
          </FilterSection>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function FilterSection({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border-b border-border/70 px-1 py-2 last:border-b-0">
      <div className="mb-1 px-1 text-[10px] font-medium uppercase tracking-[0.07em] text-subtle">
        {label}
      </div>
      <div className="flex flex-col gap-px">{children}</div>
    </div>
  );
}

function FilterCheckRow({
  checked,
  onClick,
  children,
}: {
  checked: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className="flex h-7 items-center gap-2 rounded-md px-1.5 text-left text-[11.5px] text-foreground/85 transition hover:bg-accent"
    >
      <Checkbox checked={checked} className="pointer-events-none size-[14px]" />
      <span className="flex min-w-0 flex-1 items-center gap-2 truncate">
        {children}
      </span>
    </button>
  );
}

export function FilterChips({
  filters,
  onChange,
}: {
  filters: TaskFilters;
  onChange: (next: TaskFilters) => void;
}) {
  const { memberById, labelById, statusById } = useWorkspace();
  if (!hasActiveFilters(filters) || !countActiveFilters(filters)) return null;

  const chips: Array<{ key: string; label: React.ReactNode; clear: () => void }> =
    [];

  for (const id of filters.assigneeIds) {
    const member = memberById(id);
    if (!member) continue;
    chips.push({
      key: `assignee-${id}`,
      label: (
        <>
          <UserAvatar member={member} size={14} />
          {member.name.split(" ")[0]}
        </>
      ),
      clear: () =>
        onChange({
          ...filters,
          assigneeIds: filters.assigneeIds.filter((item) => item !== id),
        }),
    });
  }

  for (const priority of filters.priorities) {
    chips.push({
      key: `priority-${priority}`,
      label: (
        <>
          <PriorityIcon priority={priority} />
          {PRIORITY_META[priority].label}
        </>
      ),
      clear: () =>
        onChange({
          ...filters,
          priorities: filters.priorities.filter((item) => item !== priority),
        }),
    });
  }

  for (const id of filters.labelIds) {
    const label = labelById(id);
    if (!label) continue;
    chips.push({
      key: `label-${id}`,
      label: <LabelPill label={label} size="sm" />,
      clear: () =>
        onChange({
          ...filters,
          labelIds: filters.labelIds.filter((item) => item !== id),
        }),
    });
  }

  for (const id of filters.statusIds) {
    const status = statusById(id);
    if (!status) continue;
    chips.push({
      key: `status-${id}`,
      label: (
        <>
          <StatusIcon status={status} size={12} />
          {status.name}
        </>
      ),
      clear: () =>
        onChange({
          ...filters,
          statusIds: filters.statusIds.filter((item) => item !== id),
        }),
    });
  }

  if (filters.due) {
    const labels = {
      overdue: "En retard",
      today: "Aujourd'hui",
      week: "Cette semaine",
      none: "Sans échéance",
    };
    chips.push({
      key: `due-${filters.due}`,
      label: labels[filters.due],
      clear: () => onChange({ ...filters, due: null }),
    });
  }

  return (
    <div className="flex min-h-9 items-center gap-1.5 overflow-x-auto border-b border-border bg-card px-4 py-1.5 scrollbar-none md:px-6">
      <span className="shrink-0 text-[10px] font-medium uppercase tracking-[0.06em] text-subtle">
        Filtres
      </span>
      {chips.map((chip) => (
        <span
          key={chip.key}
          className="inline-flex h-[23px] shrink-0 items-center gap-1 rounded-md border border-border bg-card pl-1.5 pr-0.5 text-[10.5px] font-medium text-foreground/80 shadow-[0_1px_1px_rgb(var(--shadow-rgb)/0.02)]"
        >
          {chip.label}
          <button
            onClick={chip.clear}
            className="ml-0.5 flex size-4 items-center justify-center rounded text-subtle transition hover:bg-surface-hover hover:text-foreground"
            aria-label="Retirer le filtre"
          >
            <X className="size-2.5" />
          </button>
        </span>
      ))}
      <button
        onClick={() => onChange({ ...EMPTY_FILTERS, query: filters.query })}
        className="ml-1 shrink-0 text-[10.5px] font-medium text-subtle transition hover:text-foreground"
      >
        Tout effacer
      </button>
    </div>
  );
}
