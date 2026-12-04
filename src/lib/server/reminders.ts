import { randomUUID } from "node:crypto";
import { getDb } from "@/lib/server/db";

/**
 * Rappels d'échéance.
 *
 * Le type de notification `due` existait dans le schéma sans jamais être
 * produit : aucune tâche ne prévenait de son échéance. Ce module crée un rappel
 * par tâche, par destinataire et par jour ; il est prévu pour être appelé par
 * un planificateur (`POST /api/cron/due`).
 */
interface DueTaskRow {
  id: string;
  title: string;
  due_date: string;
  assignee_id: string;
  project_id: string;
  workspace_id: string;
  project_name: string;
}

function dayBoundaryISO() {
  return `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`;
}

export async function notifyDueTasks(): Promise<{
  checked: number;
  notified: number;
}> {
  const db = getDb();
  const today = new Date().toISOString().slice(0, 10);
  const since = dayBoundaryISO();

  const rows = await db
    .prepare(
      `select t.id, t.title, t.due_date, t.assignee_id, t.project_id,
              p.workspace_id, p.name as project_name
       from tasks t
       join projects p on p.id = t.project_id
       where t.assignee_id is not null
         and t.completed_at is null
         and t.due_date is not null
         and t.due_date <= ?
         and p.status = 'active'`,
    )
    .all<DueTaskRow>(today);

  let notified = 0;

  for (const row of rows) {
    const already = await db
      .prepare(
        `select 1 as ok from notifications
         where task_id = ? and recipient_id = ? and type = 'due' and created_at >= ?`,
      )
      .get<{ ok: number }>(row.id, row.assignee_id, since);
    if (already) continue;

    const overdue = row.due_date < today;
    await db
      .prepare(
        `insert into notifications
           (id, workspace_id, recipient_id, actor_id, type, title, body, task_id, project_id, created_at)
         values (?, ?, ?, null, 'due', ?, ?, ?, ?, ?)`,
      )
      .run(
        randomUUID(),
        row.workspace_id,
        row.assignee_id,
        overdue
          ? `Échéance dépassée : « ${row.title} »`
          : `À rendre aujourd'hui : « ${row.title} »`,
        row.project_name,
        row.id,
        row.project_id,
        new Date().toISOString(),
      );
    notified += 1;
  }

  return { checked: rows.length, notified };
}
