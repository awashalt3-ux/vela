import { getDb, getDriver } from "@/lib/server/db";
import { hashPassword, verifyPassword } from "@/lib/server/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function describe(error: unknown) {
  return error instanceof Error ? `${error.name}: ${error.message}` : String(error);
}

/**
 * Diagnostic de déploiement.
 *
 * Répond uniquement des booléens et la raison d'un échec — aucune donnée
 * métier, aucun identifiant. Sert à comprendre pourquoi l'inscription échoue
 * quand les journaux ne sont pas accessibles.
 */
export async function GET() {
  const checks: Record<string, unknown> = {
    node: process.version,
    database: process.env.DB_HOST
      ? "postgresql-managed"
      : process.env.DATABASE_URL
        ? "postgresql-url"
        : "pglite",
  };

  // 1. Connexion + application du schéma. C'est ici qu'échouent la plupart des
  // déploiements : si cette étape casse, toutes les requêtes répondent 500.
  try {
    await getDriver();
    checks.connection = "ok";
  } catch (error) {
    checks.connection = "failed";
    checks.connectionError = describe(error);
    return Response.json({ ok: false, checks }, { status: 200 });
  }

  // 2. Tables et colonnes attendues par les comptes.
  const db = getDb();
  try {
    await db.prepare("select 1 from users limit 1").all();
    checks.usersTable = "ok";
  } catch (error) {
    checks.usersTable = describe(error);
  }

  try {
    await db.prepare("select username from users limit 1").all();
    checks.usernameColumn = "ok";
  } catch (error) {
    checks.usernameColumn = describe(error);
  }

  try {
    await db.prepare("select 1 from sessions limit 1").all();
    checks.sessionsTable = "ok";
  } catch (error) {
    checks.sessionsTable = describe(error);
  }

  try {
    const count = await db
      .prepare("select count(*) as total from users")
      .get<{ total: number | string }>();
    checks.userCount = Number(count?.total ?? 0);
  } catch (error) {
    checks.userCount = describe(error);
  }

  // 3. Hachage : dépend du module crypto du runtime. C'est ce qui a cassé
  // scrypt sur Wasmer.
  try {
    const stored = await hashPassword("diagnostic");
    const valid = await verifyPassword("diagnostic", stored);
    checks.passwordHashing = valid ? "ok" : "inconsistent";
  } catch (error) {
    checks.passwordHashing = describe(error);
  }

  return Response.json({ ok: checks.connection === "ok", checks });
}
