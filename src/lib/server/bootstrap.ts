import { randomBytes, randomUUID } from "node:crypto";
import { getDb, transaction } from "@/lib/server/db";
import { DEFAULT_LABELS, DEFAULT_STATUSES } from "@/lib/server/defaults";
import { slugify } from "@/lib/utils";

const DEFAULT_WORKSPACE_NAME = "Mon espace";

function nowISO() {
  return new Date().toISOString();
}

export interface CreatedWorkspace {
  workspaceId: string;
  workspaceSlug: string;
}

/**
 * Crée l'espace de travail personnel d'un compte qui vient de s'inscrire :
 * espace, appartenance « propriétaire », statuts et libellés par défaut.
 *
 * Il n'y a plus d'espace global partagé : chaque compte possède le sien et
 * invite ensuite qui il veut depuis les paramètres de l'espace de travail.
 */
export async function createWorkspaceForUser(
  userId: string,
): Promise<CreatedWorkspace> {
  const db = getDb();
  const timestamp = nowISO();
  const workspaceId = randomBytes(16).toString("hex");
  const name = DEFAULT_WORKSPACE_NAME;

  const used = new Set(
    (await db.prepare("select slug from workspaces").all<{ slug: string }>()).map(
      (row) => row.slug,
    ),
  );
  const base = slugify(name) || "mon-espace";
  let slug = base;
  let suffix = 2;
  while (used.has(slug)) {
    slug = `${base}-${suffix++}`;
  }

  await transaction(async () => {
    await db
      .prepare(
        `insert into workspaces
           (id, name, slug, plan, logo_color, created_by, created_at, updated_at)
         values (?, ?, ?, 'Free', '#5b5bd6', ?, ?, ?)`,
      )
      .run(workspaceId, name, slug, userId, timestamp, timestamp);

    await db
      .prepare(
        `insert into workspace_members
           (id, workspace_id, user_id, role, joined_at)
         values (?, ?, ?, 'owner', ?)`,
      )
      .run(randomUUID(), workspaceId, userId, timestamp);

    const insertStatus = await db.prepare(
      `insert into statuses (id, workspace_id, name, category, color, position)
       values (?, ?, ?, ?, ?, ?)`,
    );
    for (const [statusName, category, color, position] of DEFAULT_STATUSES) {
      await insertStatus.run(
        randomUUID(),
        workspaceId,
        statusName,
        category,
        color,
        position,
      );
    }

    const insertLabel = await db.prepare(
      "insert into labels (id, workspace_id, name, color) values (?, ?, ?, ?)",
    );
    for (const [labelName, color] of DEFAULT_LABELS) {
      await insertLabel.run(randomUUID(), workspaceId, labelName, color);
    }
  });

  return { workspaceId, workspaceSlug: slug };
}
