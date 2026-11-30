"use client";

import { useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import type { Status, Task } from "@/lib/types";
import { cn, sortByPosition } from "@/lib/utils";
import { useWorkspace, useWorkspaceUI } from "@/components/workspace-provider";
import { useMoveTask } from "@/lib/data/queries";
import { StatusIcon } from "@/components/common/icons";
import { TaskCard, TaskDragPreview } from "@/components/board/task-card";

export function KanbanBoard({
  projectId,
  tasks,
}: {
  projectId: string;
  tasks: Task[];
}) {
  const { statuses, can } = useWorkspace();
  const { openCreateTask } = useWorkspaceUI();
  const moveTask = useMoveTask();
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [overColumnId, setOverColumnId] = useState<string | null>(null);
  const canWrite = can("task:write");

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 180, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const grouped = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const status of statuses) {
      map.set(
        status.id,
        sortByPosition(tasks.filter((task) => task.statusId === status.id)),
      );
    }
    return map;
  }, [statuses, tasks]);

  const activeTask = activeTaskId
    ? tasks.find((task) => task.id === activeTaskId)
    : undefined;

  function resolveTargetStatus(event: DragOverEvent | DragEndEvent) {
    const over = event.over;
    if (!over) return null;
    const data = over.data.current as
      | { type?: string; statusId?: string }
      | undefined;
    return data?.statusId ?? null;
  }

  function onDragStart(event: DragStartEvent) {
    setActiveTaskId(String(event.active.id));
  }

  function onDragOver(event: DragOverEvent) {
    setOverColumnId(resolveTargetStatus(event));
  }

  function onDragEnd(event: DragEndEvent) {
    setActiveTaskId(null);
    setOverColumnId(null);
    const { active, over } = event;
    if (!over || !canWrite) return;

    const task = tasks.find((item) => item.id === active.id);
    if (!task) return;

    const targetStatusId = resolveTargetStatus(event);
    if (!targetStatusId) return;

    const overId = String(over.id);
    const isOverTask = !overId.startsWith("column:");

    let reordered: Task[] = [];
    if (isOverTask) {
      if (targetStatusId === task.statusId) {
        const columnTasks = sortByPosition(
          tasks.filter((item) => item.statusId === task.statusId),
        );
        const oldIndex = columnTasks.findIndex((item) => item.id === task.id);
        const newIndex = columnTasks.findIndex((item) => item.id === overId);
        if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) return;
        reordered = arrayMove(columnTasks, oldIndex, newIndex);
      } else {
        const targetTasks = sortByPosition(
          tasks.filter(
            (item) =>
              item.statusId === targetStatusId && item.id !== task.id,
          ),
        );
        const overIndex = targetTasks.findIndex((item) => item.id === overId);
        const insertIndex = overIndex < 0 ? targetTasks.length : overIndex;
        reordered = [
          ...targetTasks.slice(0, insertIndex),
          task,
          ...targetTasks.slice(insertIndex),
        ];
      }
    } else {
      if (targetStatusId === task.statusId) return;
      reordered = [
        ...sortByPosition(
          tasks.filter(
            (item) =>
              item.statusId === targetStatusId && item.id !== task.id,
          ),
        ),
        task,
      ];
    }

    const index = reordered.findIndex((item) => item.id === task.id);
    const previous = reordered[index - 1];
    const next = reordered[index + 1];
    let position = 1024;

    if (previous && next) {
      position = (previous.position + next.position) / 2;
    } else if (previous) {
      position = previous.position + 1024;
    } else if (next) {
      position = next.position > 1 ? next.position / 2 : next.position - 1024;
    }

    if (position === task.position && targetStatusId === task.statusId) return;

    moveTask.mutate({
      taskId: task.id,
      statusId: targetStatusId,
      position,
    });
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => {
        setActiveTaskId(null);
        setOverColumnId(null);
      }}
      accessibility={{
        screenReaderInstructions: {
          draggable:
            "Appuyez sur Espace pour saisir une tâche, utilisez les flèches pour la déplacer, puis Espace pour la déposer.",
        },
      }}
    >
      <div className="flex h-full min-h-0 gap-2 overflow-x-auto overflow-y-hidden px-3 pb-3 pt-3 scrollbar-none sm:px-4">
        {statuses.map((status) => (
          <BoardColumn
            key={status.id}
            status={status}
            projectId={projectId}
            tasks={grouped.get(status.id) ?? []}
            isDropTarget={overColumnId === status.id && Boolean(activeTaskId)}
            canWrite={canWrite}
            onCreate={() =>
              openCreateTask({ projectId, statusId: status.id })
            }
          />
        ))}
        <div className="w-px shrink-0" aria-hidden="true" />
      </div>

      <DragOverlay
        dropAnimation={{
          duration: 190,
          easing: "cubic-bezier(0.18, 0.67, 0.6, 1.12)",
        }}
      >
        {activeTask ? <TaskDragPreview task={activeTask} /> : null}
      </DragOverlay>
    </DndContext>
  );
}

function BoardColumn({
  status,
  projectId,
  tasks,
  isDropTarget,
  canWrite,
  onCreate,
}: {
  status: Status;
  projectId: string;
  tasks: Task[];
  isDropTarget: boolean;
  canWrite: boolean;
  onCreate: () => void;
}) {
  const { setNodeRef } = useDroppable({
    id: `column:${status.id}`,
    data: { type: "column", statusId: status.id },
  });

  return (
    <section
      className={cn(
        "flex h-full min-w-[222px] flex-1 basis-0 flex-col rounded-xl border border-border bg-surface transition-colors max-w-[370px]",
        isDropTarget && "border-primary/25 bg-primary-soft/60",
      )}
    >
      <header className="flex h-10 shrink-0 items-center gap-2 px-2.5">
        <StatusIcon status={status} />
        <h2 className="text-[11.5px] font-semibold tracking-[-0.005em] text-foreground/90">
          {status.name}
        </h2>
        <span className="flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-surface-strong px-1 text-[9.5px] font-medium tabular-nums text-muted-foreground">
          {tasks.length}
        </span>
        {canWrite ? (
          <button
            onClick={onCreate}
            className="ml-auto flex size-6 items-center justify-center rounded-md text-subtle transition hover:bg-card hover:text-foreground hover:shadow-card"
            aria-label={`Nouvelle tâche dans ${status.name}`}
          >
            <Plus className="size-3.5" strokeWidth={2} />
          </button>
        ) : null}
      </header>

      <div
        ref={setNodeRef}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pb-1 scrollbar-none"
      >
        <SortableContext
          items={tasks.map((task) => task.id)}
          strategy={verticalListSortingStrategy}
        >
          <div className="flex min-h-[72px] flex-col gap-1.5 pb-1">
            {tasks.map((task) => (
              <TaskCard key={task.id} task={task} />
            ))}

            {tasks.length === 0 ? (
              <div
                className={cn(
                  "flex min-h-[72px] flex-1 items-center justify-center rounded-lg border border-dashed border-border px-3 text-center text-[10.5px] text-subtle",
                  isDropTarget && "border-primary/35 bg-primary-soft/40 text-primary",
                )}
              >
                {isDropTarget ? "Déposez ici" : "Aucune tâche"}
              </div>
            ) : null}
          </div>
        </SortableContext>
      </div>

      {canWrite ? (
        <button
          onClick={onCreate}
          className="mx-2 mb-2 flex h-8 shrink-0 items-center gap-1.5 rounded-md px-1.5 text-[11px] font-medium text-subtle transition hover:bg-card/80 hover:text-foreground"
        >
          <Plus className="size-3.5" />
          Ajouter une tâche
        </button>
      ) : (
        <div className="h-2 shrink-0" />
      )}
    </section>
  );
}
