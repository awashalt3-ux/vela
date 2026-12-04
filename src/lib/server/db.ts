import fs from "node:fs";
import path from "node:path";
import { AsyncLocalStorage } from "node:async_hooks";
import type { Pool, PoolClient } from "pg";
import { SCHEMA_SQL } from "@/lib/server/schema";

/**
 * Couche d'accès aux données.
 *
 * - En production (Wasmer Edge, Docker, etc.), un PostgreSQL est utilisé via
 *   les variables `DB_HOST` / `DB_PORT` / `DB_NAME` / `DB_USERNAME` /
 *   `DB_PASSWORD` (ou `DATABASE_URL`).
 * - En local, si aucune configuration PostgreSQL n'est fournie, PGlite fait
 *   tourner un PostgreSQL embarqué (WASM) dans `data/pglite`. Aucune
 *   installation n'est nécessaire et le dialecte SQL reste identique.
 *
 * Les requêtes conservent la syntaxe `?` : elles sont converties en `$1`,
 * `$2`… pour PostgreSQL. Les méthodes renvoient des promesses.
 */

export interface QueryResult<T> {
  rows: T[];
  rowCount: number;
}

interface Queryable {
  query<T>(sql: string, params?: unknown[]): Promise<QueryResult<T>>;
  exec(sql: string): Promise<void>;
}

interface Driver extends Queryable {
  transaction<T>(callback: () => Promise<T>): Promise<T>;
}

const txStorage = new AsyncLocalStorage<Queryable>();

const globalForDb = globalThis as unknown as {
  __velaDriverPromise?: Promise<Driver>;
};

/**
 * Convertit les `?` de nos requêtes en `$1`, `$2`… pour PostgreSQL.
 *
 * Les `?` à l'intérieur d'une chaîne, d'un commentaire `-- …` ou d'un bloc
 * `/* … *\/` sont laissés intacts : sinon un point d'interrogation dans un
 * commentaire décalerait silencieusement tous les paramètres. Les blocs
 * `$$ … $$` ne sont pas gérés (aucune requête de ce projet n'en utilise).
 */
export function toPgPlaceholders(sql: string): string {
  let index = 0;
  let out = "";
  let inSingleQuote = false;
  let inLineComment = false;
  let inBlockComment = false;

  for (let i = 0; i < sql.length; i += 1) {
    const char = sql[i];
    const next = sql[i + 1];

    if (inLineComment) {
      out += char;
      if (char === "\n") inLineComment = false;
      continue;
    }
    if (inBlockComment) {
      out += char;
      if (char === "*" && next === "/") {
        out += next;
        i += 1;
        inBlockComment = false;
      }
      continue;
    }
    if (inSingleQuote) {
      // Un `''` ferme puis rouvre la chaîne : l'état reste correct.
      out += char;
      if (char === "'") inSingleQuote = false;
      continue;
    }
    if (char === "-" && next === "-") {
      out += char + next;
      i += 1;
      inLineComment = true;
      continue;
    }
    if (char === "/" && next === "*") {
      out += char + next;
      i += 1;
      inBlockComment = true;
      continue;
    }
    if (char === "'") {
      inSingleQuote = true;
      out += char;
      continue;
    }
    if (char === "?") {
      index += 1;
      out += `$${index}`;
      continue;
    }
    out += char;
  }
  return out;
}

function normalizeParams(params: unknown[] | undefined): unknown[] {
  return (params ?? []).map((value) => (value === undefined ? null : value));
}

function rowCountOf(result: { rowCount?: number | null }) {
  return result.rowCount ?? 0;
}

class PgDriver implements Driver {
  constructor(private readonly pool: Pool) {}

  async query<T>(sql: string, params?: unknown[]): Promise<QueryResult<T>> {
    const result = await this.pool.query(
      toPgPlaceholders(sql),
      normalizeParams(params),
    );
    return { rows: result.rows as T[], rowCount: rowCountOf(result) };
  }

  async exec(sql: string): Promise<void> {
    await this.pool.query(sql);
  }

  async transaction<T>(callback: () => Promise<T>): Promise<T> {
    const client: PoolClient = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await txStorage.run(makePgAdapter(client), callback);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }
}

function makePgAdapter(client: PoolClient): Queryable {
  return {
    async query<Row>(sql: string, params?: unknown[]): Promise<QueryResult<Row>> {
      const result = await client.query(
        toPgPlaceholders(sql),
        normalizeParams(params),
      );
      return { rows: result.rows as Row[], rowCount: rowCountOf(result) };
    },
    async exec(sql: string) {
      await client.query(sql);
    },
  };
}

interface PGliteLike {
  query<T>(
    sql: string,
    params?: unknown[],
  ): Promise<{ rows: T[]; affectedRows?: number }>;
  exec(sql: string): Promise<void>;
}

class PGliteDriver implements Driver {
  // PGlite expose une connexion unique : on sérialise les opérations pour
  // éviter qu'une requête d'une autre requête HTTP ne s'exécute au milieu
  // d'une transaction.
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly db: PGliteLike) {}

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task, task);
    this.queue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  private async rawQuery<T>(
    sql: string,
    params?: unknown[],
  ): Promise<QueryResult<T>> {
    const result = (await this.db.query(
      toPgPlaceholders(sql),
      normalizeParams(params),
    )) as { rows: T[]; affectedRows?: number };
    return { rows: result.rows, rowCount: result.affectedRows ?? result.rows.length };
  }

  async query<T>(sql: string, params?: unknown[]): Promise<QueryResult<T>> {
    return this.enqueue(() => this.rawQuery<T>(sql, params));
  }

  async exec(sql: string): Promise<void> {
    await this.enqueue(async () => {
      await this.db.exec(sql);
    });
  }

  async transaction<T>(callback: () => Promise<T>): Promise<T> {
    return this.enqueue(async () => {
      await this.db.exec("BEGIN");
      try {
        const adapter: Queryable = {
          query: <Row>(sql: string, params?: unknown[]) =>
            this.rawQuery<Row>(sql, params),
          exec: async (sql: string) => {
            await this.db.exec(sql);
          },
        };
        const result = await txStorage.run(adapter, callback);
        await this.db.exec("COMMIT");
        return result;
      } catch (error) {
        await this.db.exec("ROLLBACK").catch(() => undefined);
        throw error;
      }
    });
  }
}

function hasPostgresConfig() {
  return Boolean(process.env.DB_HOST || process.env.DATABASE_URL);
}

async function createPgDriver(): Promise<Driver> {
  const { Pool } = await import("pg");
  const useSsl =
    process.env.VELA_DB_SSL === "require" ||
    Boolean(process.env.DB_HOST) ||
    /[?&]sslmode=require/.test(process.env.DATABASE_URL ?? "");

  const pool = process.env.DATABASE_URL
    ? new Pool({
        connectionString: process.env.DATABASE_URL,
        max: Number(process.env.VELA_DB_POOL_MAX ?? 5),
        connectionTimeoutMillis: 15_000,
        ssl: useSsl ? { rejectUnauthorized: false } : undefined,
      })
    : new Pool({
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT ?? 5432),
        database: process.env.DB_NAME,
        user: process.env.DB_USERNAME,
        password: process.env.DB_PASSWORD,
        max: Number(process.env.VELA_DB_POOL_MAX ?? 5),
        connectionTimeoutMillis: 15_000,
        // Wasmer Edge utilise un certificat émis par une autorité privée.
        ssl: useSsl ? { rejectUnauthorized: false } : undefined,
      });

  // Trace utile en production : indique quelle base est utilisée sans jamais
  // exposer le mot de passe.
  console.info(
    `[vela] base PostgreSQL ${process.env.DATABASE_URL ? "(DATABASE_URL)" : `${process.env.DB_HOST}:${process.env.DB_PORT ?? 5432}/${process.env.DB_NAME}`}`,
  );

  return new PgDriver(pool);
}

async function createPGliteDriver(): Promise<Driver> {
  const { PGlite } = await import("@electric-sql/pglite");
  const dataDir =
    process.env.VELA_DATA_DIR?.trim() ||
    path.join(process.cwd(), "data");
  const dir = path.join(dataDir, "pglite");
  fs.mkdirSync(dir, { recursive: true });

  const db = new PGlite(dir);
  await (db as unknown as { waitReady: Promise<void> }).waitReady;
  return new PGliteDriver(db as unknown as PGliteLike);
}

async function createDriver(): Promise<Driver> {
  const driver = hasPostgresConfig()
    ? await createPgDriver()
    : await createPGliteDriver();
  await driver.exec(SCHEMA_SQL);
  return driver;
}

export async function getDriver(): Promise<Driver> {
  if (!globalForDb.__velaDriverPromise) {
    globalForDb.__velaDriverPromise = createDriver();
  }
  return globalForDb.__velaDriverPromise;
}

async function queryable(): Promise<Queryable> {
  return txStorage.getStore() ?? (await getDriver());
}

export interface SqlStatement {
  get<T = Record<string, unknown>>(...params: unknown[]): Promise<T | undefined>;
  all<T = Record<string, unknown>>(...params: unknown[]): Promise<T[]>;
  run(...params: unknown[]): Promise<{ changes: number }>;
}

export interface Db {
  prepare(sql: string): SqlStatement;
  exec(sql: string): Promise<void>;
}

/**
 * API volontairement proche de `node:sqlite` pour limiter les changements :
 * `await db.prepare(sql).get(...)`, `.all(...)` et `.run(...)`.
 */
export function getDb(): Db {
  return {
    prepare(sql: string) {
      return {
        async get<T>(...params: unknown[]) {
          const result = await (await queryable()).query<T>(sql, params);
          return result.rows[0];
        },
        async all<T>(...params: unknown[]) {
          const result = await (await queryable()).query<T>(sql, params);
          return result.rows;
        },
        async run(...params: unknown[]) {
          const result = await (await queryable()).query(sql, params);
          return { changes: result.rowCount };
        },
      };
    },
    async exec(sql: string) {
      await (await queryable()).exec(sql);
    },
  };
}

export async function transaction<T>(callback: () => Promise<T>): Promise<T> {
  if (txStorage.getStore()) return callback();
  const driver = await getDriver();
  return driver.transaction(callback);
}
