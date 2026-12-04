import { getDb } from "@/lib/server/db";
import { serverRepository } from "@/lib/server/repo";

export type ExportFormat = "csv" | "json";

export interface WorkspaceExport {
  body: string;
  contentType: string;
  filename: string;
}

function csvCell(value: unknown) {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

/**
 * Export d'un espace de travail.
 *
 * Vela n'a pas de comptes : la seule sauvegarde possible est un export. Le
 * passage par `getSnapshot` vérifie aussi l'appartenance à l'espace, et évite
 * de dupliquer le contrôle d'accès ici.
 */
export async function buildWorkspaceExport(
  slug: string,
  format: ExportFormat,
): Promise<WorkspaceExport> {
  const snapshot = await serverRepository.getSnapshot(slug);
  const db = getDb();

  const comments = await db
    .prepare(
      `select c.id, c.task_id, c.author_id, c.body, c.created_at
       from comments c
       join tasks t on t.id = c.task_id
       join projects p on p.id = t.project_id
       where p.workspace_id = ?
       order by c.created_at asc`,
    )
    .all(snapshot.workspace.id);

  const attachments = await db
    .prepare(
      `select a.id, a.task_id, a.name, a.mime_type, a.size_bytes, a.uploaded_by, a.created_at
       from attachments a
       join tasks t on t.id = a.task_id
       join projects p on p.id = t.project_id
       where p.workspace_id = ?
       order by a.created_at asc`,
    )
    .all(snapshot.workspace.id);

  const base = `vela-${snapshot.workspace.slug}-${new Date()
    .toISOString()
    .slice(0, 10)}`;

  if (format === "json") {
    return {
      body: JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          workspace: snapshot.workspace,
          members: snapshot.members,
          projects: snapshot.projects,
          statuses: snapshot.statuses,
          labels: snapshot.labels,
          tasks: snapshot.tasks,
          comments,
          attachments,
          activities: snapshot.activities,
        },
        null,
        2,
      ),
      contentType: "application/json; charset=utf-8",
      filename: `${base}.json`,
    };
  }

  const statusById = new Map(snapshot.statuses.map((s) => [s.id, s]));
  const projectById = new Map(snapshot.projects.map((p) => [p.id, p]));
  const memberById = new Map(snapshot.members.map((m) => [m.id, m]));
  const labelById = new Map(snapshot.labels.map((l) => [l.id, l]));

  const header = [
    "identifiant",
    "titre",
    "projet",
    "statut",
    "priorité",
    "assigné à",
    "échéance",
    "terminée le",
    "sous-tâche de",
    "libellés",
    "commentaires",
    "créée le",
  ];

  const lines = snapshot.tasks.map((task) => {
    const parent = task.parentId
      ? snapshot.tasks.find((item) => item.id === task.parentId)
      : undefined;
    return [
      task.identifier,
      task.title,
      projectById.get(task.projectId)?.name ?? "",
      statusById.get(task.statusId)?.name ?? "",
      task.priority,
      task.assigneeId ? (memberById.get(task.assigneeId)?.name ?? "") : "",
      task.dueDate ?? "",
      task.completedAt ?? "",
      parent?.identifier ?? "",
      task.labelIds
        .map((id) => labelById.get(id)?.name ?? "")
        .filter(Boolean)
        .join(" | "),
      String(task.commentCount),
      task.createdAt,
    ]
      .map(csvCell)
      .join(";");
  });

  // Excel FR attend un BOM pour lire l'UTF-8 correctement.
  return {
    body: `\uFEFF${[header.map(csvCell).join(";"), ...lines].join("\r\n")}\r\n`,
    contentType: "text/csv; charset=utf-8",
    filename: `${base}.csv`,
  };
}
