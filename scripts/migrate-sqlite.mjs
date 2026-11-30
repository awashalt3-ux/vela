#!/usr/bin/env node
/**
 * Migration des données SQLite (ancienne version locale) vers PostgreSQL.
 *
 *   node scripts/migrate-sqlite.mjs
 *
 * Cible :
 *   - PostgreSQL si DB_HOST / DATABASE_URL est défini (Wasmer, Docker, etc.)
 *   - sinon PGlite dans <VELA_DATA_DIR>/pglite (développement local)
 *
 * Le schéma PostgreSQL de src/lib/server/schema.ts est appliqué avant la copie.
 * Les lignes déjà présentes (même identifiant) sont ignorées : la migration est
 * donc rejouable sans risque.
 */
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const ROOT = process.cwd();
const sqlitePath = process.env.VELA_SQLITE_PATH
  ? path.resolve(process.env.VELA_SQLITE_PATH)
  : path.join(ROOT, "data", "vela.db");

if (!fs.existsSync(sqlitePath)) {
  console.error(`Base SQLite introuvable : ${sqlitePath}`);
  process.exit(1);
}

const schemaSource = fs.readFileSync(
  path.join(ROOT, "src", "lib", "server", "schema.ts"),
  "utf8",
);
const schemaMatch = schemaSource.match(
  /export const SCHEMA_SQL = `([\s\S]*?)`;/,
);
if (!schemaMatch) {
  console.error("Impossible de lire SCHEMA_SQL dans src/lib/server/schema.ts");
  process.exit(1);
}
const SCHEMA_SQL = schemaMatch[1].replace(/\\`/g, "`");

const TABLES = [
  "users",
  "sessions",
  "workspaces",
  "workspace_members",
  "workspace_invites",
  "projects",
  "statuses",
  "labels",
  "tasks",
  "task_labels",
  "comments",
  "attachments",
  "notifications",
  "activities",
];

function hasPostgresConfig() {
  return Boolean(process.env.DB_HOST || process.env.DATABASE_URL);
}

async function createTarget() {
  if (hasPostgresConfig()) {
    const pgModule = await import("pg");
    const Pool = pgModule.default?.Pool ?? pgModule.Pool;
    const useSsl =
      process.env.VELA_DB_SSL === "require" ||
      Boolean(process.env.DB_HOST) ||
      /[?&]sslmode=require/.test(process.env.DATABASE_URL ?? "");
    const pool = new Pool({
      ...(process.env.DATABASE_URL
        ? { connectionString: process.env.DATABASE_URL }
        : {
            host: process.env.DB_HOST,
            port: process.env.DB_PORT
              ? Number(process.env.DB_PORT)
              : undefined,
            database: process.env.DB_NAME,
            user: process.env.DB_USERNAME,
            password: process.env.DB_PASSWORD,
          }),
      ssl: useSsl ? { rejectUnauthorized: false } : undefined,
    });
    console.log(
      process.env.DATABASE_URL
        ? "Cible : PostgreSQL (DATABASE_URL)"
        : "Cible : PostgreSQL (DB_*)",
    );
    return {
      query: (sql, params = []) => pool.query(sql, params).then((r) => r.rows),
      exec: (sql) => pool.query(sql),
      close: () => pool.end(),
    };
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const dataDir = process.env.VELA_DATA_DIR?.trim() || path.join(ROOT, "data");
  const dir = path.join(dataDir, "pglite");
  fs.mkdirSync(dir, { recursive: true });
  const db = new PGlite(dir);
  await db.waitReady;
  console.log(`Cible : PGlite (${dir})`);
  return {
    query: async (sql, params = []) => (await db.query(sql, params)).rows,
    exec: (sql) => db.exec(sql),
    close: () => db.close(),
  };
}

const sqlite = new DatabaseSync(sqlitePath, { readOnly: true });
const target = await createTarget();

try {
  await target.exec(SCHEMA_SQL);
  console.log("Schéma PostgreSQL appliqué.");

  let total = 0;
  for (const table of TABLES) {
    const sourceColumns = sqlite
      .prepare(`pragma table_info("${table}")`)
      .all()
      .map((column) => column.name);

    const targetColumns = (
      await target.query(
        `select column_name from information_schema.columns
         where table_schema = current_schema() and table_name = $1`,
        [table],
      )
    ).map((row) => row.column_name);

    const columns = sourceColumns.filter((column) =>
      targetColumns.includes(column),
    );
    if (!columns.length) {
      console.log(`- ${table} : ignorée (aucune colonne commune)`);
      continue;
    }

    const rows = sqlite
      .prepare(`select ${columns.map((c) => `"${c}"`).join(", ")} from "${table}"`)
      .all();
    if (!rows.length) {
      console.log(`- ${table} : 0 ligne`);
      continue;
    }

    const placeholders = columns.map((_, i) => `$${i + 1}`).join(", ");
    const statement = `insert into "${table}" (${columns
      .map((c) => `"${c}"`)
      .join(", ")}) values (${placeholders}) on conflict do nothing`;

    let inserted = 0;
    for (const row of rows) {
      const values = columns.map((column) => {
        const value = row[column];
        return value === undefined ? null : value;
      });
      const result = await target.query(`${statement} returning 1`, values);
      inserted += result.length ? 1 : 0;
    }

    total += inserted;
    console.log(
      `- ${table} : ${inserted}/${rows.length} ligne(s) copiée(s)${
        inserted < rows.length ? " (doublons ignorés)" : ""
      }`,
    );
  }

  console.log(`\nMigration terminée : ${total} ligne(s) copiée(s).`);
} finally {
  await target.close();
  sqlite.close();
}
