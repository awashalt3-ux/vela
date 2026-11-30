import { randomUUID } from "node:crypto";
import { getDb, transaction } from "@/lib/server/db";
import {
  DEFAULT_LABELS,
  DEFAULT_STATUSES,
} from "@/lib/server/defaults";
import { slugify } from "@/lib/utils";

const DEFAULT_WORKSPACE_NAME = "Mon espace";
const DEFAULT_PROFILE_NAME = "Moi";

function nowISO() {
  return new Date().toISOString();
}

export interface BootstrapResult {
  ownerId: string;
  workspaceId: string;
  workspaceSlug: string;
}

/**
 * Garantit qu'un espace de travail partagé existe, puis renvoie le profil
 * principal (utilisé comme profil actif après le déverrouillage).
 *
 * L'application n'a plus de notion de compte personnel : tout le monde ouvre
 * le même espace avec le mot de passe commun. On conserve donc la base
 * existante si elle contient déjà des données et on réutilise le plus ancien
 * membre comme profil principal.
 */
export async function ensureBootstrap(): Promise<BootstrapResult> {
  const db = getDb();
  const existing = await db
    .prepare(
      `select u.id as id, w.id as workspace_id, w.slug as slug
       from users u
       join workspace_members m on m.user_id = u.id
       join workspaces w on w.id = m.workspace_id
       order by w.created_at asc, m.joined_at asc
       limit 1`,
    )
    .get<{ id: string; workspace_id: string; slug: string }>();

  if (existing) {
    // Accès partagé : tous les profils disposent des mêmes droits.
    await db
      .prepare("update workspace_members set role = 'owner' where workspace_id = ?")
      .run(existing.workspace_id);
    return {
      ownerId: existing.id,
      workspaceId: existing.workspace_id,
      workspaceSlug: existing.slug,
    };
  }

  const timestamp = nowISO();
  const ownerId = randomUUID();
  const workspaceId = randomUUID();
  const name = DEFAULT_WORKSPACE_NAME;

  const used = new Set(
    (
      await db.prepare("select slug from workspaces").all<{ slug: string }>()
    ).map((row) => row.slug),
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
        `insert into users
           (id, email, full_name, title, avatar_color, password_hash, kind, created_at, updated_at)
         values (?, ?, ?, ?, ?, ?, 'personal', ?, ?)`,
      )
      .run(
        ownerId,
        `profil-${ownerId.slice(0, 8)}@vela.local`,
        DEFAULT_PROFILE_NAME,
        "Profil principal",
        "indigo",
        "!shared-access",
        timestamp,
        timestamp,
      );

    await db
      .prepare(
        `insert into workspaces
           (id, name, slug, plan, logo_color, created_by, created_at, updated_at)
         values (?, ?, ?, 'Free', '#5b5bd6', ?, ?, ?)`,
      )
      .run(workspaceId, name, slug, ownerId, timestamp, timestamp);

    await db
      .prepare(
        `insert into workspace_members
           (id, workspace_id, user_id, role, joined_at)
         values (?, ?, ?, 'owner', ?)`,
      )
      .run(randomUUID(), workspaceId, ownerId, timestamp);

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

  return { ownerId, workspaceId, workspaceSlug: slug };
}
