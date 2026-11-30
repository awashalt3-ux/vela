import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getDb } from "@/lib/server/db";
import { ensureBootstrap } from "@/lib/server/bootstrap";
import { ApiError } from "@/lib/server/errors";
import {
  GATE_COOKIE,
  PROFILE_COOKIE,
  SESSION_DURATION_SECONDS,
} from "@/lib/session";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  title: string;
  avatarColor: string;
  kind: "personal" | "team";
}

interface UserRow {
  id: string;
  email: string;
  full_name: string;
  title: string;
  avatar_color: string;
  password_hash: string;
  kind: "personal" | "team";
}

/**
 * Mot de passe unique qui protège l'espace partagé. Il peut être remplacé par
 * la variable d'environnement `VELA_ACCESS_PASSWORD`.
 */
const ACCESS_PASSWORD =
  process.env.VELA_ACCESS_PASSWORD?.trim() || "165320263011";

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    // Cookie persistant : l'accès survit à la fermeture du navigateur.
    maxAge: SESSION_DURATION_SECONDS,
  };
}

function hash(value: string) {
  return createHash("sha256").update(value).digest();
}

/** Jeton de déverrouillage : change automatiquement avec le mot de passe. */
function gateToken() {
  return hash(`vela-gate:${ACCESS_PASSWORD}`).toString("hex");
}

function isUnlocked(value: string | undefined) {
  if (!value) return false;
  const expected = Buffer.from(gateToken(), "hex");
  let actual: Buffer;
  try {
    actual = Buffer.from(value, "hex");
  } catch {
    return false;
  }
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function mapUser(row: UserRow): AuthUser {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    title: row.title,
    avatarColor: row.avatar_color,
    kind: row.kind ?? "personal",
  };
}

export async function unlockApp(password: string): Promise<void> {
  const candidate = typeof password === "string" ? password : "";
  if (!timingSafeEqual(hash(candidate), hash(ACCESS_PASSWORD))) {
    throw new ApiError(401, "Mot de passe incorrect.");
  }

  const { ownerId } = await ensureBootstrap();
  const store = await cookies();
  store.set(GATE_COOKIE, gateToken(), cookieOptions());
  store.set(PROFILE_COOKIE, ownerId, cookieOptions());
}

export async function lockApp() {
  const store = await cookies();
  store.delete(GATE_COOKIE);
  store.delete(PROFILE_COOKIE);
}

export async function switchActiveProfile(profileId: string) {
  const user = await requireUser();
  if (typeof profileId !== "string" || !profileId) {
    throw new ApiError(400, "Profil invalide.");
  }

  const shared = await getDb()
    .prepare(
      `select 1 as ok
       from workspace_members mine
       join workspace_members theirs on theirs.workspace_id = mine.workspace_id
       where mine.user_id = ? and theirs.user_id = ?
       limit 1`,
    )
    .get<{ ok: number }>(user.id, profileId);
  if (!shared) {
    throw new ApiError(404, "Profil introuvable.");
  }

  const store = await cookies();
  store.set(PROFILE_COOKIE, profileId, cookieOptions());
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const store = await cookies();
  if (!isUnlocked(store.get(GATE_COOKIE)?.value)) return null;

  const db = getDb();
  const profileId = store.get(PROFILE_COOKIE)?.value;
  let row: UserRow | undefined;

  if (profileId) {
    row = await db
      .prepare(
        `select u.*
         from users u
         join workspace_members m on m.user_id = u.id
         where u.id = ?
         order by m.joined_at asc
         limit 1`,
      )
      .get<UserRow>(profileId);
  }

  if (!row) {
    // Profil supprimé ou cookie obsolète : on retombe sur le profil principal.
    row = await db
      .prepare(
        `select u.*
         from users u
         join workspace_members m on m.user_id = u.id
         order by m.joined_at asc, u.created_at asc
         limit 1`,
      )
      .get<UserRow>();
  }

  return row ? mapUser(row) : null;
}

export async function requireUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new ApiError(401, "Accès verrouillé. Saisissez le mot de passe.");
  }
  return user;
}
